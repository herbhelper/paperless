import os, re, logging
from pathlib import Path
from typing import Optional

from PIL import Image, ImageDraw, ImageFont

logger = logging.getLogger("paperless.pipeline")

FONT_PATH = "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf"


class OCRBackend:
    def __init__(self):
        self._tesseract = None
        self._easyocr = None

    @property
    def tesseract(self):
        if self._tesseract is None:
            try:
                import pytesseract

                pytesseract.get_tesseract_version()
                self._tesseract = pytesseract
                logger.info("tesseract loaded")
            except Exception:
                logger.warning("tesseract not available")
                self._tesseract = False
        return self._tesseract if self._tesseract else None

    def extract_text(self, image: Image.Image) -> str:
        if self.tesseract:
            try:
                custom_config = "--oem 3 --psm 6 -c tessedit_char_whitelist=ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789.,:;/()@#+- "
                return self.tesseract.image_to_string(
                    image, config=custom_config, lang="eng"
                )
            except Exception as e:
                logger.warning(f"tesseract failed: {e}")
        return ""


ocr = OCRBackend()


class DetectorBackend:
    def __init__(self):
        self._session = None
        self._labels = [
            "person",
            "bicycle",
            "car",
            "motorcycle",
            "airplane",
            "bus",
            "train",
            "truck",
            "boat",
            "traffic light",
            "fire hydrant",
            "stop sign",
            "parking meter",
            "bench",
            "bird",
            "cat",
            "dog",
            "horse",
            "sheep",
            "cow",
            "elephant",
            "bear",
            "zebra",
            "giraffe",
            "backpack",
            "umbrella",
            "handbag",
            "tie",
            "suitcase",
            "frisbee",
            "skis",
            "snowboard",
            "sports ball",
            "kite",
            "baseball bat",
            "baseball glove",
            "skateboard",
            "surfboard",
            "tennis racket",
            "bottle",
            "wine glass",
            "cup",
            "fork",
            "knife",
            "spoon",
            "bowl",
            "banana",
            "apple",
            "sandwich",
            "orange",
            "broccoli",
            "carrot",
            "hot dog",
            "pizza",
            "donut",
            "cake",
            "chair",
            "couch",
            "potted plant",
            "bed",
            "dining table",
            "toilet",
            "tv",
            "laptop",
            "mouse",
            "remote",
            "keyboard",
            "cell phone",
            "microwave",
            "oven",
            "toaster",
            "sink",
            "refrigerator",
            "book",
            "clock",
            "vase",
            "scissors",
            "teddy bear",
            "hair drier",
            "toothbrush",
        ]
        self._load_model()

    def _load_model(self):
        try:
            model_path = os.path.expanduser("~/.paperless/models/yolov8n.onnx")
            if not os.path.exists(model_path):
                if self._convert_pt_to_onnx():
                    pass
            if os.path.exists(model_path):
                import onnxruntime as ort

                self._session = ort.InferenceSession(
                    model_path, providers=["CPUExecutionProvider"]
                )
                logger.info("YOLOv8n ONNX model loaded")
        except Exception as e:
            logger.warning(f"detector model load failed: {e}")

    def _convert_pt_to_onnx(self):
        pt_path = os.path.expanduser("~/.paperless/models/yolov8n.pt")
        onnx_path = os.path.expanduser("~/.paperless/models/yolov8n.onnx")
        if not os.path.exists(pt_path):
            logger.warning(f"no model found at {pt_path}")
            return False
        try:
            import torch

            model = torch.load(pt_path, map_location="cpu", weights_only=False)
            dummy = torch.randn(1, 3, 640, 640)
            torch.onnx.export(
                model,
                dummy,
                onnx_path,
                input_names=["images"],
                output_names=["output0"],
                opset_version=12,
                dynamic_axes={"images": {0: "batch"}},
            )
            logger.info("converted .pt to .onnx")
            return True
        except Exception as e:
            logger.warning(f"conversion failed: {e}")
            return False

    def _letterbox(self, image, target_size=640):
        h, w = image.shape[:2]
        scale = min(target_size / h, target_size / w)
        nh, nw = int(h * scale), int(w * scale)
        resized = image.resize((nw, nh), Image.BILINEAR)
        padded = Image.new("RGB", (target_size, target_size), (114, 114, 114))
        padded.paste(resized, ((target_size - nw) // 2, (target_size - nh) // 2))
        import numpy as np

        img = np.array(padded).astype(np.float32) / 255.0
        img = img.transpose(2, 0, 1)[np.newaxis, :, :, :]
        return img, scale, (target_size - nw) // 2, (target_size - nh) // 2

    def detect(self, image: Image.Image):
        if not self._session:
            logger.info("no detection model available, using lightweight analysis")
            return self._lightweight_detect(image)
        try:
            import numpy as np

            img, scale, pad_x, pad_y = self._letterbox(image)
            outputs = self._session.run(["output0"], {"images": img})[0]
            dets = []
            boxes = outputs[0]
            for i in range(boxes.shape[0]):
                scores = boxes[i, 4:]
                cls_id = int(scores.argmax())
                conf = float(scores[cls_id])
                if conf < 0.4:
                    continue
                x, y, w, h = boxes[i, :4]
                x1 = (x - w / 2 - pad_x) / scale
                y1 = (y - h / 2 - pad_y) / scale
                x2 = (x + w / 2 - pad_x) / scale
                y2 = (y + h / 2 - pad_y) / scale
                dets.append(
                    {
                        "label": self._labels[cls_id]
                        if cls_id < len(self._labels)
                        else f"class_{cls_id}",
                        "confidence": round(conf, 3),
                        "bbox": [
                            round(x1, 1),
                            round(y1, 1),
                            round(x2, 1),
                            round(y2, 1),
                        ],
                    }
                )
            return dets[:20]
        except Exception as e:
            logger.warning(f"ONNX detection failed: {e}")
            return self._lightweight_detect(image)

    def _lightweight_detect(self, image: Image.Image) -> list:
        import numpy as np

        arr = np.array(image)
        h, w = arr.shape[:2]
        dets = []

        gray = np.mean(arr, axis=2)
        text_density = np.sum(gray < 100) / (h * w)
        if text_density > 0.02:
            dets.append(
                {
                    "label": "text_region",
                    "confidence": round(min(text_density * 3, 0.95), 3),
                    "bbox": [5, 5, w - 5, h - 5],
                }
            )

        edge_strength = np.std(gray)
        if edge_strength > 40:
            dets.append(
                {
                    "label": "document",
                    "confidence": round(min(edge_strength / 80, 0.9), 3),
                    "bbox": [5, 5, w - 5, h - 5],
                }
            )

        return dets


detector = DetectorBackend()


def extract_waybill_fields(text: str) -> dict:
    fields = {
        "tracking_number": "",
        "sender_name": "",
        "sender_address": "",
        "receiver_name": "",
        "receiver_address": "",
        "weight": "",
        "dimensions": "",
        "service_type": "",
        "date": "",
        "signature": "",
        "reference": "",
    }

    tracking_patterns = [
        r"(?:tracking|waybill|consignment|ref|reference)\s*(?:no|number|#|:)?\s*[:\-\s]*([A-Z0-9]{5,20})",
        r"([A-Z]{2}\d{9,15})",
        r"(\d{9,15})",
    ]
    for p in tracking_patterns:
        m = re.search(p, text, re.IGNORECASE)
        if m:
            fields["tracking_number"] = m.group(1).strip()
            break

    weight_patterns = [
        r"(\d+(?:\.\d+)?)\s*(?:kg|kgs|kilogram)",
        r"(?:weight|mass|wt)[:\s]*(\d+(?:\.\d+)?)",
    ]
    for p in weight_patterns:
        m = re.search(p, text, re.IGNORECASE)
        if m:
            fields["weight"] = f"{m.group(1)} kg"
            break

    date_patterns = [
        r"(\d{1,2}[/-]\d{1,2}[/-]\d{2,4})",
        r"(\d{4}[/-]\d{1,2}[/-]\d{1,2})",
    ]
    for p in date_patterns:
        m = re.search(p, text)
        if m:
            fields["date"] = m.group(1)
            break

    lines = [l.strip() for l in text.split("\n") if l.strip()]

    for line in lines:
        ll = line.lower()
        if "sender" in ll or "from:" in ll or "from " in ll:
            parts = re.split(r"[:]\s*", line, maxsplit=1)
            if len(parts) > 1:
                fields["sender_name"] = parts[1].strip()
        if "receiver" in ll or "to:" in ll or "deliver" in ll.lower():
            parts = re.split(r"[:]\s*", line, maxsplit=1)
            if len(parts) > 1:
                fields["receiver_name"] = parts[1].strip()
        if "service" in ll and ("type" in ll or ":" in ll):
            parts = re.split(r"[:]\s*", line, maxsplit=1)
            if len(parts) > 1:
                fields["service_type"] = parts[1].strip()

    for i, line in enumerate(lines):
        ll = line.lower()
        if "sender" in ll or "from:" in ll:
            if i + 1 < len(lines) and not fields["sender_address"]:
                fields["sender_address"] = lines[i + 1]
            if i + 2 < len(lines) and not fields.get("sender_address_2"):
                pass
        if "receiver" in ll or "to:" in ll:
            if i + 1 < len(lines) and not fields["receiver_address"]:
                fields["receiver_address"] = lines[i + 1]

    return fields


def extract_delivery_fields(text: str) -> dict:
    return {
        "proof_of_delivery": "POD" in text.upper() or "delivered" in text.lower(),
        "recipient_name": "",
        "delivery_notes": "",
        "signature_present": "signature" in text.lower() or "signed" in text.lower(),
    }


def annotate_image(
    image: Image.Image, detections: list, doc_type: str
) -> Optional[str]:
    try:
        draw = ImageDraw.Draw(image)
        try:
            font = ImageFont.truetype(FONT_PATH, size=20)
            small_font = ImageFont.truetype(FONT_PATH, size=14)
        except Exception:
            font = ImageFont.load_default()
            small_font = ImageFont.load_default()

        w, h = image.size
        color_map = {
            "person": "#22c55e",
            "package": "#3b82f6",
            "truck": "#f59e0b",
            "car": "#f59e0b",
            "bicycle": "#8b5cf6",
            "motorcycle": "#8b5cf6",
            "dog": "#ef4444",
            "cat": "#ef4444",
        }
        default_color = "#6366f1"

        for d in detections:
            bbox = d["bbox"]
            label = d["label"]
            conf = d["confidence"]
            color = color_map.get(label, default_color)

            draw.rectangle(bbox, outline=color, width=3)
            draw.rectangle(
                [
                    bbox[0],
                    bbox[1] - 24,
                    bbox[0] + len(f"{label} {conf:.2f}") * 8 + 8,
                    bbox[1],
                ],
                fill=color,
            )
            draw.text(
                (bbox[0] + 4, bbox[1] - 22),
                f"{label} {conf:.2f}",
                fill="white",
                font=small_font,
            )

        if doc_type == "waybill":
            overlay_color = (59, 130, 246, 40)
        elif doc_type == "delivery":
            overlay_color = (34, 197, 94, 40)
        else:
            overlay_color = (99, 102, 241, 40)

        out_path = (
            image.filename.replace(".", "_annotated.")
            if hasattr(image, "filename") and image.filename
            else None
        )
        if not out_path:
            out_path = "/tmp/annotated.jpg"

        draw.rectangle([0, h - 30, w, h], fill=(0, 0, 0, 180))
        draw.text(
            (10, h - 26),
            f"Paperless AI | {doc_type.upper()} | {len(detections)} objects detected",
            fill="white",
            font=small_font,
        )

        annotated_path = out_path
        image.save(annotated_path, quality=92)
        return annotated_path
    except Exception as e:
        logger.warning(f"annotation failed: {e}")
        return None


class PaperlessPipeline:
    def process(self, image_path: str) -> dict:
        logger.info(f"processing: {image_path}")
        result = {
            "doc_type": "unknown",
            "status": "completed",
            "extracted": {},
            "detections": [],
            "verification": {"verified": False, "damage_detected": False, "notes": ""},
            "annotated_path": None,
        }

        try:
            image = Image.open(image_path).convert("RGB")
            if max(image.size) > 2000:
                ratio = 2000 / max(image.size)
                new_size = (int(image.width * ratio), int(image.height * ratio))
                image = image.resize(new_size, Image.LANCZOS)
                image.save(image_path, quality=85)
        except Exception as e:
            result["status"] = "error"
            result["verification"]["notes"] = f"Image load failed: {e}"
            return result

        text = ocr.extract_text(image)
        logger.info(f"ocr extracted {len(text)} chars")

        waybill_score = self._score_waybill(text)
        delivery_score = self._score_delivery(text)

        if waybill_score > delivery_score:
            result["doc_type"] = "waybill"
            result["extracted"] = extract_waybill_fields(text)
            result["extracted"]["raw_text"] = text[:2000]
        elif delivery_score > 0:
            result["doc_type"] = "delivery"
            result["extracted"] = extract_delivery_fields(text)
            result["extracted"]["raw_text"] = text[:2000]
        else:
            result["doc_type"] = "document"
            result["extracted"] = {"raw_text": text[:2000]}

        detections = detector.detect(image)
        result["detections"] = detections

        has_person = any(d["label"] == "person" for d in detections)
        has_package_relevant = any(
            d["label"] in ("truck", "car", "person") for d in detections
        )

        if result["doc_type"] == "delivery":
            pod_in_text = "delivered" in text.lower() or "pod" in text.lower()
            result["verification"] = {
                "verified": has_person or pod_in_text,
                "damage_detected": any(
                    d["label"] in ("dog", "cat") for d in detections
                ),
                "recipient_present": has_person,
                "objects_found": list(set(d["label"] for d in detections)),
                "notes": "Delivery verified"
                if (has_person or pod_in_text)
                else "Unable to verify delivery",
            }
        elif result["doc_type"] == "waybill":
            has_tracking = bool(result["extracted"].get("tracking_number"))
            result["verification"] = {
                "verified": has_tracking,
                "damage_detected": False,
                "fields_extracted": sum(
                    1
                    for v in result["extracted"].values()
                    if v and isinstance(v, str) and len(v) > 2
                ),
                "notes": "Waybill data extracted"
                if has_tracking
                else "Limited data extracted from waybill",
            }
        else:
            result["verification"] = {
                "verified": bool(detections),
                "damage_detected": False,
                "notes": f"Document processed with {len(detections)} objects detected",
            }

        annotated = annotate_image(image.copy(), detections, result["doc_type"])
        if annotated:
            import shutil

            ann_path = image_path.replace(".", "_annotated.")
            shutil.copy(annotated, ann_path)
            result["annotated_path"] = ann_path

        logger.info(f"done: type={result['doc_type']} detections={len(detections)}")
        return result

    def _score_waybill(self, text: str) -> int:
        keywords = [
            "sender",
            "receiver",
            "consignment",
            "waybill",
            "tracking",
            "weight",
            "delivery",
            "address",
            "signature",
            "quantity",
            "dimensions",
            "fragile",
        ]
        score = sum(2 for k in keywords if k in text.lower())
        if re.search(r"[A-Z]{2}\d{9,}", text):
            score += 5
        if re.search(r"\d+\.?\d*\s*kg", text.lower()):
            score += 3
        return score

    def _score_delivery(self, text: str) -> int:
        keywords = [
            "pod",
            "proof of delivery",
            "delivered",
            "received",
            "signed",
            "recipient",
            "date delivered",
            "delivery note",
            "signature",
        ]
        score = sum(2 for k in keywords if k in text.lower())
        return score

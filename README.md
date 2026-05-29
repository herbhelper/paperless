# Paperless — AI Logistics Document Processor

**By Cape Intelligence**

Zero-paperwork logistics. Upload a waybill or delivery photo → AI extracts every field automatically.

## Stack

- **Backend**: Python + FastAPI + Tesseract OCR + ONNX YOLOv8n + DuckDB
- **Frontend**: React 18 + TypeScript + Tailwind CSS + Framer Motion
- **Design**: MDS design system (glassmorphism, aurora gradients)
- **Deploy**: Docker Compose

## Quick Start

```bash
# Start backend
cd backend && pip install -r requirements.txt && python app.py
# → http://localhost:9090

# Start frontend
cd frontend && npm install && npm run dev
# → http://localhost:5173

# Or with Docker
docker compose up --build
```

## API Endpoints

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload a waybill or delivery photo |
| GET | `/api/documents` | List all processed documents |
| GET | `/api/documents/:id` | Get single document details |
| GET | `/api/stats` | Dashboard statistics |
| GET | `/api/health` | Health check |

## Architecture

```
Upload → Tesseract OCR → Document Classifier → Field Extractor → ONNX Detector → Structured JSON + Annotated Image
```

## Target Market

SA courier companies (The Courier Guy, Aramex, Fastway), Transnet, cross-border freight forwarders.

## Upgrade Path (with GPU)

- Swap Tesseract → **Chandra OCR 2** (handwriting + forms, SOTA 85.9%)
- Swap lightweight detector → **YOLOE** (ICCV 2025, open-vocabulary)
- Add **Florence-2** for scene understanding & delivery verification

## License

MIT

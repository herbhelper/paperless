# Paperless — AI Logistics Document Processor

**By Cape Intelligence**

Upload a waybill or delivery photo → AI extracts fields, detects damage, verifies delivery.

## One-Click Deploy

[![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new/template?template=https://github.com/herbhelper/paperless)

Or: **Create New Project** → **Deploy from GitHub repo** → Railway auto-detects the Dockerfile.

## Local Dev

```bash
python3 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt && python app.py
# → http://localhost:9090
```

## Why Not Vercel?

The OCR engine (Tesseract) needs system packages that Vercel can't provide. Railway is identical in ease — connect GitHub, it deploys, you get a URL with HTTPS. No config needed.

## API

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/upload` | Upload waybill or delivery photo |
| GET | `/api/documents` | List all processed documents |
| GET | `/api/documents/:id` | Single document details |
| GET | `/api/stats` | Dashboard statistics |
| GET | `/api/health` | Health check |

## Architecture

```
Upload → Tesseract OCR → Classifier → Field Extractor → Lightweight Detector → JSON + Annotated Image
```

MIT

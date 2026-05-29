# Paperless — AI Logistics Document Processor

**By Cape Intelligence**

Zero-paperwork logistics. Upload a waybill or delivery photo → AI extracts every field, detects damage, verifies delivery.

## Stack

- **Backend**: Python + FastAPI + Tesseract OCR + DuckDB
- **Frontend**: React 18 + TypeScript + Tailwind CSS + Framer Motion (served by FastAPI)
- **Design**: Glassmorphism + aurora gradients + lime accent
- **Deploy**: Single Docker container

## Quick Start

```bash
# Local development (need two terminals)
pip install -r requirements.txt && python app.py           # Backend → http://localhost:9090
cd frontend && npm install && npm run dev                  # Frontend → http://localhost:5173

# Production (single process serves everything)
docker compose up --build                                  # → http://localhost:9090
```

## Deploy

**One-click deploys** (single Docker container):

| Platform | Link |
|----------|------|
| Railway  | [![Deploy on Railway](https://railway.app/button.svg)](https://railway.app/new/template?template=https://github.com/herbhelper/paperless) |
| Render   | → New Web Service → Connect repo → Docker runtime |
| Fly.io   | `fly launch` (uses Dockerfile) |
| VPS      | `docker compose up -d` |

**Vercel** (frontend only):
```bash
cd frontend
vercel --prod
# Set VITE_API_URL env var to your deployed backend URL
```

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

## Target Market

SA courier companies (The Courier Guy, Aramex, Fastway), Transnet, freight forwarders.

## License

MIT

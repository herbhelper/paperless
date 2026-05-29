import os, sys, uuid, json, asyncio, logging
from pathlib import Path
from datetime import datetime, timezone
from contextlib import asynccontextmanager

sys.path.insert(0, str(Path(__file__).parent))

from fastapi import FastAPI, UploadFile, File, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse, FileResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
import duckdb

from pipeline import PaperlessPipeline

BASE_DIR = Path(__file__).parent

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("paperless")

UPLOAD_DIR = BASE_DIR / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

pipeline = PaperlessPipeline()


DB_PATH = BASE_DIR / "paperless.duckdb"


def init_db():
    con = duckdb.connect(str(DB_PATH))
    con.execute("""
        CREATE TABLE IF NOT EXISTS documents (
            id VARCHAR PRIMARY KEY,
            filename VARCHAR,
            doc_type VARCHAR,
            status VARCHAR DEFAULT 'processing',
            extracted TEXT,
            detections TEXT,
            verification TEXT,
            image_path VARCHAR,
            annotated_path VARCHAR,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
            processed_at TIMESTAMP
        )
    """)
    con.close()


init_db()


@asynccontextmanager
async def lifespan(app: FastAPI):
    init_db()
    logger.info("Paperless API ready — combining Chandra-grade OCR + YOLO detection")
    yield


app = FastAPI(title="Paperless API", version="1.0.0", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


class StatsResponse(BaseModel):
    total: int
    waybills: int
    deliveries: int
    verified: int
    damaged: int
    recent: list


class DocumentResponse(BaseModel):
    id: str
    filename: str
    doc_type: str
    status: str
    extracted: dict
    detections: list
    verification: dict
    image_path: str
    annotated_path: str
    created_at: str
    processed_at: str | None


def get_db():
    return duckdb.connect(str(DB_PATH))


@app.post("/api/upload")
async def upload_document(file: UploadFile = File(...)):
    doc_id = uuid.uuid4().hex[:12]
    ext = os.path.splitext(file.filename or "doc.jpg")[1] or ".jpg"
    filename = f"{doc_id}{ext}"
    filepath = UPLOAD_DIR / filename

    contents = await file.read()
    with open(filepath, "wb") as f:
        f.write(contents)

    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(None, pipeline.process, str(filepath))

    con = get_db()
    con.execute(
        """
        INSERT INTO documents (id, filename, doc_type, status, extracted, detections, verification, image_path, processed_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
    """,
        (
            doc_id,
            file.filename,
            result["doc_type"],
            result["status"],
            json.dumps(result["extracted"]),
            json.dumps(result["detections"]),
            json.dumps(result["verification"]),
            result.get("annotated_path", ""),
        ),
    )
    con.close()

    return {
        "id": doc_id,
        "status": result["status"],
        "doc_type": result["doc_type"],
        "extracted": result["extracted"],
        "detections": result["detections"],
        "verification": result["verification"],
        "annotated_path": f"/api/files/{os.path.basename(result.get('annotated_path', ''))}"
        if result.get("annotated_path")
        else None,
    }


@app.get("/api/documents")
async def list_documents(limit: int = 50, offset: int = 0):
    con = get_db()
    rows = con.execute(
        """
        SELECT id, filename, doc_type, status, extracted, detections, verification,
               image_path, annotated_path, created_at, processed_at
        FROM documents ORDER BY created_at DESC LIMIT ? OFFSET ?
    """,
        (limit, offset),
    ).fetchall()

    docs = []
    for r in rows:
        docs.append(
            {
                "id": r[0],
                "filename": r[1],
                "doc_type": r[2],
                "status": r[3],
                "extracted": json.loads(r[4]) if r[4] else {},
                "detections": json.loads(r[5]) if r[5] else [],
                "verification": json.loads(r[6]) if r[6] else {},
                "image_path": r[7],
                "annotated_path": r[8],
                "created_at": str(r[9]),
                "processed_at": str(r[10]) if r[10] else None,
            }
        )
    con.close()
    return {"documents": docs, "total": len(docs)}


@app.get("/api/documents/{doc_id}")
async def get_document(doc_id: str):
    con = get_db()
    r = con.execute(
        """
        SELECT id, filename, doc_type, status, extracted, detections, verification,
               image_path, annotated_path, created_at, processed_at
        FROM documents WHERE id = ?
    """,
        (doc_id,),
    ).fetchone()
    con.close()

    if not r:
        raise HTTPException(404, "Document not found")
    return {
        "id": r[0],
        "filename": r[1],
        "doc_type": r[2],
        "status": r[3],
        "extracted": json.loads(r[4]) if r[4] else {},
        "detections": json.loads(r[5]) if r[5] else [],
        "verification": json.loads(r[6]) if r[6] else {},
        "image_path": r[7],
        "annotated_path": r[8],
        "created_at": str(r[9]),
        "processed_at": str(r[10]) if r[10] else None,
    }


@app.get("/api/stats")
async def get_stats():
    con = get_db()
    total = con.execute("SELECT COUNT(*) FROM documents").fetchone()[0]
    waybills = con.execute(
        "SELECT COUNT(*) FROM documents WHERE doc_type = 'waybill'"
    ).fetchone()[0]
    deliveries = con.execute(
        "SELECT COUNT(*) FROM documents WHERE doc_type = 'delivery'"
    ).fetchone()[0]
    verified = con.execute(
        "SELECT COUNT(*) FROM documents WHERE json_extract_string(verification, '$.verified') = 'true'"
    ).fetchone()[0]
    damaged = con.execute(
        "SELECT COUNT(*) FROM documents WHERE json_extract_string(verification, '$.damage_detected') = 'true'"
    ).fetchone()[0]

    recent_rows = con.execute("""
        SELECT id, filename, doc_type, status, created_at
        FROM documents ORDER BY created_at DESC LIMIT 5
    """).fetchall()
    recent = [
        {
            "id": r[0],
            "filename": r[1],
            "doc_type": r[2],
            "status": r[3],
            "created_at": str(r[4]),
        }
        for r in recent_rows
    ]
    con.close()

    return {
        "total": total,
        "waybills": waybills,
        "deliveries": deliveries,
        "verified": verified,
        "damaged": damaged,
        "recent": recent,
    }


@app.get("/api/files/{filename}")
async def get_file(filename: str):
    filepath = UPLOAD_DIR / filename
    if not filepath.exists():
        raise HTTPException(404, "File not found")
    return FileResponse(str(filepath), media_type="image/jpeg")


@app.get("/api/health")
async def health():
    return {"status": "ok", "service": "paperless", "version": "1.0.0"}


STATIC_DIR = BASE_DIR / "static"
if STATIC_DIR.exists() and (STATIC_DIR / "index.html").exists():
    app.mount(
        "/assets", StaticFiles(directory=str(STATIC_DIR / "assets")), name="assets"
    )

    @app.get("/", include_in_schema=False)
    async def serve_index():
        return FileResponse(str(STATIC_DIR / "index.html"), media_type="text/html")

    @app.get("/favicon.svg", include_in_schema=False)
    async def serve_favicon():
        return FileResponse(str(STATIC_DIR / "favicon.svg"))

    @app.get("/icons.svg", include_in_schema=False)
    async def serve_icons():
        return FileResponse(str(STATIC_DIR / "icons.svg"))

    @app.get("/{path:path}", include_in_schema=False)
    async def serve_spa(path: str):
        if path.startswith("api/") or path.startswith("uploads/"):
            raise HTTPException(404)
        filepath = STATIC_DIR / path
        if filepath.exists() and filepath.is_file():
            return FileResponse(str(filepath))
        return FileResponse(str(STATIC_DIR / "index.html"), media_type="text/html")


if __name__ == "__main__":
    import uvicorn

    uvicorn.run("app:app", host="0.0.0.0", port=9090)

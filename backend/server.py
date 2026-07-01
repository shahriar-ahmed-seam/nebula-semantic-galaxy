"""
Nebula FastAPI Server
REST + WebSocket API for the frontend.
Handles indexing, search, coordinates, and chat.
"""
import os
import json
import time
import asyncio
from typing import Optional
from contextlib import asynccontextmanager
from concurrent.futures import ProcessPoolExecutor, ThreadPoolExecutor

from fastapi import FastAPI, WebSocket, WebSocketDisconnect, Query, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from pydantic import BaseModel

from config import settings
from indexer import NebulaIndexer, start_watcher
from reducer import generate_coordinates


# ─── Global state ───────────────────────────────────────────
indexer: Optional[NebulaIndexer] = None
watcher = None
thread_pool = ThreadPoolExecutor(max_workers=2)
ws_clients: list[WebSocket] = []
_coordinates_cache: Optional[dict] = None
_is_computing = False


# ─── Lifespan ───────────────────────────────────────────────
@asynccontextmanager
async def lifespan(app: FastAPI):
    global indexer, watcher
    print("\n╔══════════════════════════════════════════╗")
    print("║        NEBULA - 3D Semantic FS           ║")
    print("╚══════════════════════════════════════════╝\n")

    indexer = NebulaIndexer()

    # Initial scan
    watch_dir = settings.WATCH_DIR
    if os.path.isdir(watch_dir):
        loop = asyncio.get_event_loop()
        await loop.run_in_executor(thread_pool, indexer.scan_directory, watch_dir)

        # Pre-compute coordinates
        await _recompute_coordinates()

        # Start file watcher
        def on_change(event_type, path):
            asyncio.run_coroutine_threadsafe(_notify_clients(event_type, path), loop)

        watcher = start_watcher(indexer, watch_dir, callback=on_change)
    else:
        print(f"[WARN] Watch directory does not exist: {watch_dir}")

    yield

    # Shutdown
    if watcher:
        watcher.stop()
        watcher.join()
    thread_pool.shutdown(wait=False)


app = FastAPI(title="Nebula API", lifespan=lifespan)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


# ─── Helper functions ──────────────────────────────────────
async def _recompute_coordinates(force: bool = False):
    global _coordinates_cache, _is_computing

    if _is_computing:
        return _coordinates_cache

    _is_computing = True
    try:
        if indexer is None:
            return None

        data = indexer.get_all_data()
        if not data.get("ids"):
            _coordinates_cache = {"count": 0, "nodes": [], "connections": [], "clusters": []}
            return _coordinates_cache

        loop = asyncio.get_event_loop()
        _coordinates_cache = await loop.run_in_executor(
            thread_pool,
            lambda: generate_coordinates(data, force=force)
        )
        return _coordinates_cache
    finally:
        _is_computing = False


async def _notify_clients(event_type: str, path: str):
    """Notify all WebSocket clients of file changes."""
    msg = json.dumps({"type": "file_change", "event": event_type, "path": path})
    disconnected = []
    for ws in ws_clients:
        try:
            await ws.send_text(msg)
        except:
            disconnected.append(ws)
    for ws in disconnected:
        ws_clients.remove(ws)


# ─── Models ─────────────────────────────────────────────────
class ScanRequest(BaseModel):
    directory: Optional[str] = None
    force: bool = False


class SearchRequest(BaseModel):
    query: str
    n_results: int = 10


class ChatRequest(BaseModel):
    query: str
    n_context_files: int = 5


# ─── REST Endpoints ─────────────────────────────────────────
@app.get("/api/status")
async def status():
    total = indexer.get_total_files() if indexer else 0
    return {
        "status": "running",
        "total_files": total,
        "watch_dir": settings.WATCH_DIR,
        "computing": _is_computing,
        "has_coordinates": _coordinates_cache is not None and _coordinates_cache.get("count", 0) > 0,
    }


@app.post("/api/scan")
async def scan(req: ScanRequest):
    if indexer is None:
        raise HTTPException(500, "Indexer not initialized")

    directory = req.directory or settings.WATCH_DIR
    if not os.path.isdir(directory):
        raise HTTPException(400, f"Directory not found: {directory}")

    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(
        thread_pool,
        lambda: indexer.scan_directory(directory, force=req.force)
    )

    # Recompute coordinates if anything changed
    if result.get("indexed", 0) > 0 or result.get("deleted", 0) > 0:
        await _recompute_coordinates(force=True)

    return result


@app.get("/api/coordinates")
async def get_coordinates(force: bool = False):
    """Get 3D coordinates for all files."""
    if _coordinates_cache and not force:
        return _coordinates_cache

    result = await _recompute_coordinates(force=force)
    if result is None:
        return {"count": 0, "nodes": [], "connections": [], "clusters": []}
    return result


@app.post("/api/search")
async def search(req: SearchRequest):
    if indexer is None:
        raise HTTPException(500, "Indexer not initialized")

    loop = asyncio.get_event_loop()
    results = await loop.run_in_executor(
        thread_pool,
        lambda: indexer.search(req.query, req.n_results)
    )

    # Also get the query's 3D position
    query_embedding = await loop.run_in_executor(
        thread_pool,
        lambda: indexer.model.encode(req.query, show_progress_bar=False)
    )

    # Find approximate position by averaging nearest file positions
    target_pos = None
    if _coordinates_cache and results:
        nodes = _coordinates_cache.get("nodes", [])
        node_map = {n["id"]: n for n in nodes}
        positions = []
        weights = []
        for r in results[:5]:
            node = node_map.get(r["id"])
            if node:
                positions.append([node["x"], node["y"], node["z"]])
                weights.append(r["similarity"])
        if positions:
            import numpy as np
            positions = np.array(positions)
            weights = np.array(weights)
            weights = weights / weights.sum()
            target_pos = (positions * weights[:, None]).sum(axis=0).tolist()

    return {
        "results": results,
        "target_position": target_pos,
    }


@app.post("/api/chat")
async def chat(req: ChatRequest):
    """RAG Chat: find relevant files and ask Gemini."""
    if indexer is None:
        raise HTTPException(500, "Indexer not initialized")

    # Step 1: Semantic search for relevant files
    loop = asyncio.get_event_loop()
    results = await loop.run_in_executor(
        thread_pool,
        lambda: indexer.search(req.query, req.n_context_files)
    )

    # Step 2: Read file contents
    context_texts = []
    source_files = []
    for r in results:
        filepath = r.get("path", "")
        if os.path.exists(filepath):
            try:
                with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                    content = f.read()[:3000]
                context_texts.append(f"### File: {r['filename']}\n{content}")
                source_files.append({
                    "id": r["id"],
                    "filename": r["filename"],
                    "path": filepath,
                    "similarity": r.get("similarity", 0),
                })
            except:
                pass

    context = "\n\n---\n\n".join(context_texts) if context_texts else "No relevant files found."

    # Step 3: Call the configured LLM provider (or fallback to local response)
    answer = ""
    prompt = f"""You are Nebula, an AI assistant that helps users explore their file system.
Based on the following files from the user's computer, answer their question.

USER QUESTION: {req.query}

RELEVANT FILES:
{context}

INSTRUCTIONS:
- Answer based ONLY on the file contents provided above.
- Reference specific filenames.
- Be concise and helpful.
- If unsure, say so.
"""
    provider = (settings.LLM_PROVIDER or "").lower()

    if provider == "ollama":
        # Fully local inference via Ollama (e.g. gemma3:4b) — no API key, no cloud.
        try:
            import urllib.request
            payload = json.dumps(
                {"model": settings.OLLAMA_MODEL, "prompt": prompt, "stream": False}
            ).encode()
            request = urllib.request.Request(
                f"{settings.OLLAMA_BASE_URL}/api/generate",
                data=payload,
                headers={"Content-Type": "application/json"},
            )
            with urllib.request.urlopen(request, timeout=120) as resp:
                answer = json.loads(resp.read()).get("response", "").strip()
        except Exception as e:
            answer = (
                f"Ollama error: {e}. Is `ollama serve` running with the "
                f"'{settings.OLLAMA_MODEL}' model pulled?"
            )
    elif settings.GEMINI_API_KEY:
        try:
            import google.generativeai as genai
            genai.configure(api_key=settings.GEMINI_API_KEY)
            model = genai.GenerativeModel(settings.GEMINI_MODEL)
            response = model.generate_content(prompt)
            answer = response.text
        except Exception as e:
            answer = f"Gemini API error: {str(e)}. Set NEBULA_GEMINI_API_KEY in .env"
    else:
        # Offline mode: just show relevant files
        answer = f"**Found {len(source_files)} relevant files:**\n\n"
        for sf in source_files:
            answer += f"- **{sf['filename']}** (similarity: {sf['similarity']:.2%})\n"
        answer += (
            "\n*Set NEBULA_LLM_PROVIDER=ollama (local) or NEBULA_GEMINI_API_KEY "
            "for AI-powered answers.*"
        )

    # Find positions for laser beam effect
    target_positions = []
    if _coordinates_cache:
        node_map = {n["id"]: n for n in _coordinates_cache.get("nodes", [])}
        for sf in source_files:
            node = node_map.get(sf["id"])
            if node:
                target_positions.append({
                    "id": sf["id"],
                    "filename": sf["filename"],
                    "x": node["x"],
                    "y": node["y"],
                    "z": node["z"],
                })

    return {
        "answer": answer,
        "sources": source_files,
        "target_positions": target_positions,
    }


@app.get("/api/file/{file_id}")
async def get_file_details(file_id: str):
    """Get detailed info about a specific file."""
    if indexer is None:
        raise HTTPException(500, "Indexer not initialized")

    try:
        result = indexer.collection.get(ids=[file_id], include=["metadatas", "documents"])
        if not result or not result["ids"]:
            raise HTTPException(404, "File not found")

        meta = result["metadatas"][0] if result["metadatas"] else {}
        doc = result["documents"][0] if result["documents"] else ""

        # Try to read more content
        filepath = meta.get("path", "")
        full_content = ""
        if os.path.exists(filepath):
            try:
                with open(filepath, "r", encoding="utf-8", errors="ignore") as f:
                    full_content = f.read()[:5000]
            except:
                pass

        return {
            "id": file_id,
            "metadata": meta,
            "preview": doc,
            "content": full_content,
        }
    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(500, str(e))


@app.post("/api/open-file")
async def open_file(data: dict):
    """Open a file in the OS default application."""
    filepath = data.get("path", "")
    if not filepath or not os.path.exists(filepath):
        raise HTTPException(404, "File not found")

    import subprocess
    import platform

    system = platform.system()
    try:
        if system == "Windows":
            os.startfile(filepath)
        elif system == "Darwin":
            subprocess.run(["open", filepath])
        else:
            subprocess.run(["xdg-open", filepath])
        return {"status": "opened", "path": filepath}
    except Exception as e:
        raise HTTPException(500, f"Failed to open file: {e}")


@app.get("/api/config")
async def get_config():
    return {
        "watch_dir": settings.WATCH_DIR,
        "embedding_model": settings.EMBEDDING_MODEL,
        "embedding_dim": settings.EMBEDDING_DIM,
        "similarity_threshold": settings.SIMILARITY_THRESHOLD,
        "supported_extensions": settings.SUPPORTED_EXTENSIONS,
    }


@app.post("/api/config/watch-dir")
async def set_watch_dir(data: dict):
    """Update the watch directory and trigger a rescan."""
    global watcher

    new_dir = data.get("directory", "")
    if not os.path.isdir(new_dir):
        raise HTTPException(400, f"Directory not found: {new_dir}")

    settings.WATCH_DIR = new_dir

    # Restart watcher
    if watcher:
        watcher.stop()
        watcher.join()

    loop = asyncio.get_event_loop()
    result = await loop.run_in_executor(
        thread_pool,
        lambda: indexer.scan_directory(new_dir)
    )

    def on_change(event_type, path):
        asyncio.run_coroutine_threadsafe(_notify_clients(event_type, path), loop)

    watcher = start_watcher(indexer, new_dir, callback=on_change)
    await _recompute_coordinates(force=True)

    return {"status": "ok", "directory": new_dir, "scan_result": result}


# ─── WebSocket ──────────────────────────────────────────────
@app.websocket("/ws")
async def websocket_endpoint(ws: WebSocket):
    await ws.accept()
    ws_clients.append(ws)
    print(f"[WS] Client connected ({len(ws_clients)} total)")

    try:
        while True:
            data = await ws.receive_text()
            msg = json.loads(data)

            if msg.get("type") == "ping":
                await ws.send_text(json.dumps({"type": "pong"}))

            elif msg.get("type") == "request_coordinates":
                coords = _coordinates_cache or {"count": 0, "nodes": [], "connections": [], "clusters": []}
                await ws.send_text(json.dumps({"type": "coordinates", "data": coords}))

            elif msg.get("type") == "search":
                query = msg.get("query", "")
                if query and indexer:
                    loop = asyncio.get_event_loop()
                    results = await loop.run_in_executor(
                        thread_pool,
                        lambda: indexer.search(query, 10)
                    )
                    await ws.send_text(json.dumps({"type": "search_results", "data": results}))

    except WebSocketDisconnect:
        pass
    except Exception as e:
        print(f"[WS] Error: {e}")
    finally:
        if ws in ws_clients:
            ws_clients.remove(ws)
        print(f"[WS] Client disconnected ({len(ws_clients)} total)")


# ─── Entry point ────────────────────────────────────────────
if __name__ == "__main__":
    import uvicorn
    uvicorn.run(
        "server:app",
        host=settings.HOST,
        port=settings.PORT,
        reload=False,
        log_level="info",
    )

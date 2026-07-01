"""
Nebula File Indexer
Scans directories, extracts text, generates embeddings, stores in ChromaDB.
Optimized for CPU-only machines.
"""
import os
import json
import hashlib
import time
from pathlib import Path
from typing import Optional
from datetime import datetime

import fitz  # PyMuPDF
from watchdog.observers import Observer
from watchdog.events import FileSystemEventHandler
from sentence_transformers import SentenceTransformer
import chromadb
from chromadb.config import Settings as ChromaSettings
from tqdm import tqdm

# Disable ChromaDB telemetry to suppress warnings
os.environ["ANONYMIZED_TELEMETRY"] = "False"

from config import settings


class TextExtractor:
    """Extract text from various file types."""

    @staticmethod
    def extract_pdf(filepath: str) -> str:
        try:
            doc = fitz.open(filepath)
            text = ""
            for page in doc:
                text += page.get_text()
            doc.close()
            return text.strip()
        except Exception as e:
            print(f"  [WARN] Failed to extract PDF {filepath}: {e}")
            return ""

    @staticmethod
    def extract_text(filepath: str) -> str:
        try:
            encodings = ["utf-8", "utf-8-sig", "latin-1", "cp1252"]
            for enc in encodings:
                try:
                    with open(filepath, "r", encoding=enc) as f:
                        return f.read().strip()
                except UnicodeDecodeError:
                    continue
            return ""
        except Exception as e:
            print(f"  [WARN] Failed to read {filepath}: {e}")
            return ""

    @classmethod
    def extract(cls, filepath: str) -> str:
        ext = Path(filepath).suffix.lower()
        if ext == ".pdf":
            return cls.extract_pdf(filepath)
        else:
            return cls.extract_text(filepath)


class FileHashCache:
    """Track file modification to avoid re-embedding unchanged files."""

    def __init__(self, cache_path: str):
        self.cache_path = cache_path
        self.cache = self._load()

    def _load(self) -> dict:
        if os.path.exists(self.cache_path):
            try:
                with open(self.cache_path, "r") as f:
                    return json.load(f)
            except:
                return {}
        return {}

    def save(self):
        with open(self.cache_path, "w") as f:
            json.dump(self.cache, f, indent=2)

    def get_file_hash(self, filepath: str) -> str:
        stat = os.stat(filepath)
        raw = f"{filepath}:{stat.st_size}:{stat.st_mtime}"
        return hashlib.md5(raw.encode()).hexdigest()

    def has_changed(self, filepath: str) -> bool:
        current_hash = self.get_file_hash(filepath)
        stored_hash = self.cache.get(filepath)
        return current_hash != stored_hash

    def update(self, filepath: str):
        self.cache[filepath] = self.get_file_hash(filepath)

    def remove(self, filepath: str):
        self.cache.pop(filepath, None)


def chunk_text(text: str, chunk_size: int = 1000, overlap: int = 200) -> list[str]:
    """Split text into overlapping chunks for better embedding quality."""
    if len(text) <= chunk_size:
        return [text] if text.strip() else []

    chunks = []
    start = 0
    while start < len(text):
        end = start + chunk_size
        chunk = text[start:end]
        if chunk.strip():
            chunks.append(chunk.strip())
        start += chunk_size - overlap

    return chunks


class NebulaIndexer:
    """Main indexer that scans files, generates embeddings, and stores in ChromaDB."""

    def __init__(self):
        print("[Nebula] Initializing indexer...")

        # Load embedding model (CPU)
        print(f"[Nebula] Loading embedding model: {settings.EMBEDDING_MODEL}")
        self.model = SentenceTransformer(settings.EMBEDDING_MODEL, device="cpu")
        print("[Nebula] Model loaded.")

        # Initialize ChromaDB (persistent)
        chroma_path = os.path.join(settings.DATA_DIR, "chromadb")
        os.makedirs(chroma_path, exist_ok=True)
        self.chroma_client = chromadb.PersistentClient(path=chroma_path)
        self.collection = self.chroma_client.get_or_create_collection(
            name=settings.CHROMA_COLLECTION,
            metadata={"hnsw:space": "cosine"}
        )

        # File hash cache
        cache_path = os.path.join(settings.DATA_DIR, "file_hashes.json")
        self.hash_cache = FileHashCache(cache_path)

        # Coordinates cache path
        self.coords_path = os.path.join(settings.DATA_DIR, "coordinates.json")
        self.coords_dirty = False

    def _get_supported_files(self, directory: str) -> list[str]:
        """Recursively find all supported files."""
        files = []
        for root, dirs, filenames in os.walk(directory):
            # Skip hidden directories
            dirs[:] = [d for d in dirs if not d.startswith('.') and d not in ['node_modules', '__pycache__', '.git', 'venv', '.venv', 'env']]
            for fname in filenames:
                ext = Path(fname).suffix.lower()
                if ext in settings.SUPPORTED_EXTENSIONS:
                    fpath = os.path.join(root, fname)
                    size_mb = os.path.getsize(fpath) / (1024 * 1024)
                    if size_mb <= settings.MAX_FILE_SIZE_MB:
                        files.append(fpath)
        return files

    def _file_id(self, filepath: str) -> str:
        """Generate a deterministic ID for a file."""
        return hashlib.sha256(filepath.encode()).hexdigest()[:16]

    def _get_file_type_color(self, ext: str) -> str:
        """Map file extension to a color category."""
        colors = {
            ".py": "python",
            ".js": "javascript",
            ".ts": "typescript",
            ".jsx": "react",
            ".tsx": "react",
            ".java": "java",
            ".c": "c",
            ".cpp": "cpp",
            ".h": "c",
            ".rs": "rust",
            ".go": "golang",
            ".html": "web",
            ".css": "web",
            ".md": "docs",
            ".txt": "docs",
            ".pdf": "pdf",
            ".json": "config",
            ".yaml": "config",
            ".yml": "config",
            ".toml": "config",
        }
        return colors.get(ext, "other")

    def scan_directory(self, directory: str, force: bool = False) -> dict:
        """Scan a directory and index all supported files."""
        print(f"\n[Nebula] Scanning: {directory}")
        all_files = self._get_supported_files(directory)
        print(f"[Nebula] Found {len(all_files)} supported files")

        # Determine which files need (re)indexing
        if force:
            files_to_index = all_files
        else:
            files_to_index = [f for f in all_files if self.hash_cache.has_changed(f)]

        # Detect deleted files
        indexed_paths = set()
        try:
            existing = self.collection.get()
            if existing and existing["metadatas"]:
                for meta in existing["metadatas"]:
                    if meta and "path" in meta:
                        indexed_paths.add(meta["path"])
        except:
            pass

        current_paths = set(all_files)
        deleted = indexed_paths - current_paths

        if deleted:
            print(f"[Nebula] Removing {len(deleted)} deleted files from index")
            for dpath in deleted:
                file_id = self._file_id(dpath)
                try:
                    self.collection.delete(ids=[file_id])
                except:
                    pass
                self.hash_cache.remove(dpath)
            self.coords_dirty = True

        if not files_to_index:
            print("[Nebula] All files up to date. No re-indexing needed.")
            return {"indexed": 0, "skipped": len(all_files), "deleted": len(deleted)}

        print(f"[Nebula] Indexing {len(files_to_index)} new/changed files...")
        self.coords_dirty = True

        indexed = 0
        errors = 0

        # Process in batches
        batch_ids = []
        batch_embeddings = []
        batch_metadatas = []
        batch_documents = []

        for filepath in tqdm(files_to_index, desc="Indexing files"):
            try:
                text = TextExtractor.extract(filepath)
                if not text or len(text.strip()) < 10:
                    continue

                # Truncate very long text for embedding
                embed_text = text[:5000]

                # Generate embedding
                embedding = self.model.encode(embed_text, show_progress_bar=False).tolist()

                ext = Path(filepath).suffix.lower()
                file_id = self._file_id(filepath)
                filename = Path(filepath).name

                metadata = {
                    "path": filepath,
                    "filename": filename,
                    "extension": ext,
                    "file_type": self._get_file_type_color(ext),
                    "size_bytes": os.path.getsize(filepath),
                    "modified": os.path.getmtime(filepath),
                    "indexed_at": time.time(),
                }

                # Store first 500 chars as document for retrieval
                doc_preview = text[:500]

                batch_ids.append(file_id)
                batch_embeddings.append(embedding)
                batch_metadatas.append(metadata)
                batch_documents.append(doc_preview)

                # Flush batch
                if len(batch_ids) >= settings.BATCH_SIZE:
                    self.collection.upsert(
                        ids=batch_ids,
                        embeddings=batch_embeddings,
                        metadatas=batch_metadatas,
                        documents=batch_documents,
                    )
                    for fid_path in [m["path"] for m in batch_metadatas]:
                        self.hash_cache.update(fid_path)
                    indexed += len(batch_ids)
                    batch_ids, batch_embeddings, batch_metadatas, batch_documents = [], [], [], []

            except Exception as e:
                errors += 1
                print(f"\n  [ERROR] {filepath}: {e}")

        # Flush remaining
        if batch_ids:
            self.collection.upsert(
                ids=batch_ids,
                embeddings=batch_embeddings,
                metadatas=batch_metadatas,
                documents=batch_documents,
            )
            for fid_path in [m["path"] for m in batch_metadatas]:
                self.hash_cache.update(fid_path)
            indexed += len(batch_ids)

        self.hash_cache.save()

        print(f"\n[Nebula] Indexing complete: {indexed} indexed, {errors} errors, {len(deleted)} deleted")
        return {"indexed": indexed, "skipped": len(all_files) - len(files_to_index), "deleted": len(deleted), "errors": errors}

    def get_total_files(self) -> int:
        return self.collection.count()

    def search(self, query: str, n_results: int = 10) -> list[dict]:
        """Semantic search: embed query and find nearest files."""
        query_embedding = self.model.encode(query, show_progress_bar=False).tolist()
        results = self.collection.query(
            query_embeddings=[query_embedding],
            n_results=min(n_results, self.collection.count()),
            include=["metadatas", "documents", "distances", "embeddings"]
        )

        files = []
        if results and results["ids"] and results["ids"][0]:
            for i, fid in enumerate(results["ids"][0]):
                meta = results["metadatas"][0][i] if results["metadatas"] else None
                if meta is None:
                    meta = {}
                doc = results["documents"][0][i] if results["documents"] else ""
                dist = results["distances"][0][i] if results["distances"] else 1.0
                files.append({
                    "id": fid,
                    "path": meta.get("path", ""),
                    "filename": meta.get("filename", ""),
                    "extension": meta.get("extension", ""),
                    "file_type": meta.get("file_type", ""),
                    "preview": doc[:200],
                    "similarity": 1 - dist,  # cosine distance to similarity
                })

        return files

    def get_all_data(self) -> dict:
        """Retrieve all indexed data for visualization."""
        count = self.collection.count()
        if count == 0:
            return {"ids": [], "embeddings": [], "metadatas": []}

        result = self.collection.get(
            include=["embeddings", "metadatas", "documents"],
            limit=count
        )
        return result


class FileWatcher(FileSystemEventHandler):
    """Watch directory for file changes and trigger re-indexing."""

    def __init__(self, indexer: NebulaIndexer, callback=None):
        self.indexer = indexer
        self.callback = callback
        self._debounce = {}
        self._debounce_delay = 2.0  # seconds

    def _should_process(self, filepath: str) -> bool:
        ext = Path(filepath).suffix.lower()
        if ext not in settings.SUPPORTED_EXTENSIONS:
            return False
        now = time.time()
        last = self._debounce.get(filepath, 0)
        if now - last < self._debounce_delay:
            return False
        self._debounce[filepath] = now
        return True

    def on_modified(self, event):
        if event.is_directory:
            return
        if self._should_process(event.src_path):
            print(f"\n[Watch] File modified: {event.src_path}")
            self.indexer.scan_directory(os.path.dirname(event.src_path))
            if self.callback:
                self.callback("modified", event.src_path)

    def on_created(self, event):
        if event.is_directory:
            return
        if self._should_process(event.src_path):
            print(f"\n[Watch] File created: {event.src_path}")
            self.indexer.scan_directory(os.path.dirname(event.src_path))
            if self.callback:
                self.callback("created", event.src_path)

    def on_deleted(self, event):
        if event.is_directory:
            return
        ext = Path(event.src_path).suffix.lower()
        if ext in settings.SUPPORTED_EXTENSIONS:
            print(f"\n[Watch] File deleted: {event.src_path}")
            file_id = self.indexer._file_id(event.src_path)
            try:
                self.indexer.collection.delete(ids=[file_id])
                self.indexer.hash_cache.remove(event.src_path)
                self.indexer.hash_cache.save()
                self.indexer.coords_dirty = True
            except:
                pass
            if self.callback:
                self.callback("deleted", event.src_path)


def start_watcher(indexer: NebulaIndexer, directory: str, callback=None) -> Observer:
    """Start watching a directory for changes."""
    handler = FileWatcher(indexer, callback=callback)
    observer = Observer()
    observer.schedule(handler, directory, recursive=True)
    observer.start()
    print(f"[Nebula] Watching: {directory}")
    return observer


if __name__ == "__main__":
    # Standalone indexing run
    indexer = NebulaIndexer()
    result = indexer.scan_directory(settings.WATCH_DIR)
    print(f"\nResults: {result}")
    print(f"Total files in database: {indexer.get_total_files()}")

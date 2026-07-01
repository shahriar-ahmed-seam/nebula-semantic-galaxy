"""
Nebula Backend Configuration
"""
import os
from pydantic_settings import BaseSettings
from pathlib import Path


class Settings(BaseSettings):
    # Directories
    WATCH_DIR: str = str(Path.home() / "Documents")
    DATA_DIR: str = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "data")

    # Embedding model (CPU-optimized, 384 dimensions)
    EMBEDDING_MODEL: str = "all-MiniLM-L6-v2"
    EMBEDDING_DIM: int = 384

    # UMAP parameters (CPU-optimized)
    UMAP_N_NEIGHBORS: int = 15
    UMAP_MIN_DIST: float = 0.1
    UMAP_METRIC: str = "cosine"
    UMAP_N_COMPONENTS: int = 3

    # Clustering
    KMEANS_N_CLUSTERS: int = 8

    # File types to index
    SUPPORTED_EXTENSIONS: list[str] = [".md", ".txt", ".pdf", ".py", ".js", ".ts", ".jsx", ".tsx", ".java", ".c", ".cpp", ".h", ".rs", ".go", ".html", ".css", ".json", ".yaml", ".yml", ".toml"]

    # Similarity threshold for drawing connections
    SIMILARITY_THRESHOLD: float = 0.8

    # ChromaDB
    CHROMA_COLLECTION: str = "nebula_files"

    # Gemini (Free Tier)
    GEMINI_API_KEY: str = ""
    GEMINI_MODEL: str = "gemini-flash-lite-latest"

    # LLM provider for RAG chat: "ollama" (local), "gemini" (hosted), or "" (offline)
    LLM_PROVIDER: str = "gemini"
    OLLAMA_BASE_URL: str = "http://localhost:11434"
    OLLAMA_MODEL: str = "gemma3:4b"

    # Server
    HOST: str = "0.0.0.0"
    PORT: int = 8000
    WS_PORT: int = 8001

    # Processing
    CHUNK_SIZE: int = 1000
    CHUNK_OVERLAP: int = 200
    MAX_FILE_SIZE_MB: int = 10
    BATCH_SIZE: int = 32

    class Config:
        env_file = ".env"
        env_prefix = "NEBULA_"


settings = Settings()

# Ensure data directory exists
os.makedirs(settings.DATA_DIR, exist_ok=True)

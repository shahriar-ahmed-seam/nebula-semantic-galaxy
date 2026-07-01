"""
Nebula Dimensionality Reduction Engine
Reduces high-dimensional embeddings to 3D coordinates using UMAP.
Clusters files using KMeans for color labeling.
CPU-optimized for Intel integrated GPUs.
"""
import os
import json
import time
import numpy as np
from typing import Optional

from config import settings


def reduce_dimensions(
    embeddings: np.ndarray,
    n_components: int = 3,
    n_neighbors: int = 15,
    min_dist: float = 0.1,
    metric: str = "cosine",
) -> np.ndarray:
    """
    Reduce high-dimensional embeddings to n_components using UMAP.
    Optimized for CPU execution.
    """
    import umap

    print(f"[UMAP] Reducing {embeddings.shape} -> ({embeddings.shape[0]}, {n_components})")
    start = time.time()

    # For very small datasets, adjust n_neighbors
    actual_neighbors = min(n_neighbors, max(2, embeddings.shape[0] - 1))

    reducer = umap.UMAP(
        n_components=n_components,
        n_neighbors=actual_neighbors,
        min_dist=min_dist,
        metric=metric,
        random_state=42,
        low_memory=True,  # CPU optimization
        n_jobs=1,  # Single thread for stability
    )

    coords_3d = reducer.fit_transform(embeddings)

    elapsed = time.time() - start
    print(f"[UMAP] Reduction complete in {elapsed:.2f}s")

    return coords_3d


def cluster_files(
    embeddings: np.ndarray,
    n_clusters: int = 8,
) -> tuple[np.ndarray, list[str]]:
    """
    Assign cluster labels using KMeans.
    Returns cluster labels and auto-generated cluster names.
    """
    from sklearn.cluster import KMeans

    # Adjust clusters for small datasets
    actual_clusters = min(n_clusters, max(2, embeddings.shape[0]))

    print(f"[Cluster] Running KMeans with {actual_clusters} clusters on {embeddings.shape[0]} points")

    kmeans = KMeans(
        n_clusters=actual_clusters,
        random_state=42,
        n_init=10,
    )
    labels = kmeans.fit_predict(embeddings)

    # Generate placeholder cluster names (will be enriched by LLM later)
    cluster_names = [f"Cluster {i}" for i in range(actual_clusters)]

    return labels, cluster_names


def compute_similarities(
    embeddings: np.ndarray,
    threshold: float = 0.8,
    max_connections: int = 5000,
) -> list[tuple[int, int, float]]:
    """
    Compute cosine similarities between all pairs.
    Returns connections above threshold.
    Optimized to avoid O(n^2) explosion.
    """
    from sklearn.metrics.pairwise import cosine_similarity

    n = embeddings.shape[0]
    print(f"[Similarity] Computing for {n} vectors (threshold={threshold})")
    start = time.time()

    connections = []

    # Process in chunks to manage memory
    chunk_size = 500
    for i in range(0, n, chunk_size):
        end_i = min(i + chunk_size, n)
        chunk = embeddings[i:end_i]

        # Compute similarity of this chunk against all vectors
        sims = cosine_similarity(chunk, embeddings)

        for local_idx in range(sims.shape[0]):
            global_i = i + local_idx
            for j in range(global_i + 1, n):
                if sims[local_idx, j] >= threshold:
                    connections.append((global_i, j, float(sims[local_idx, j])))

                    if len(connections) >= max_connections:
                        elapsed = time.time() - start
                        print(f"[Similarity] Reached max connections ({max_connections}) in {elapsed:.2f}s")
                        return connections

    elapsed = time.time() - start
    print(f"[Similarity] Found {len(connections)} connections in {elapsed:.2f}s")
    return connections


def normalize_coordinates(coords: np.ndarray, scale: float = 50.0) -> np.ndarray:
    """Normalize coordinates to a reasonable 3D space scale."""
    # Center at origin
    coords = coords - coords.mean(axis=0)

    # Scale to desired range
    max_range = np.abs(coords).max()
    if max_range > 0:
        coords = coords / max_range * scale

    return coords


def generate_coordinates(
    collection_data: dict,
    force: bool = False,
    cache_path: Optional[str] = None,
) -> dict:
    """
    Full pipeline: embeddings -> UMAP 3D -> KMeans clusters -> JSON output.
    Returns the complete coordinate dataset for the frontend.
    """
    if cache_path is None:
        cache_path = os.path.join(settings.DATA_DIR, "coordinates.json")

    # Check cache
    if not force and os.path.exists(cache_path):
        try:
            with open(cache_path, "r") as f:
                cached = json.load(f)
            if cached.get("count", 0) == len(collection_data.get("ids", [])):
                print("[Coords] Using cached coordinates")
                return cached
        except:
            pass

    ids = collection_data.get("ids", [])
    embeddings_raw = collection_data.get("embeddings", [])
    metadatas = collection_data.get("metadatas", [])
    documents = collection_data.get("documents", [])

    if not ids or not embeddings_raw:
        return {"count": 0, "nodes": [], "connections": [], "clusters": []}

    embeddings = np.array(embeddings_raw, dtype=np.float32)
    n = embeddings.shape[0]

    print(f"\n[Pipeline] Processing {n} files...")
    pipeline_start = time.time()

    # Step 1: Dimensionality reduction
    if n < 4:
        # Too few points for UMAP, use random placement
        coords_3d = np.random.randn(n, 3) * 10
    else:
        coords_3d = reduce_dimensions(
            embeddings,
            n_components=settings.UMAP_N_COMPONENTS,
            n_neighbors=settings.UMAP_N_NEIGHBORS,
            min_dist=settings.UMAP_MIN_DIST,
            metric=settings.UMAP_METRIC,
        )

    # Step 2: Normalize to a nice 3D space
    coords_3d = normalize_coordinates(coords_3d, scale=50.0)

    # Step 3: Cluster
    if n < 3:
        labels = np.zeros(n, dtype=int)
        cluster_names = ["All Files"]
    else:
        labels, cluster_names = cluster_files(embeddings, settings.KMEANS_N_CLUSTERS)

    # Step 4: Compute inter-file connections
    if n > 1:
        connections = compute_similarities(embeddings, settings.SIMILARITY_THRESHOLD)
    else:
        connections = []

    # Step 5: Compute cluster centers for labels
    cluster_centers = []
    unique_labels = np.unique(labels)
    for label in unique_labels:
        mask = labels == label
        center = coords_3d[mask].mean(axis=0)
        cluster_centers.append({
            "id": int(label),
            "name": cluster_names[int(label)] if int(label) < len(cluster_names) else f"Cluster {label}",
            "x": float(center[0]),
            "y": float(center[1]),
            "z": float(center[2]),
            "count": int(mask.sum()),
        })

    # Step 6: Build node list
    nodes = []
    for i in range(n):
        meta = metadatas[i] if i < len(metadatas) else None
        if meta is None:
            meta = {}
        doc = documents[i] if i < len(documents) else ""
        nodes.append({
            "id": ids[i],
            "x": float(coords_3d[i, 0]),
            "y": float(coords_3d[i, 1]),
            "z": float(coords_3d[i, 2]),
            "cluster": int(labels[i]),
            "path": meta.get("path", ""),
            "filename": meta.get("filename", ""),
            "extension": meta.get("extension", ""),
            "file_type": meta.get("file_type", "other"),
            "size_bytes": meta.get("size_bytes", 0),
            "preview": (doc[:150] if doc else ""),
        })

    # Step 7: Build connection list
    conn_list = []
    for src, dst, sim in connections:
        conn_list.append({
            "source": int(src),
            "target": int(dst),
            "similarity": round(sim, 4),
        })

    result = {
        "count": n,
        "nodes": nodes,
        "connections": conn_list,
        "clusters": cluster_centers,
        "generated_at": time.time(),
    }

    elapsed = time.time() - pipeline_start
    print(f"[Pipeline] Complete in {elapsed:.2f}s: {n} nodes, {len(conn_list)} connections, {len(cluster_centers)} clusters")

    # Cache result
    with open(cache_path, "w") as f:
        json.dump(result, f)

    return result

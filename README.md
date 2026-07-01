# 🌌 Nebula — The 3D Semantic File System

> **Fly through your files. Search by meaning, not by name.**

Nebula reimagines how you interact with your local files. Instead of browsing folders, you navigate a **3D galaxy** where each star is a file, positioned by its **semantic meaning**. Files about "React" float near files about "JavaScript." Files about "Cooking" orbit light-years away.

![Nebula Screenshot](docs/screenshot-placeholder.png)

---

## ✨ Features

- **3D Semantic Galaxy** — Your files visualized as a glowing nebula of particles, clustered by topic
- **Instant Semantic Search** — Type a concept and the camera flies to matching files in 3D space
- **RAG Chat** — "Chat with your file system" using Gemini AI or offline mode
- **Laser Beams** — Visual connections from AI answers to source files
- **File Connections** — Faint lines link semantically similar documents
- **Cluster Labels** — Auto-labeled topic groups floating in space
- **LOD System** — Distant files are dots; close files expand into info cards
- **Real-time Indexing** — File watcher auto-indexes new/changed files
- **Intel GPU Optimized** — Runs at 60fps on integrated graphics via InstancedMesh + custom shaders
- **100% Local & Private** — All embeddings run on CPU, no cloud required (Gemini chat is optional)

---

## 🏗️ Architecture

```
┌─────────────────────────────────────────────────────┐
│                    FRONTEND                          │
│  React + Three.js (R3F) + Custom GLSL Shaders       │
│  ┌──────────┐ ┌──────────┐ ┌────────────┐          │
│  │ Galaxy   │ │ Search   │ │ Chat Panel │          │
│  │ (Points) │ │ (Fly-to) │ │ (RAG/LLM)  │          │
│  └──────────┘ └──────────┘ └────────────┘          │
│         ↕ REST + WebSocket                          │
├─────────────────────────────────────────────────────┤
│                    BACKEND                           │
│  FastAPI + Python                                    │
│  ┌──────────┐ ┌──────────┐ ┌────────────┐          │
│  │ Indexer  │ │ UMAP     │ │ Gemini API │          │
│  │(Watchdog)│ │ Reducer  │ │ (Optional) │          │
│  └──────────┘ └──────────┘ └────────────┘          │
│         ↕                                            │
│  ┌──────────────────────────────────────┐           │
│  │ ChromaDB (Vector DB) + File Cache    │           │
│  └──────────────────────────────────────┘           │
└─────────────────────────────────────────────────────┘
```

---

## 🛠️ Tech Stack

| Layer | Technology | Purpose |
|-------|-----------|---------|
| **Frontend** | React 18, Three.js, React Three Fiber, Drei | 3D visualization |
| **Shaders** | Custom GLSL (vertex + fragment) | Glowing star particles, additive blending |
| **State** | Zustand | Global state management |
| **Styling** | Tailwind CSS | HUD, chat panel, glassmorphism UI |
| **Backend** | FastAPI, Uvicorn | REST API + WebSocket |
| **Embeddings** | sentence-transformers (`all-MiniLM-L6-v2`) | CPU-optimized text embeddings (384 dim) |
| **Dim. Reduction** | UMAP | 384D → 3D coordinate projection |
| **Clustering** | scikit-learn KMeans | Auto-group files by topic |
| **Vector DB** | ChromaDB | Persistent vector storage + similarity search |
| **File Watching** | Watchdog | Real-time file change detection |
| **AI Chat** | **Ollama** (`gemma3:4b`, local) or Google Gemini | RAG answers from file context |

## 🤖 AI provider

Nebula's RAG chat works with a fully local model or a hosted one — pick via
`NEBULA_LLM_PROVIDER`:

```env
# Fully local, no API key (recommended for privacy)
NEBULA_LLM_PROVIDER=ollama
NEBULA_OLLAMA_MODEL=gemma3:4b

# or hosted
NEBULA_LLM_PROVIDER=gemini
NEBULA_GEMINI_API_KEY=your_key
```

For the local path: `ollama pull gemma3:4b` and make sure `ollama serve` is running.

---

## 🚀 Quick Start

### Prerequisites

- **Python 3.10+**
- **Node.js 18+**
- **~2GB RAM** (for embedding model)

### Setup

```bash
# Clone the repository
git clone https://github.com/yourusername/nebula.git
cd nebula

# Run the setup script (Windows)
setup.bat

# Or manually:
# 1. Backend
cd backend
python -m venv venv
venv\Scripts\activate
pip install -r requirements.txt
copy .env.example .env
# Edit .env to set NEBULA_GEMINI_API_KEY (optional)

# 2. Frontend
cd ../frontend
npm install
```

### Run

```bash
# Option 1: Quick start (opens both servers)
start.bat

# Option 2: Manual
# Terminal 1 — Backend
cd backend
venv\Scripts\activate
python server.py

# Terminal 2 — Frontend
cd frontend
npm run dev
```

Open **http://localhost:3000** 🌌

---

## ⚙️ Configuration

Edit `backend/.env`:

```env
# Directory to scan and index
NEBULA_WATCH_DIR=C:\Users\YourName\Documents

# Gemini API Key (optional — get free at https://aistudio.google.com/app/apikey)
NEBULA_GEMINI_API_KEY=your_key_here

# Similarity threshold for connections (0.0 - 1.0)
NEBULA_SIMILARITY_THRESHOLD=0.8

# Number of topic clusters
NEBULA_KMEANS_N_CLUSTERS=8
```

---

## 🎮 Controls

| Input | Action |
|-------|--------|
| **Mouse Drag** | Orbit camera |
| **Scroll** | Zoom in/out |
| **Right Drag** | Pan |
| **Click** star | Select file (show info card) |
| **Double-Click** | Fly to file + select |
| **Ctrl+K** | Open search bar |
| **H** | Toggle HUD |
| **C** | Toggle connections |
| **L** | Toggle cluster labels |
| **Esc** | Clear selection |

---

## 🔧 Performance Notes

Nebula is designed to run on **Intel integrated GPUs**:

- **InstancedMesh** renders all particles in a single draw call
- **Custom GLSL shaders** create the glow effect without post-processing bloom
- **Spatial grid** (pseudo-octree) for O(1) hover detection instead of O(n) raycasting
- **Adaptive DPR** automatically lowers resolution on low-end hardware
- **Throttled hover** checks at 20fps to reduce CPU load
- **Delta indexing** only re-embeds changed files (via content hash)
- **UMAP is pre-computed** and cached — no real-time dimensionality reduction

---

## 📁 Project Structure

```
nebula/
├── backend/
│   ├── config.py          # Settings & environment variables
│   ├── indexer.py          # File scanner, text extractor, embedder
│   ├── reducer.py          # UMAP dimensionality reduction + clustering
│   ├── server.py           # FastAPI REST + WebSocket server
│   ├── requirements.txt    # Python dependencies
│   ├── .env.example        # Environment template
│   └── data/               # (generated) ChromaDB + cached coordinates
│
├── frontend/
│   ├── src/
│   │   ├── App.jsx                    # Main application
│   │   ├── main.jsx                   # React entry point
│   │   ├── index.css                  # Global styles + glassmorphism
│   │   ├── store/
│   │   │   └── useNebulaStore.js      # Zustand state management
│   │   ├── components/
│   │   │   ├── Scene.jsx              # Three.js canvas composition
│   │   │   ├── Galaxy.jsx             # Particle system (InstancedMesh)
│   │   │   ├── Connections.jsx        # Similarity lines (LineSegments)
│   │   │   ├── ClusterLabels.jsx      # Floating 3D cluster names
│   │   │   ├── FileTooltip.jsx        # LOD info cards
│   │   │   ├── LaserBeams.jsx         # Chat → source visual beams
│   │   │   ├── BackgroundStars.jsx    # Skybox star field
│   │   │   ├── CameraController.jsx   # Fly-to + orbit controls
│   │   │   ├── NodeInteraction.jsx    # Spatial-indexed mouse picking
│   │   │   ├── HUD.jsx               # Heads-up display overlay
│   │   │   ├── SearchBar.jsx          # Semantic search + results
│   │   │   ├── ChatPanel.jsx          # RAG chat interface
│   │   │   ├── Toolbar.jsx            # Controls + settings
│   │   │   └── LoadingScreen.jsx      # Startup animation
│   │   ├── shaders/
│   │   │   └── particles.js           # Custom GLSL shaders
│   │   └── utils/
│   │       └── colors.js              # File type colors + helpers
│   ├── index.html
│   ├── package.json
│   ├── vite.config.js
│   ├── tailwind.config.js
│   └── postcss.config.js
│
├── setup.bat              # One-click setup (Windows)
├── start.bat              # One-click launch (Windows)
├── start-backend.bat      # Launch backend only
├── start-frontend.bat     # Launch frontend only
├── .gitignore
└── README.md
```

---

## 🧪 API Endpoints

| Method | Endpoint | Description |
|--------|----------|-------------|
| `GET` | `/api/status` | Server status + file count |
| `GET` | `/api/coordinates` | 3D coordinates for all files |
| `POST` | `/api/scan` | Trigger directory scan |
| `POST` | `/api/search` | Semantic search + fly-to position |
| `POST` | `/api/chat` | RAG chat with file context |
| `GET` | `/api/file/:id` | File details + content preview |
| `POST` | `/api/open-file` | Open file in OS default app |
| `GET` | `/api/config` | Current configuration |
| `POST` | `/api/config/watch-dir` | Change watch directory |
| `WS` | `/ws` | WebSocket for live updates |

---

## 🎯 Roadmap

- [ ] Tauri desktop wrapper for native app feel
- [ ] GPU-accelerated UMAP via WebAssembly
- [ ] Real-time collaborative viewing (multi-user)
- [ ] Custom cluster naming via LLM
- [ ] File previews (PDF thumbnails, code syntax highlighting)
- [ ] Timeline view (files by creation/modification date)
- [ ] Voice search ("Hey Nebula, show me my Python scripts")

---

## ☁️ Deployment

Nebula is a **local-first** app — the backend indexes files on the machine it runs
on. To host it:

- **Backend → Render:** a `render.yaml` blueprint is included. The embedding model
  needs real RAM, so use at least a Standard instance. Set `NEBULA_LLM_PROVIDER`
  and (if using Gemini) `NEBULA_GEMINI_API_KEY` in the Render dashboard.
- **Frontend → Vercel:** deploy `frontend/` (Vite). Point it at your backend URL
  via a `VITE_API_URL` env var.

> Note: the galaxy renders data from files the backend can see, so a public cloud
> instance is best paired with a demo dataset rather than a personal drive.

## 📄 License

MIT — Build something amazing.

---

Built with 🌌 and caffeine.

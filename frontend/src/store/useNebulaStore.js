/**
 * Nebula Global Store (Zustand)
 * Central state management for the entire application.
 */
import { create } from 'zustand'

const API_BASE = '/api'

const useNebulaStore = create((set, get) => ({
  // ─── Data ────────────────────────────────────
  nodes: [],
  connections: [],
  clusters: [],
  totalFiles: 0,
  isLoading: true,
  error: null,

  // ─── Selection ───────────────────────────────
  selectedNode: null,
  hoveredNode: null,
  searchResults: [],
  searchQuery: '',

  // ─── Camera ──────────────────────────────────
  cameraTarget: null, // {x, y, z} to fly to
  cameraFlySpeed: 2.0,

  // ─── Chat ────────────────────────────────────
  chatOpen: false,
  chatMessages: [],
  chatLoading: false,
  laserTargets: [], // positions for laser beam effect

  // ─── Camera Mode ─────────────────────────────
  flyMode: false, // keyboard WASD/Arrow fly mode
  flySpeed: 30,   // units per second

  // ─── HUD ─────────────────────────────────────
  fps: 60,
  renderTime: 0,
  showHUD: true,
  showConnections: true,
  showLabels: true,

  // ─── Settings ────────────────────────────────
  watchDir: '',
  isComputing: false,

  // ─── WebSocket ───────────────────────────────
  ws: null,

  // ─── Actions ─────────────────────────────────

  /** Fetch coordinates from the backend */
  fetchCoordinates: async (force = false) => {
    set({ isLoading: true, error: null })
    try {
      const res = await fetch(`${API_BASE}/coordinates?force=${force}`)
      if (!res.ok) throw new Error(`HTTP ${res.status}`)
      const data = await res.json()

      set({
        nodes: data.nodes || [],
        connections: data.connections || [],
        clusters: data.clusters || [],
        totalFiles: data.count || 0,
        isLoading: false,
      })
    } catch (err) {
      set({ error: err.message, isLoading: false })
      console.error('[Nebula] Failed to fetch coordinates:', err)
    }
  },

  /** Fetch server status */
  fetchStatus: async () => {
    try {
      const res = await fetch(`${API_BASE}/status`)
      const data = await res.json()
      set({
        totalFiles: data.total_files,
        watchDir: data.watch_dir,
        isComputing: data.computing,
      })
    } catch (err) {
      console.error('[Nebula] Failed to fetch status:', err)
    }
  },

  /** Trigger a directory scan */
  triggerScan: async (directory, force = false) => {
    set({ isComputing: true })
    try {
      const res = await fetch(`${API_BASE}/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directory, force }),
      })
      const data = await res.json()

      // Refresh coordinates after scan
      await get().fetchCoordinates(true)
      set({ isComputing: false })
      return data
    } catch (err) {
      set({ isComputing: false })
      console.error('[Nebula] Scan failed:', err)
    }
  },

  /** Semantic search */
  performSearch: async (query) => {
    if (!query.trim()) {
      set({ searchResults: [], searchQuery: '', cameraTarget: null })
      return
    }

    set({ searchQuery: query })
    try {
      const res = await fetch(`${API_BASE}/search`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, n_results: 10 }),
      })
      const data = await res.json()

      set({ searchResults: data.results || [] })

      // Fly camera to the search target
      if (data.target_position) {
        set({
          cameraTarget: {
            x: data.target_position[0],
            y: data.target_position[1],
            z: data.target_position[2],
          }
        })
      }
    } catch (err) {
      console.error('[Nebula] Search failed:', err)
    }
  },

  /** Chat with the file system */
  sendChatMessage: async (query) => {
    const messages = get().chatMessages
    set({
      chatMessages: [...messages, { role: 'user', content: query }],
      chatLoading: true,
      laserTargets: [],
    })

    try {
      const res = await fetch(`${API_BASE}/chat`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, n_context_files: 5 }),
      })
      const data = await res.json()

      set({
        chatMessages: [
          ...get().chatMessages,
          {
            role: 'assistant',
            content: data.answer,
            sources: data.sources,
          }
        ],
        chatLoading: false,
        laserTargets: data.target_positions || [],
      })

      // Fly to the first source file
      if (data.target_positions && data.target_positions.length > 0) {
        const t = data.target_positions[0]
        set({ cameraTarget: { x: t.x, y: t.y, z: t.z } })
      }

    } catch (err) {
      set({
        chatMessages: [
          ...get().chatMessages,
          { role: 'assistant', content: `Error: ${err.message}` }
        ],
        chatLoading: false,
      })
    }
  },

  /** Select a node */
  selectNode: (node) => set({ selectedNode: node }),
  clearSelection: () => set({ selectedNode: null }),

  /** Hover a node */
  setHoveredNode: (node) => set({ hoveredNode: node }),
  clearHoveredNode: () => set({ hoveredNode: null }),

  /** Camera */
  flyToNode: (node) => {
    if (node) {
      set({ cameraTarget: { x: node.x, y: node.y, z: node.z } })
    }
  },
  clearCameraTarget: () => set({ cameraTarget: null }),

  /** HUD */
  setFps: (fps) => set({ fps }),
  setRenderTime: (t) => set({ renderTime: t }),
  toggleHUD: () => set(s => ({ showHUD: !s.showHUD })),
  toggleConnections: () => set(s => ({ showConnections: !s.showConnections })),
  toggleLabels: () => set(s => ({ showLabels: !s.showLabels })),
  toggleFlyMode: () => set(s => ({ flyMode: !s.flyMode })),
  setFlySpeed: (speed) => set({ flySpeed: speed }),

  /** Chat panel */
  toggleChat: () => set(s => ({ chatOpen: !s.chatOpen })),

  /** Open file on OS */
  openFile: async (path) => {
    try {
      await fetch(`${API_BASE}/open-file`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ path }),
      })
    } catch (err) {
      console.error('[Nebula] Failed to open file:', err)
    }
  },

  /** WebSocket connection */
  connectWS: () => {
    // Connect directly to backend WebSocket (bypassing Vite proxy)
    const wsUrl = 'ws://localhost:8000/ws'
    const ws = new WebSocket(wsUrl)

    ws.onopen = () => {
      console.log('[WS] Connected')
      set({ ws })
    }

    ws.onmessage = (event) => {
      try {
        const msg = JSON.parse(event.data)
        if (msg.type === 'file_change') {
          // Debounced refresh
          setTimeout(() => get().fetchCoordinates(true), 2000)
        }
      } catch {}
    }

    ws.onclose = () => {
      console.log('[WS] Disconnected, reconnecting in 3s...')
      set({ ws: null })
      setTimeout(() => get().connectWS(), 3000)
    }

    ws.onerror = () => {
      ws.close()
    }
  },
}))

export default useNebulaStore

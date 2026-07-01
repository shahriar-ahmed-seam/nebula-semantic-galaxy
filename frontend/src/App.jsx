/**
 * App - Main application component.
 * Nebula: The 3D Semantic File System
 */
import React, { useEffect, useState } from 'react'
import useNebulaStore from './store/useNebulaStore'
import Scene from './components/Scene'
import HUD from './components/HUD'
import SearchBar from './components/SearchBar'
import ChatPanel from './components/ChatPanel'
import Toolbar from './components/Toolbar'
import LoadingScreen from './components/LoadingScreen'

export default function App() {
  const {
    fetchCoordinates,
    fetchStatus,
    connectWS,
    isLoading,
    error,
    nodes,
  } = useNebulaStore()

  const [initialLoad, setInitialLoad] = useState(true)
  const [loadMessage, setLoadMessage] = useState('Connecting to Nebula engine...')

  useEffect(() => {
    const init = async () => {
      try {
        // Fetch status first
        setLoadMessage('Checking system status...')
        await fetchStatus()

        // Fetch coordinates
        setLoadMessage('Computing 3D coordinates...')
        await fetchCoordinates()

        // Connect WebSocket for live updates
        connectWS()

        // Done
        setTimeout(() => setInitialLoad(false), 800)  // Brief delay for smooth transition
      } catch (err) {
        console.error('[Nebula] Init error:', err)
        setLoadMessage(`Error: ${err.message}. Is the backend running?`)
      }
    }
    init()
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const handler = (e) => {
      // H = toggle HUD
      if (e.key === 'h' && !e.ctrlKey && !e.metaKey && e.target.tagName !== 'INPUT') {
        useNebulaStore.getState().toggleHUD()
      }
      // C = toggle connections
      if (e.key === 'c' && !e.ctrlKey && !e.metaKey && e.target.tagName !== 'INPUT') {
        useNebulaStore.getState().toggleConnections()
      }
      // L = toggle labels
      if (e.key === 'l' && !e.ctrlKey && !e.metaKey && e.target.tagName !== 'INPUT') {
        useNebulaStore.getState().toggleLabels()
      }
      // Escape = clear selection
      if (e.key === 'Escape') {
        useNebulaStore.getState().clearSelection()
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  return (
    <div className="w-full h-full relative">
      {/* Loading screen */}
      {initialLoad && <LoadingScreen message={loadMessage} />}

      {/* 3D Scene (always rendered for smooth transition) */}
      <div className="absolute inset-0">
        <Scene />
      </div>

      {/* HUD Overlay */}
      <HUD />

      {/* Search Bar (top center) */}
      <SearchBar />

      {/* Chat Panel (bottom right) */}
      <ChatPanel />

      {/* Toolbar (bottom center) */}
      <Toolbar />

      {/* Error overlay */}
      {error && !initialLoad && (
        <div className="fixed top-16 right-4 z-50 glass rounded-xl px-4 py-3 max-w-sm">
          <div className="flex items-center gap-2">
            <div className="w-2 h-2 rounded-full bg-red-500" />
            <span className="text-xs text-red-400">Connection Error</span>
          </div>
          <p className="text-[10px] text-nebula-muted mt-1">{error}</p>
          <button
            onClick={() => {
              useNebulaStore.setState({ error: null })
              fetchCoordinates()
            }}
            className="text-[10px] text-nebula-accent mt-2 hover:underline"
          >
            Retry
          </button>
        </div>
      )}

      {/* Empty state */}
      {!initialLoad && !isLoading && nodes.length === 0 && !error && (
        <div className="fixed inset-0 z-40 flex items-center justify-center pointer-events-none">
          <div className="text-center pointer-events-auto">
            <div className="text-5xl mb-4">🌌</div>
            <h2 className="text-xl font-bold text-white mb-2">No Files Indexed</h2>
            <p className="text-sm text-nebula-muted max-w-md">
              Nebula needs to scan a directory to build the galaxy.
              Configure a watch directory in Settings.
            </p>
            <button
              onClick={() => useNebulaStore.getState().triggerScan(null, true)}
              className="mt-4 px-4 py-2 bg-nebula-accent/20 text-nebula-accent rounded-lg hover:bg-nebula-accent/30 transition-colors text-sm"
            >
              Scan Documents Folder
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

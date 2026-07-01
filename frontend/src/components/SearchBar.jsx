/**
 * SearchBar - Semantic search that flies the camera to results.
 */
import React, { useState, useRef, useEffect } from 'react'
import { FiSearch, FiX } from 'react-icons/fi'
import useNebulaStore from '../store/useNebulaStore'
import { getFileColorHex, getFileIcon, truncatePath } from '../utils/colors'

export default function SearchBar() {
  const [query, setQuery] = useState('')
  const [isOpen, setIsOpen] = useState(false)
  const inputRef = useRef()
  const { performSearch, searchResults, searchQuery, flyToNode } = useNebulaStore()

  // Keyboard shortcut: Ctrl+K to open search
  useEffect(() => {
    const handler = (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') {
        e.preventDefault()
        setIsOpen(true)
        setTimeout(() => inputRef.current?.focus(), 100)
      }
      if (e.key === 'Escape') {
        setIsOpen(false)
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [])

  const handleSearch = async (e) => {
    e.preventDefault()
    if (query.trim()) {
      await performSearch(query.trim())
    }
  }

  const handleClear = () => {
    setQuery('')
    performSearch('')
  }

  const handleResultClick = (result) => {
    // Find the node in the store and fly to it
    const nodes = useNebulaStore.getState().nodes
    const node = nodes.find(n => n.id === result.id)
    if (node) {
      flyToNode(node)
      useNebulaStore.getState().selectNode(node)
    }
  }

  return (
    <div className="fixed top-4 left-1/2 -translate-x-1/2 z-50" style={{ width: '420px' }}>
      {/* Search input */}
      <form onSubmit={handleSearch}>
        <div className="glass rounded-xl flex items-center px-4 py-2.5 gap-3 transition-all hover:border-nebula-accent/30">
          <FiSearch className="text-nebula-muted shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder='Search your universe... (Ctrl+K)'
            className="flex-1 bg-transparent text-sm text-nebula-text placeholder:text-nebula-muted/50 outline-none"
          />
          {query && (
            <button type="button" onClick={handleClear}>
              <FiX className="text-nebula-muted hover:text-white transition-colors" />
            </button>
          )}
          <kbd className="text-[9px] px-1.5 py-0.5 rounded bg-nebula-border text-nebula-muted font-mono">
            Enter
          </kbd>
        </div>
      </form>

      {/* Results dropdown */}
      {searchResults.length > 0 && (
        <div className="glass rounded-xl mt-2 overflow-hidden max-h-80 overflow-y-auto chat-scroll">
          <div className="px-3 py-1.5 border-b border-nebula-border">
            <span className="text-[10px] text-nebula-muted tracking-wider">
              {searchResults.length} RESULTS FOR "{searchQuery}"
            </span>
          </div>
          {searchResults.map((result, i) => (
            <button
              key={result.id}
              onClick={() => handleResultClick(result)}
              className="w-full px-3 py-2 flex items-center gap-3 hover:bg-white/5 transition-colors text-left border-b border-nebula-border/50 last:border-0"
            >
              <span className="text-base shrink-0">{getFileIcon(result.file_type)}</span>
              <div className="flex-1 min-w-0">
                <div className="text-sm text-white truncate">{result.filename}</div>
                <div className="text-[10px] text-nebula-muted truncate">{truncatePath(result.path)}</div>
                {result.preview && (
                  <div className="text-[10px] text-nebula-muted/70 truncate mt-0.5 font-mono">
                    {result.preview}
                  </div>
                )}
              </div>
              <div className="text-right shrink-0">
                <span
                  className="text-[10px] font-mono px-1.5 py-0.5 rounded"
                  style={{
                    background: getFileColorHex(result.file_type) + '20',
                    color: getFileColorHex(result.file_type),
                  }}
                >
                  {(result.similarity * 100).toFixed(0)}%
                </span>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

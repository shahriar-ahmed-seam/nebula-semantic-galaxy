/**
 * HUD - Heads Up Display overlay.
 * Displays FPS, file count, memory, and system status.
 * Futuristic sci-fi aesthetic.
 */
import React, { useState, useEffect } from 'react'
import useNebulaStore from '../store/useNebulaStore'

export default function HUD() {
  const {
    fps,
    totalFiles,
    nodes,
    connections,
    clusters,
    isLoading,
    isComputing,
    showHUD,
    watchDir,
    flyMode,
  } = useNebulaStore()

  const [memUsage, setMemUsage] = useState(0)

  useEffect(() => {
    const interval = setInterval(() => {
      if (performance.memory) {
        setMemUsage(Math.round(performance.memory.usedJSHeapSize / 1024 / 1024))
      }
    }, 2000)
    return () => clearInterval(interval)
  }, [])

  if (!showHUD) return null

  return (
    <div className="fixed top-4 left-4 z-50 pointer-events-none select-none">
      {/* Title */}
      <div className="mb-3">
        <h1 className="text-xl font-bold tracking-wider text-glow" style={{ color: '#818cf8' }}>
          NEBULA
        </h1>
        <p className="text-[10px] tracking-[0.3em] uppercase text-nebula-muted">
          3D Semantic File System
        </p>
      </div>

      {/* Stats Grid */}
      <div className="glass rounded-lg p-3 space-y-2" style={{ minWidth: '180px' }}>
        <HUDStat label="FPS" value={fps} color={fps >= 50 ? '#22c55e' : fps >= 30 ? '#f59e0b' : '#ef4444'} />
        <HUDStat label="FILES" value={totalFiles} color="#818cf8" />
        <HUDStat label="NODES" value={nodes.length} color="#06b6d4" />
        <HUDStat label="LINKS" value={connections.length} color="#a855f7" />
        <HUDStat label="CLUSTERS" value={clusters.length} color="#f59e0b" />
        {memUsage > 0 && (
          <HUDStat label="MEMORY" value={`${memUsage} MB`} color="#64748b" />
        )}

        {/* Status indicators */}
        <div className="pt-1 border-t border-nebula-border">
          <StatusLine label="Engine" status={isLoading ? 'loading' : 'online'} />
          <StatusLine label="Indexer" status={isComputing ? 'computing' : 'idle'} />
        </div>
      </div>

      {/* Watch directory */}
      <div className="mt-2 glass rounded-lg px-3 py-1.5">
        <span className="text-[9px] text-nebula-muted tracking-wider">WATCHING</span>
        <p className="text-[10px] text-nebula-text font-mono truncate" style={{ maxWidth: '180px' }}>
          {watchDir || '—'}
        </p>
      </div>

      {/* Fly Mode controls hint */}
      {flyMode && (
        <div className="mt-2 glass rounded-lg px-3 py-2" style={{ minWidth: '180px' }}>
          <div className="flex items-center gap-1.5 mb-1.5">
            <div className="w-1.5 h-1.5 rounded-full animate-pulse-slow" style={{ backgroundColor: '#22d3ee', boxShadow: '0 0 6px #22d3ee' }} />
            <span className="text-[10px] tracking-[0.2em] font-bold" style={{ color: '#22d3ee' }}>FLY MODE</span>
          </div>
          <div className="space-y-0.5 text-[9px] text-nebula-muted font-mono">
            <p><span className="text-nebula-text">W/↑ S/↓</span> Forward / Back</p>
            <p><span className="text-nebula-text">A/← D/→</span> Strafe L / R</p>
            <p><span className="text-nebula-text">Q/Space</span> Up  <span className="text-nebula-text">E/Shift</span> Down</p>
            <p><span className="text-nebula-text">Ctrl</span> Boost ×2.5</p>
          </div>
        </div>
      )}
    </div>
  )
}

function HUDStat({ label, value, color }) {
  return (
    <div className="flex items-center justify-between">
      <span className="text-[9px] tracking-[0.2em] text-nebula-muted">{label}</span>
      <span className="text-xs font-mono font-bold" style={{ color }}>
        {typeof value === 'number' ? value.toLocaleString() : value}
      </span>
    </div>
  )
}

function StatusLine({ label, status }) {
  const colors = {
    online: '#22c55e',
    loading: '#f59e0b',
    computing: '#818cf8',
    idle: '#64748b',
    error: '#ef4444',
  }
  const color = colors[status] || colors.idle

  return (
    <div className="flex items-center justify-between py-0.5">
      <span className="text-[9px] text-nebula-muted">{label}</span>
      <div className="flex items-center gap-1.5">
        <div
          className="w-1.5 h-1.5 rounded-full animate-pulse-slow"
          style={{ backgroundColor: color, boxShadow: `0 0 6px ${color}` }}
        />
        <span className="text-[9px] font-mono" style={{ color }}>
          {status.toUpperCase()}
        </span>
      </div>
    </div>
  )
}

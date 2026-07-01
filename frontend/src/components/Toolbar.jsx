/**
 * Toolbar - Bottom control bar.
 * Toggle connections, labels, HUD, rescan, etc.
 */
import React, { useState } from 'react'
import {
  FiEye, FiEyeOff, FiRefreshCw, FiSettings, FiTag, FiLink,
  FiMonitor, FiFolder, FiNavigation
} from 'react-icons/fi'
import useNebulaStore from '../store/useNebulaStore'
import { FILE_TYPE_COLORS } from '../utils/colors'

export default function Toolbar() {
  const {
    showHUD, toggleHUD,
    showConnections, toggleConnections,
    showLabels, toggleLabels,
    flyMode, toggleFlyMode,
    triggerScan, isComputing,
    totalFiles, watchDir,
  } = useNebulaStore()

  const [showSettings, setShowSettings] = useState(false)
  const [newDir, setNewDir] = useState('')

  const handleRescan = () => {
    triggerScan(null, true)
  }

  const handleChangeDir = async () => {
    if (!newDir.trim()) return
    try {
      const res = await fetch('/api/config/watch-dir', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ directory: newDir.trim() }),
      })
      if (res.ok) {
        setShowSettings(false)
        setNewDir('')
        useNebulaStore.getState().fetchCoordinates(true)
        useNebulaStore.getState().fetchStatus()
      }
    } catch (err) {
      console.error('Failed to update directory:', err)
    }
  }

  return (
    <>
      {/* Bottom bar */}
      <div className="fixed bottom-4 left-1/2 -translate-x-1/2 z-50 flex items-center gap-1">
        <div className="glass rounded-xl flex items-center gap-0.5 px-2 py-1.5">
          <ToolBtn
            icon={<FiMonitor size={14} />}
            label="HUD"
            active={showHUD}
            onClick={toggleHUD}
          />
          <ToolBtn
            icon={<FiLink size={14} />}
            label="Links"
            active={showConnections}
            onClick={toggleConnections}
          />
          <ToolBtn
            icon={<FiTag size={14} />}
            label="Labels"
            active={showLabels}
            onClick={toggleLabels}
          />
          <ToolBtn
            icon={<FiNavigation size={14} />}
            label="Fly Mode"
            active={flyMode}
            onClick={toggleFlyMode}
          />

          <div className="w-px h-6 bg-nebula-border mx-1" />

          <ToolBtn
            icon={<FiRefreshCw size={14} className={isComputing ? 'animate-spin' : ''} />}
            label="Rescan"
            onClick={handleRescan}
            disabled={isComputing}
          />
          <ToolBtn
            icon={<FiSettings size={14} />}
            label="Settings"
            onClick={() => setShowSettings(!showSettings)}
            active={showSettings}
          />
        </div>

        {/* Color legend */}
        <div className="glass rounded-xl px-3 py-1.5 flex items-center gap-2">
          {Object.entries(FILE_TYPE_COLORS).slice(0, 7).map(([type, color]) => (
            <div key={type} className="flex items-center gap-1" title={type}>
              <div
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: color.hex, boxShadow: `0 0 4px ${color.hex}` }}
              />
              <span className="text-[8px] text-nebula-muted">{type}</span>
            </div>
          ))}
        </div>
      </div>

      {/* Settings popup */}
      {showSettings && (
        <div className="fixed bottom-16 left-1/2 -translate-x-1/2 z-50 glass rounded-xl p-4" style={{ width: '350px' }}>
          <h3 className="text-sm font-medium text-white mb-3">Settings</h3>

          <div className="space-y-3">
            <div>
              <label className="text-[10px] text-nebula-muted tracking-wider block mb-1">WATCH DIRECTORY</label>
              <div className="flex gap-2">
                <input
                  type="text"
                  value={newDir}
                  onChange={(e) => setNewDir(e.target.value)}
                  placeholder={watchDir || "C:\\Users\\...\\Documents"}
                  className="flex-1 bg-nebula-surface text-xs text-white rounded-lg px-3 py-2 outline-none border border-nebula-border focus:border-nebula-accent/50"
                />
                <button
                  onClick={handleChangeDir}
                  className="px-3 py-2 text-xs bg-nebula-accent/20 text-nebula-accent rounded-lg hover:bg-nebula-accent/30 transition-colors"
                >
                  Apply
                </button>
              </div>
              <p className="text-[9px] text-nebula-muted mt-1">Current: {watchDir}</p>
            </div>

            <div className="text-[10px] text-nebula-muted">
              <p>Files indexed: <span className="text-white">{totalFiles}</span></p>
            </div>
          </div>
        </div>
      )}
    </>
  )
}

function ToolBtn({ icon, label, active, onClick, disabled }) {
  return (
    <button
      onClick={onClick}
      disabled={disabled}
      className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs transition-all ${
        active
          ? 'bg-nebula-accent/20 text-nebula-accent'
          : 'text-nebula-muted hover:text-white hover:bg-white/5'
      } ${disabled ? 'opacity-40 pointer-events-none' : ''}`}
      title={label}
    >
      {icon}
      <span className="text-[10px] hidden sm:inline">{label}</span>
    </button>
  )
}

/**
 * FileTooltip - LOD system: shows floating UI card when hovering near a file star.
 * As camera gets closer, dots expand into information cards.
 */
import React from 'react'
import { Html } from '@react-three/drei'
import useNebulaStore from '../store/useNebulaStore'
import { getFileColorHex, getFileIcon, formatBytes, truncatePath } from '../utils/colors'

export default function FileTooltip() {
  const hoveredNode = useNebulaStore(s => s.hoveredNode)
  const selectedNode = useNebulaStore(s => s.selectedNode)

  const node = selectedNode || hoveredNode
  if (!node) return null

  return (
    <group position={[node.x, node.y + 2, node.z]}>
      <Html
        center
        distanceFactor={25}
        style={{
          pointerEvents: selectedNode ? 'auto' : 'none',
          transform: 'translateY(-50%)',
        }}
      >
        <FileCard node={node} isSelected={!!selectedNode} />
      </Html>
    </group>
  )
}

function FileCard({ node, isSelected }) {
  const openFile = useNebulaStore(s => s.openFile)
  const colorHex = getFileColorHex(node.file_type)
  const icon = getFileIcon(node.file_type)

  return (
    <div
      className="glass rounded-lg overflow-hidden"
      style={{
        width: isSelected ? '280px' : '220px',
        borderColor: colorHex + '40',
        boxShadow: `0 0 20px ${colorHex}22`,
      }}
    >
      {/* Header */}
      <div
        className="px-3 py-2 flex items-center gap-2"
        style={{ borderBottom: `1px solid ${colorHex}20` }}
      >
        <span className="text-base">{icon}</span>
        <div className="flex-1 min-w-0">
          <div className="text-sm font-medium text-white truncate">
            {node.filename}
          </div>
          <div className="text-[10px] text-nebula-muted truncate">
            {truncatePath(node.path)}
          </div>
        </div>
        <span
          className="text-[9px] px-1.5 py-0.5 rounded-full font-mono"
          style={{
            background: colorHex + '20',
            color: colorHex,
          }}
        >
          {node.extension}
        </span>
      </div>

      {/* Preview */}
      {isSelected && node.preview && (
        <div className="px-3 py-2 text-[11px] text-nebula-muted leading-relaxed font-mono max-h-24 overflow-hidden">
          {node.preview}
        </div>
      )}

      {/* Footer */}
      {isSelected && (
        <div className="px-3 py-2 flex items-center justify-between"
             style={{ borderTop: `1px solid ${colorHex}15` }}>
          <span className="text-[10px] text-nebula-muted">
            {formatBytes(node.size_bytes)}
          </span>
          <button
            onClick={() => openFile(node.path)}
            className="text-[10px] px-2 py-0.5 rounded text-white transition-all hover:scale-105"
            style={{
              background: colorHex + '30',
              border: `1px solid ${colorHex}40`,
            }}
          >
            Open File
          </button>
        </div>
      )}
    </div>
  )
}

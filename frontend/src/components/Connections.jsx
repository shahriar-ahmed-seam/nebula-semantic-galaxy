/**
 * Connections - Renders faint lines between semantically similar files.
 * Uses LineSegments for performance on Intel GPUs.
 */
import React, { useMemo } from 'react'
import * as THREE from 'three'
import useNebulaStore from '../store/useNebulaStore'
import { getFileColor } from '../utils/colors'

export default function Connections() {
  const nodes = useNebulaStore(s => s.nodes)
  const connections = useNebulaStore(s => s.connections)
  const showConnections = useNebulaStore(s => s.showConnections)

  const lineGeometry = useMemo(() => {
    if (!connections || connections.length === 0 || !nodes || nodes.length === 0) return null

    // Limit connections for performance
    const maxLines = Math.min(connections.length, 3000)
    const positions = new Float32Array(maxLines * 6)  // 2 vertices * 3 coords
    const colors = new Float32Array(maxLines * 6)

    let idx = 0
    for (let i = 0; i < maxLines; i++) {
      const conn = connections[i]
      const a = nodes[conn.source]
      const b = nodes[conn.target]
      if (!a || !b) continue

      const colorA = getFileColor(a.file_type)
      const colorB = getFileColor(b.file_type)

      // Start vertex
      positions[idx * 6] = a.x
      positions[idx * 6 + 1] = a.y
      positions[idx * 6 + 2] = a.z
      // End vertex
      positions[idx * 6 + 3] = b.x
      positions[idx * 6 + 4] = b.y
      positions[idx * 6 + 5] = b.z

      // Colors (blended)
      const alpha = (conn.similarity - 0.8) * 5  // 0.8->0, 1.0->1
      colors[idx * 6] = colorA.r * alpha
      colors[idx * 6 + 1] = colorA.g * alpha
      colors[idx * 6 + 2] = colorA.b * alpha
      colors[idx * 6 + 3] = colorB.r * alpha
      colors[idx * 6 + 4] = colorB.g * alpha
      colors[idx * 6 + 5] = colorB.b * alpha

      idx++
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions.slice(0, idx * 6), 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors.slice(0, idx * 6), 3))

    return geo
  }, [nodes, connections])

  if (!showConnections || !lineGeometry) return null

  return (
    <lineSegments geometry={lineGeometry}>
      <lineBasicMaterial
        vertexColors
        transparent
        opacity={0.12}
        blending={THREE.AdditiveBlending}
        depthWrite={false}
      />
    </lineSegments>
  )
}

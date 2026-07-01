/**
 * ClusterLabels - Floating 3D text labels for file clusters.
 * Shows cluster name and count at the centroid of each cluster.
 */
import React from 'react'
import { Html } from '@react-three/drei'
import useNebulaStore from '../store/useNebulaStore'

export default function ClusterLabels() {
  const clusters = useNebulaStore(s => s.clusters)
  const showLabels = useNebulaStore(s => s.showLabels)

  if (!showLabels || !clusters || clusters.length === 0) return null

  return (
    <group>
      {clusters.map((cluster) => (
        <group key={cluster.id} position={[cluster.x, cluster.y + 3, cluster.z]}>
          <Html
            center
            distanceFactor={40}
            style={{
              pointerEvents: 'none',
              userSelect: 'none',
            }}
          >
            <div className="flex flex-col items-center gap-0.5 whitespace-nowrap">
              <span
                className="text-xs font-medium px-2 py-0.5 rounded-full"
                style={{
                  background: 'rgba(99, 102, 241, 0.15)',
                  border: '1px solid rgba(99, 102, 241, 0.25)',
                  color: '#a5b4fc',
                  fontSize: '10px',
                  letterSpacing: '0.05em',
                  textTransform: 'uppercase',
                }}
              >
                {cluster.name}
              </span>
              <span
                style={{
                  color: '#64748b',
                  fontSize: '9px',
                }}
              >
                {cluster.count} files
              </span>
            </div>
          </Html>
        </group>
      ))}
    </group>
  )
}

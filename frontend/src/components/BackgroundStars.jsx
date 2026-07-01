/**
 * BackgroundStars - Distant star field for the skybox.
 * Very cheap to render — just random points far away.
 */
import React, { useMemo } from 'react'
import * as THREE from 'three'

export default function BackgroundStars({ count = 3000, radius = 200 }) {
  const geometry = useMemo(() => {
    const positions = new Float32Array(count * 3)
    const colors = new Float32Array(count * 3)
    const sizes = new Float32Array(count)

    for (let i = 0; i < count; i++) {
      // Spherical distribution
      const theta = Math.random() * Math.PI * 2
      const phi = Math.acos(2 * Math.random() - 1)
      const r = radius + Math.random() * 100

      positions[i * 3] = r * Math.sin(phi) * Math.cos(theta)
      positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta)
      positions[i * 3 + 2] = r * Math.cos(phi)

      // Slight color variation (white to pale blue)
      const brightness = 0.3 + Math.random() * 0.7
      colors[i * 3] = brightness * (0.8 + Math.random() * 0.2)
      colors[i * 3 + 1] = brightness * (0.85 + Math.random() * 0.15)
      colors[i * 3 + 2] = brightness

      sizes[i] = 0.5 + Math.random() * 1.5
    }

    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
    geo.setAttribute('size', new THREE.Float32BufferAttribute(sizes, 1))

    return geo
  }, [count, radius])

  return (
    <points geometry={geometry}>
      <pointsMaterial
        vertexColors
        size={0.8}
        sizeAttenuation={false}
        transparent
        opacity={0.6}
        depthWrite={false}
        blending={THREE.AdditiveBlending}
      />
    </points>
  )
}

/**
 * LaserBeams - Visual laser beam effect connecting chat results to the source files.
 * Draws animated lines from the center of the screen to file positions.
 */
import React, { useRef, useMemo } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import useNebulaStore from '../store/useNebulaStore'

export default function LaserBeams() {
  const laserTargets = useNebulaStore(s => s.laserTargets)
  const groupRef = useRef()

  const beamData = useMemo(() => {
    if (!laserTargets || laserTargets.length === 0) return null

    return laserTargets.map((target, i) => {
      const points = [
        new THREE.Vector3(0, 0, 0),
        new THREE.Vector3(target.x, target.y, target.z),
      ]
      const geometry = new THREE.BufferGeometry().setFromPoints(points)

      // Color based on index
      const hue = (i / laserTargets.length) * 0.3 + 0.6  // Purple-blue range
      const color = new THREE.Color().setHSL(hue, 0.8, 0.6)

      return { geometry, color, target }
    })
  }, [laserTargets])

  useFrame((state) => {
    if (!groupRef.current) return

    // Fade out over time
    const children = groupRef.current.children
    for (let i = 0; i < children.length; i++) {
      const mat = children[i].material
      if (mat) {
        mat.opacity = Math.max(0, mat.opacity - 0.003)
        if (mat.opacity <= 0) {
          // Clear laser targets when fully faded
        }
      }
    }
  })

  if (!beamData) return null

  return (
    <group ref={groupRef}>
      {beamData.map((beam, i) => (
        <line key={i} geometry={beam.geometry}>
          <lineBasicMaterial
            color={beam.color}
            transparent
            opacity={0.6}
            blending={THREE.AdditiveBlending}
            depthWrite={false}
          />
        </line>
      ))}
    </group>
  )
}

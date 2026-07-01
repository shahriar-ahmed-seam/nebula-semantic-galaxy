/**
 * NodeInteraction - Handles mouse picking (hover/click) on file particles.
 * Uses Octree-like spatial indexing for performance (no looping 10k nodes per frame).
 */
import React, { useRef, useCallback, useMemo } from 'react'
import { useThree, useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import useNebulaStore from '../store/useNebulaStore'

// Simple spatial grid for fast lookups
function buildSpatialGrid(nodes, cellSize = 5) {
  const grid = new Map()

  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[i]
    const cx = Math.floor(node.x / cellSize)
    const cy = Math.floor(node.y / cellSize)
    const cz = Math.floor(node.z / cellSize)
    const key = `${cx},${cy},${cz}`

    if (!grid.has(key)) grid.set(key, [])
    grid.get(key).push(i)
  }

  return grid
}

function findNearestNode(nodes, grid, point, maxDist = 3, cellSize = 5) {
  const cx = Math.floor(point.x / cellSize)
  const cy = Math.floor(point.y / cellSize)
  const cz = Math.floor(point.z / cellSize)

  let bestDist = maxDist
  let bestNode = null

  // Check surrounding cells
  for (let dx = -1; dx <= 1; dx++) {
    for (let dy = -1; dy <= 1; dy++) {
      for (let dz = -1; dz <= 1; dz++) {
        const key = `${cx + dx},${cy + dy},${cz + dz}`
        const indices = grid.get(key)
        if (!indices) continue

        for (const idx of indices) {
          const node = nodes[idx]
          const dist = Math.sqrt(
            (node.x - point.x) ** 2 +
            (node.y - point.y) ** 2 +
            (node.z - point.z) ** 2
          )
          if (dist < bestDist) {
            bestDist = dist
            bestNode = node
          }
        }
      }
    }
  }

  return bestNode
}

export default function NodeInteraction() {
  const { camera, gl, raycaster, scene } = useThree()
  const nodes = useNebulaStore(s => s.nodes)
  const selectNode = useNebulaStore(s => s.selectNode)
  const setHoveredNode = useNebulaStore(s => s.setHoveredNode)
  const clearHoveredNode = useNebulaStore(s => s.clearHoveredNode)
  const flyToNode = useNebulaStore(s => s.flyToNode)

  const mouseRef = useRef(new THREE.Vector2())
  const lastHoverCheck = useRef(0)

  // Build spatial index
  const spatialGrid = useMemo(() => {
    if (!nodes || nodes.length === 0) return new Map()
    return buildSpatialGrid(nodes)
  }, [nodes])

  // Raycast to find 3D point under mouse
  const getWorldPoint = useCallback((event) => {
    const rect = gl.domElement.getBoundingClientRect()
    mouseRef.current.x = ((event.clientX - rect.left) / rect.width) * 2 - 1
    mouseRef.current.y = -((event.clientY - rect.top) / rect.height) * 2 + 1

    raycaster.setFromCamera(mouseRef.current, camera)

    // Project ray forward to find approximate 3D position
    const origin = raycaster.ray.origin.clone()
    const direction = raycaster.ray.direction.clone()

    // Check at multiple distances
    let closest = null
    let closestDist = Infinity

    for (let d = 5; d < 200; d += 2) {
      const point = origin.clone().add(direction.clone().multiplyScalar(d))
      const node = findNearestNode(nodes, spatialGrid, point, 3)
      if (node) {
        const nodeDist = Math.sqrt(
          (node.x - point.x) ** 2 +
          (node.y - point.y) ** 2 +
          (node.z - point.z) ** 2
        )
        if (nodeDist < closestDist) {
          closestDist = nodeDist
          closest = node
        }
      }
    }

    return closest
  }, [nodes, spatialGrid, camera, gl, raycaster])

  // Mouse move → hover detection (throttled)
  const handlePointerMove = useCallback((event) => {
    const now = performance.now()
    if (now - lastHoverCheck.current < 50) return  // 20fps hover check
    lastHoverCheck.current = now

    const node = getWorldPoint(event)
    if (node) {
      setHoveredNode(node)
      gl.domElement.style.cursor = 'pointer'
    } else {
      clearHoveredNode()
      gl.domElement.style.cursor = 'default'
    }
  }, [getWorldPoint, setHoveredNode, clearHoveredNode, gl])

  // Click → select
  const handleClick = useCallback((event) => {
    const node = getWorldPoint(event)
    if (node) {
      selectNode(node)
    } else {
      selectNode(null)
    }
  }, [getWorldPoint, selectNode])

  // Double-click → fly to and open
  const handleDoubleClick = useCallback((event) => {
    const node = getWorldPoint(event)
    if (node) {
      flyToNode(node)
      selectNode(node)
    }
  }, [getWorldPoint, flyToNode, selectNode])

  // Attach event listeners
  React.useEffect(() => {
    const canvas = gl.domElement

    canvas.addEventListener('pointermove', handlePointerMove)
    canvas.addEventListener('click', handleClick)
    canvas.addEventListener('dblclick', handleDoubleClick)

    return () => {
      canvas.removeEventListener('pointermove', handlePointerMove)
      canvas.removeEventListener('click', handleClick)
      canvas.removeEventListener('dblclick', handleDoubleClick)
    }
  }, [gl, handlePointerMove, handleClick, handleDoubleClick])

  return null
}

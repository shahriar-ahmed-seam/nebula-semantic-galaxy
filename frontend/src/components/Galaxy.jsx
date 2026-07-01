/**
 * Galaxy - The core 3D visualization component.
 * Renders thousands of file particles using InstancedMesh for Intel GPU performance.
 * Each particle represents a file, positioned by semantic similarity.
 */
import React, { useRef, useMemo, useEffect } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import useNebulaStore from '../store/useNebulaStore'
import { getFileColor } from '../utils/colors'

// Instanced particle attributes for the GPU
function createParticleGeometry(nodes) {
  const count = nodes.length
  const positions = new Float32Array(count * 3)
  const colors = new Float32Array(count * 3)
  const sizes = new Float32Array(count)
  const selected = new Float32Array(count)

  for (let i = 0; i < count; i++) {
    const node = nodes[i]
    positions[i * 3] = node.x
    positions[i * 3 + 1] = node.y
    positions[i * 3 + 2] = node.z

    const color = getFileColor(node.file_type)
    colors[i * 3] = color.r
    colors[i * 3 + 1] = color.g
    colors[i * 3 + 2] = color.b

    sizes[i] = 0.3 + Math.random() * 0.2  // Slight size variation
    selected[i] = 0.0
  }

  return { positions, colors, sizes, selected }
}

export default function Galaxy() {
  const pointsRef = useRef()
  const materialRef = useRef()
  const { nodes, selectedNode, hoveredNode, searchResults } = useNebulaStore()
  const { camera } = useThree()
  const setFps = useNebulaStore(s => s.setFps)

  // FPS tracking
  const frameCount = useRef(0)
  const lastFpsTime = useRef(performance.now())

  // Memoize geometry data
  const { positions, colors, sizes, selected } = useMemo(() => {
    if (!nodes || nodes.length === 0) {
      return {
        positions: new Float32Array(0),
        colors: new Float32Array(0),
        sizes: new Float32Array(0),
        selected: new Float32Array(0),
      }
    }
    return createParticleGeometry(nodes)
  }, [nodes])

  // Create geometry
  const geometry = useMemo(() => {
    const geo = new THREE.BufferGeometry()

    if (positions.length === 0) return geo

    // Single vertex at origin — we offset via attributes
    geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3))

    // Instance attributes
    geo.setAttribute('instancePosition', new THREE.Float32BufferAttribute(positions, 3))
    geo.setAttribute('instanceColor', new THREE.Float32BufferAttribute(colors, 3))
    geo.setAttribute('instanceSize', new THREE.Float32BufferAttribute(sizes, 1))
    geo.setAttribute('instanceSelected', new THREE.Float32BufferAttribute(selected, 1))

    return geo
  }, [positions, colors, sizes, selected])

  // Shader material
  const material = useMemo(() => {
    return new THREE.ShaderMaterial({
      vertexShader: `
        attribute vec3 instanceColor;
        attribute float instanceSize;
        attribute float instanceSelected;

        varying vec3 vColor;
        varying float vAlpha;
        varying float vSelected;

        uniform float uTime;

        void main() {
          vColor = instanceColor;
          vSelected = instanceSelected;

          vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
          float dist = -mvPosition.z;

          // Alpha based on distance
          vAlpha = smoothstep(300.0, 10.0, dist) * 0.9 + 0.1;

          // Subtle floating
          // (position is already the world pos for Points)

          gl_Position = projectionMatrix * mvPosition;

          // Size attenuation
          float s = instanceSize * (250.0 / max(dist, 1.0));
          gl_PointSize = clamp(s, 1.5, 25.0);

          // Selected nodes are bigger
          if (instanceSelected > 0.5) {
            gl_PointSize *= 2.0;
            vAlpha = 1.0;
          }
        }
      `,
      fragmentShader: `
        varying vec3 vColor;
        varying float vAlpha;
        varying float vSelected;
        uniform float uTime;

        void main() {
          vec2 center = gl_PointCoord - vec2(0.5);
          float dist = length(center);
          if (dist > 0.5) discard;

          // Core
          float core = 1.0 - smoothstep(0.0, 0.12, dist);
          // Glow
          float glow = 1.0 - smoothstep(0.0, 0.5, dist);
          glow = pow(glow, 2.5);

          float brightness = core * 0.9 + glow * 0.5;

          // Pulse for selected
          if (vSelected > 0.5) {
            float pulse = sin(uTime * 5.0) * 0.25 + 0.75;
            brightness *= pulse + 0.3;
          }

          vec3 col = vColor * brightness;
          col += vec3(1.0) * core * 0.4; // White hot center

          gl_FragColor = vec4(col, vAlpha * brightness);
        }
      `,
      uniforms: {
        uTime: { value: 0 },
      },
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  }, [])

  // Update selected state
  useEffect(() => {
    if (!geometry || !geometry.attributes.instanceSelected) return

    const sel = geometry.attributes.instanceSelected
    const searchIds = new Set(searchResults.map(r => r.id))

    for (let i = 0; i < nodes.length; i++) {
      const isSelected = selectedNode && nodes[i].id === selectedNode.id
      const isSearchResult = searchIds.has(nodes[i].id)
      const isHovered = hoveredNode && nodes[i].id === hoveredNode.id
      sel.array[i] = (isSelected || isSearchResult || isHovered) ? 1.0 : 0.0
    }
    sel.needsUpdate = true
  }, [selectedNode, hoveredNode, searchResults, nodes, geometry])

  // Animation frame
  useFrame((state) => {
    if (material) {
      material.uniforms.uTime.value = state.clock.elapsedTime
    }

    // FPS counter
    frameCount.current++
    const now = performance.now()
    if (now - lastFpsTime.current >= 1000) {
      setFps(frameCount.current)
      frameCount.current = 0
      lastFpsTime.current = now
    }
  })

  if (!nodes || nodes.length === 0) return null

  return (
    <points ref={pointsRef} geometry={geometry} material={material} />
  )
}

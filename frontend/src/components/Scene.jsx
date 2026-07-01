/**
 * Scene - The main Three.js scene composition.
 * Assembles all 3D components together.
 */
import React, { Suspense } from 'react'
import { Canvas } from '@react-three/fiber'
import { AdaptiveDpr, AdaptiveEvents, Preload } from '@react-three/drei'
import * as THREE from 'three'
import Galaxy from './Galaxy'
import Connections from './Connections'
import ClusterLabels from './ClusterLabels'
import FileTooltip from './FileTooltip'
import LaserBeams from './LaserBeams'
import BackgroundStars from './BackgroundStars'
import CameraController from './CameraController'
import NodeInteraction from './NodeInteraction'

export default function Scene() {
  return (
    <Canvas
      camera={{
        position: [60, 40, 60],
        fov: 60,
        near: 0.1,
        far: 1000,
      }}
      gl={{
        antialias: false,           // Saves GPU on Intel
        powerPreference: 'default', // Don't request high perf
        alpha: false,
        stencil: false,
        depth: true,
      }}
      dpr={[0.75, 1.5]}  // Lower DPR on weak GPUs
      style={{ background: '#0a0a0f' }}
      onCreated={({ gl }) => {
        gl.toneMapping = THREE.NoToneMapping
        gl.setClearColor('#0a0a0f', 1)
      }}
    >
      <Suspense fallback={null}>
        {/* Ambient light for subtle visibility */}
        <ambientLight intensity={0.1} />

        {/* Background stars */}
        <BackgroundStars count={2500} radius={200} />

        {/* File particles */}
        <Galaxy />

        {/* Connection lines */}
        <Connections />

        {/* Cluster labels */}
        <ClusterLabels />

        {/* File info tooltip / LOD card */}
        <FileTooltip />

        {/* Laser beams from chat */}
        <LaserBeams />

        {/* Camera controls */}
        <CameraController />

        {/* Mouse interaction */}
        <NodeInteraction />

        {/* Performance optimizations */}
        <AdaptiveDpr pixelated />
        <AdaptiveEvents />
        <Preload all />
      </Suspense>
    </Canvas>
  )
}

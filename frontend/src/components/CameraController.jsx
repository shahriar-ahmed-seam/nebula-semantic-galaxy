/**
 * CameraController - Handles flying camera with smooth transitions.
 * Supports fly-to-target for search results, mouse orbit controls,
 * and keyboard WASD/Arrow fly mode for FPS-like navigation.
 */
import React, { useRef, useEffect, useCallback } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'
import useNebulaStore from '../store/useNebulaStore'

// Reusable vectors (avoid per-frame allocation)
const _forward = new THREE.Vector3()
const _right = new THREE.Vector3()
const _up = new THREE.Vector3(0, 1, 0)
const _move = new THREE.Vector3()

export default function CameraController() {
  const controlsRef = useRef()
  const { camera, gl } = useThree()
  const cameraTarget = useNebulaStore(s => s.cameraTarget)
  const clearCameraTarget = useNebulaStore(s => s.clearCameraTarget)
  const flyMode = useNebulaStore(s => s.flyMode)
  const flySpeed = useNebulaStore(s => s.flySpeed)

  // Smooth camera flight (search fly-to)
  const flyProgress = useRef(0)
  const flyStart = useRef(new THREE.Vector3())
  const flyEnd = useRef(new THREE.Vector3())
  const flyTargetPoint = useRef(new THREE.Vector3())
  const isFlying = useRef(false)

  // Keyboard state
  const keys = useRef({
    forward: false, backward: false,
    left: false, right: false,
    up: false, down: false,
    boost: false,
  })

  // Key handlers
  const onKeyDown = useCallback((e) => {
    // Don't capture when typing in inputs
    if (e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return

    const k = keys.current
    switch (e.code) {
      case 'KeyW': case 'ArrowUp':    k.forward = true; break
      case 'KeyS': case 'ArrowDown':  k.backward = true; break
      case 'KeyA': case 'ArrowLeft':  k.left = true; break
      case 'KeyD': case 'ArrowRight': k.right = true; break
      case 'KeyQ': case 'Space':      k.up = true; break
      case 'KeyE': case 'ShiftLeft': case 'ShiftRight': k.down = true; break
      case 'ControlLeft': case 'ControlRight': k.boost = true; break
      default: return
    }
    if (useNebulaStore.getState().flyMode) e.preventDefault()
  }, [])

  const onKeyUp = useCallback((e) => {
    const k = keys.current
    switch (e.code) {
      case 'KeyW': case 'ArrowUp':    k.forward = false; break
      case 'KeyS': case 'ArrowDown':  k.backward = false; break
      case 'KeyA': case 'ArrowLeft':  k.left = false; break
      case 'KeyD': case 'ArrowRight': k.right = false; break
      case 'KeyQ': case 'Space':      k.up = false; break
      case 'KeyE': case 'ShiftLeft': case 'ShiftRight': k.down = false; break
      case 'ControlLeft': case 'ControlRight': k.boost = false; break
    }
  }, [])

  useEffect(() => {
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
    }
  }, [onKeyDown, onKeyUp])

  // Search fly-to
  useEffect(() => {
    if (cameraTarget) {
      flyStart.current.copy(camera.position)
      flyEnd.current.set(
        cameraTarget.x + 8,
        cameraTarget.y + 5,
        cameraTarget.z + 8
      )
      flyTargetPoint.current.set(cameraTarget.x, cameraTarget.y, cameraTarget.z)
      flyProgress.current = 0
      isFlying.current = true
    }
  }, [cameraTarget, camera])

  useFrame((_, delta) => {
    // ── Search fly-to animation ──
    if (isFlying.current) {
      flyProgress.current += delta * 0.8

      const t = flyProgress.current
      const ease = t < 0.5
        ? 4 * t * t * t
        : 1 - Math.pow(-2 * t + 2, 3) / 2
      const clampedEase = Math.min(ease, 1)

      camera.position.lerpVectors(flyStart.current, flyEnd.current, clampedEase)

      if (controlsRef.current) {
        controlsRef.current.target.lerp(flyTargetPoint.current, clampedEase * 0.5 + 0.01)
      }

      if (flyProgress.current >= 1.2) {
        isFlying.current = false
        clearCameraTarget()
      }
    }

    // ── Keyboard fly mode ──
    if (flyMode && !isFlying.current) {
      const k = keys.current
      const speed = (k.boost ? flySpeed * 2.5 : flySpeed) * delta

      // Build movement vector in camera space
      _move.set(0, 0, 0)

      // Forward/backward: camera look direction projected on XZ or full 3D
      camera.getWorldDirection(_forward)
      _right.crossVectors(_forward, _up).normalize()

      if (k.forward)  _move.add(_forward)
      if (k.backward) _move.sub(_forward)
      if (k.right)    _move.add(_right)
      if (k.left)     _move.sub(_right)
      if (k.up)       _move.y += 1
      if (k.down)     _move.y -= 1

      if (_move.lengthSq() > 0) {
        _move.normalize().multiplyScalar(speed)
        camera.position.add(_move)

        // Move orbit target along with camera so orbit still works
        if (controlsRef.current) {
          controlsRef.current.target.add(_move)
        }
      }
    }
  })

  return (
    <OrbitControls
      ref={controlsRef}
      enableDamping
      dampingFactor={0.05}
      rotateSpeed={0.5}
      zoomSpeed={0.8}
      panSpeed={0.5}
      minDistance={3}
      maxDistance={250}
      enablePan
    />
  )
}

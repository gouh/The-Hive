import { useEffect, useRef, useState } from 'react'
import { useFrame } from '@react-three/fiber'
import { useGLTF, useAnimations } from '@react-three/drei'
import * as THREE from 'three'
import * as SkeletonUtils from 'three/examples/jsm/utils/SkeletonUtils.js'

interface CharacterGLBProps {
  characterId: string
  isBoss?: boolean
  areaColor?: string
  scale?: number
  isMoving?: boolean
  status?: 'idle' | 'working' | 'error'
}

export function CharacterGLB({
  characterId,
  isBoss = false,
  areaColor,
  scale = 1.0,
  isMoving = false,
  status = 'idle'
}: CharacterGLBProps) {
  const groupRef = useRef<THREE.Group>(null)
  const [clonedScene, setClonedScene] = useState<THREE.Group | null>(null)
  const [loaded, setLoaded] = useState(false)
  const bounceRef = useRef(0)
  
  const { scene, animations } = useGLTF(`/characters/${characterId}.glb`)
  
  // Clone scene once on mount
  useEffect(() => {
    const cloned = SkeletonUtils.clone(scene) as THREE.Group
    setClonedScene(cloned)
    setLoaded(true)
  }, [scene])
  
  const { actions } = useAnimations(animations, clonedScene)

  // Animate based on status
  useFrame((_, delta) => {
    if (!groupRef.current) return
    if (status === 'working' && !isMoving) {
      // Bounce when working (fallback if GLB animation doesn't play)
      bounceRef.current += delta * 4
      groupRef.current.position.y = Math.abs(Math.sin(bounceRef.current)) * 0.2
    } else {
      groupRef.current.position.y = 0
      bounceRef.current = 0
    }
  })

  useEffect(() => {
    if (!actions || Object.keys(actions).length === 0) return

    // Stop all actions with fade
    Object.values(actions).forEach(action => action?.fadeOut(0.3))

    // Find animations by name (case-insensitive)
    const findAction = (...names: string[]) => {
      for (const name of names) {
        const key = Object.keys(actions).find(k => k.toLowerCase() === name.toLowerCase())
        if (key && actions[key]) return actions[key]
      }
      return null
    }

    const walkAction = findAction('walk')
    const idleAction = findAction('idle', 'static')
    const workAction = findAction('interact-right', 'emote-yes', 'jump')

    let targetAction: THREE.AnimationAction | null = null

    if (isMoving) {
      targetAction = walkAction || idleAction
    } else if (status === 'working') {
      targetAction = workAction || idleAction
    } else {
      targetAction = idleAction
    }

    if (targetAction) {
      targetAction.reset()
      targetAction.setLoop(THREE.LoopRepeat, Infinity)
      targetAction.setEffectiveTimeScale(isMoving ? 1 : status === 'working' ? 1.5 : 1)
      targetAction.setEffectiveWeight(1)
      targetAction.fadeIn(0.3)
      targetAction.play()
    }
  }, [actions, isMoving, status])

  useEffect(() => {
    if (clonedScene) {
      clonedScene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          // Clone material to avoid affecting other instances
          child.material = child.material.clone()
          child.castShadow = true
          child.receiveShadow = true
          
          if (status === 'working') {
            child.material.emissive = new THREE.Color('#00ff00')
            child.material.emissiveIntensity = 0.3
          } else if (status === 'error') {
            child.material.emissive = new THREE.Color('#ff0000')
            child.material.emissiveIntensity = 0.3
          } else {
            child.material.emissive = new THREE.Color('#000000')
            child.material.emissiveIntensity = 0
          }
        }
      })
    }
  }, [clonedScene, status])

  const finalScale = isBoss ? scale * 1.4 : scale

  return (
    <group
      ref={groupRef}
      scale={[finalScale, finalScale, finalScale]}
    >
      {loaded && clonedScene && <primitive object={clonedScene} />}
    </group>
  )
}

useGLTF.preload('/characters/character_01.glb')

useGLTF.preload('/characters/character_01.glb')

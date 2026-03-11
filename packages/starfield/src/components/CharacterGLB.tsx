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
  const prevMovingRef = useRef(false)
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
  useFrame((state, delta) => {
    if (!groupRef.current) return

    if (status === 'working') {
      // Bounce animation when working
      bounceRef.current += delta * 3
      groupRef.current.position.y = Math.abs(Math.sin(bounceRef.current)) * 0.3
    } else {
      // Reset position
      groupRef.current.position.y = 0
      bounceRef.current = 0
    }
  })

  useEffect(() => {
    if (actions && Object.keys(actions).length > 0) {
      // Stop all actions first
      Object.values(actions).forEach(action => {
        if (action) {
          action.stop()
          action.fadeOut(0.2)
        }
      })

      // Find appropriate animation
      const walkAction = actions['walk'] || actions['Walk'] || actions['walking']
      const idleAction = actions['idle'] || actions['Idle'] || actions['standing']
      const jumpAction = actions['jump'] || actions['Jump']
      
      if (status === 'working' && jumpAction) {
        // Play jump animation when working
        jumpAction.reset()
        jumpAction.setLoop(THREE.LoopRepeat, Infinity)
        jumpAction.setEffectiveTimeScale(1.5)
        jumpAction.setEffectiveWeight(1)
        jumpAction.fadeIn(0.2)
        jumpAction.play()
      } else if (isMoving && walkAction) {
        walkAction.reset()
        walkAction.setEffectiveTimeScale(1)
        walkAction.setEffectiveWeight(1)
        walkAction.fadeIn(0.2)
        walkAction.play()
        prevMovingRef.current = true
      } else if (idleAction) {
        idleAction.reset()
        idleAction.setEffectiveTimeScale(1)
        idleAction.setEffectiveWeight(1)
        idleAction.fadeIn(0.2)
        idleAction.play()
        prevMovingRef.current = false
      }
    }
  }, [actions, isMoving, status])

  useEffect(() => {
    if (clonedScene) {
      clonedScene.traverse((child) => {
        if (child instanceof THREE.Mesh) {
          child.castShadow = true
          child.receiveShadow = true
          
          if (isBoss) {
            child.material.emissive = new THREE.Color('#ffd700')
            child.material.emissiveIntensity = 0.5
          } else if (status === 'working') {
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
  }, [clonedScene, isBoss, status])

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

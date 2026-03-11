import { useRef, useState, useCallback } from 'react'
import { useFrame, ThreeEvent } from '@react-three/fiber'
import * as THREE from 'three'
import { useAgentStore } from '@/stores/agentStore'
import { CharacterGLB } from '@/components/CharacterGLB'

interface MovingAgentProps {
  agent: ReturnType<typeof useAgentStore.getState>['agents'][0]
  isSelected: boolean
  onSelect: (agentId: string) => void
  onDoubleClick: (agentId: string) => void
  targetPosition: { x: number; z: number } | null
  onReached: () => void
}

function MovingAgent({ agent, isSelected, onSelect, onDoubleClick, targetPosition, onReached }: MovingAgentProps) {
  const groupRef = useRef<THREE.Group>(null)
  const characterGroupRef = useRef<THREE.Group>(null)
  const [hovered, setHovered] = useState(false)
  const isBoss = agent.personality === 'boss'
  const isMoving = targetPosition !== null
  const clickTimeoutRef = useRef<number | null>(null)

  // Movement logic
  useFrame((_, delta) => {
    if (!groupRef.current || !characterGroupRef.current) return

    // If moving towards target
    if (targetPosition) {
      const dx = targetPosition.x - groupRef.current.position.x
      const dz = targetPosition.z - groupRef.current.position.z
      const distance = Math.sqrt(dx * dx + dz * dz)

      if (distance < 0.15) {
        // Reached - rotate to face forward then call onReached
        const forwardAngle = 0
        const currentAngle = characterGroupRef.current.rotation.y
        let angleDiff = forwardAngle - currentAngle
        
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
        
        if (Math.abs(angleDiff) < 0.05) {
          characterGroupRef.current.rotation.y = forwardAngle
          onReached()
        } else {
          characterGroupRef.current.rotation.y += angleDiff * 6 * delta
        }
      } else {
        // Move towards target
        const speed = 2.5
        const moveX = (dx / distance) * speed * delta
        const moveZ = (dz / distance) * speed * delta
        
        groupRef.current.position.x += moveX
        groupRef.current.position.z += moveZ

        // Rotate to face movement direction
        const targetAngle = Math.atan2(dx, dz)
        let currentAngle = characterGroupRef.current.rotation.y
        let angleDiff = targetAngle - currentAngle
        
        while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
        while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
        
        characterGroupRef.current.rotation.y += angleDiff * 8 * delta
      }
    } else {
      // Not moving - face forward
      const forwardAngle = 0
      const currentAngle = characterGroupRef.current.rotation.y
      let angleDiff = forwardAngle - currentAngle
      
      while (angleDiff > Math.PI) angleDiff -= Math.PI * 2
      while (angleDiff < -Math.PI) angleDiff += Math.PI * 2
      
      if (Math.abs(angleDiff) > 0.05) {
        characterGroupRef.current.rotation.y += angleDiff * 5 * delta
      } else {
        characterGroupRef.current.rotation.y = forwardAngle
      }
    }
  })

  const handleClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    e.stopPropagation()
    if (e.nativeEvent) {
      e.nativeEvent.stopPropagation()
      e.nativeEvent.stopImmediatePropagation()
    }

    if (clickTimeoutRef.current) {
      // Double click detected!
      window.clearTimeout(clickTimeoutRef.current)
      clickTimeoutRef.current = null
      console.log('DOUBLE CLICK DETECTED - opening terminal')
      onDoubleClick(agent.id)
    } else {
      // First click - select only
      console.log('SINGLE CLICK - selecting')
      onSelect(agent.id)
      // Wait 300ms to see if there's a second click
      clickTimeoutRef.current = window.setTimeout(() => {
        clickTimeoutRef.current = null
      }, 300)
    }
  }, [agent.id, onSelect, onDoubleClick])

  const scale = isBoss ? 2.0 : 1.5

  return (
    <group
      ref={groupRef}
      position={[agent.position.x, 0, agent.position.z]}
      onPointerOver={(e) => { e.stopPropagation(); setHovered(true); }}
      onPointerOut={(e) => { e.stopPropagation(); setHovered(false); }}
      onClick={handleClick}
    >
      {/* Selection ring */}
      {(hovered || isSelected) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.05, 0]}>
          <ringGeometry args={[1, 1.3, 32]} />
          <meshBasicMaterial color={isSelected ? "#00ff00" : "#66ff66"} transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      )}
      
      {/* Character */}
      <group ref={characterGroupRef} position={[0, 0, 0]}>
        <CharacterGLB
          characterId={agent.character?.replace('.glb', '') || 'character_11'}
          isBoss={isBoss}
          scale={scale}
          isMoving={isMoving}
          status={agent.status}
        />
      </group>
      
      {/* Name label */}
      {(hovered || isSelected) && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 2.5, 0]}>
          <planeGeometry args={[2, 0.5]} />
          <meshBasicMaterial color="#000" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      )}
      
      {/* Invisible click target */}
      <mesh position={[0, 1, 0]} visible={false}>
        <cylinderGeometry args={[1.2, 1.2, 2, 16]} />
      </mesh>
    </group>
  )
}

export function Characters() {
  const agents = useAgentStore((state) => state.agents)
  const updateAgent = useAgentStore((state) => state.updateAgent)
  const setSelectedAgent = useAgentStore((state) => state.setSelectedAgent)
  const selectedAgentId = useAgentStore((state) => state.selectedAgentId)
  
  const [moveTarget, setMoveTarget] = useState<{x: number, z: number} | null>(null)
  const [localSelectedId, setLocalSelectedId] = useState<string | null>(null)
  const effectiveSelectedId = selectedAgentId || localSelectedId

  const handleGroundClick = useCallback((e: ThreeEvent<MouseEvent>) => {
    console.log('GROUND CLICK - effectiveSelectedId:', effectiveSelectedId)
    if (effectiveSelectedId) {
      e.stopPropagation()
      e.nativeEvent.stopPropagation()
      const x = Math.round(e.point.x * 2) / 2
      const z = Math.round(e.point.z * 2) / 2
      console.log('Setting moveTarget to:', { x, z })
      setMoveTarget({ x, z })
    }
  }, [effectiveSelectedId])

  const handleSelect = useCallback((agentId: string) => {
    console.log('SELECT AGENT:', agentId)
    setSelectedAgent(agentId)
    setLocalSelectedId(agentId)
    setMoveTarget(null)
  }, [setSelectedAgent])

  const handleDoubleClickAgent = useCallback((agentId: string) => {
    console.log('DOUBLE CLICK AGENT:', agentId)
    // Open terminal modal
    const event = new CustomEvent('open-agent-terminal', { detail: { agentId } })
    window.dispatchEvent(event)
  }, [])

  const handleReached = useCallback(() => {
    console.log('TARGET REACHED - updating position')
    if (effectiveSelectedId && moveTarget) {
      updateAgent(effectiveSelectedId, { position: moveTarget })
      setMoveTarget(null)
      setSelectedAgent(null)
      setLocalSelectedId(null)
    }
  }, [effectiveSelectedId, moveTarget, updateAgent, setSelectedAgent])

  return (
    <group>
      {/* Ground click plane - deselect on empty click */}
      <mesh
        rotation={[-Math.PI / 2, 0, 0]}
        position={[0, 0, 0]}
        onClick={(e) => {
          e.stopPropagation()
          console.log('GROUND CLICK - deselecting')
          setSelectedAgent(null)
          setLocalSelectedId(null)
          setMoveTarget(null)
        }}
        onContextMenu={(e) => {
          e.nativeEvent.preventDefault()
          if (effectiveSelectedId) {
            handleGroundClick(e as any)
          }
        }}
      >
        <planeGeometry args={[100, 100]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      {/* Agents */}
      {agents.map((agent) => (
        <MovingAgent
          key={agent.id}
          agent={agent}
          isSelected={agent.id === effectiveSelectedId}
          onSelect={handleSelect}
          onDoubleClick={handleDoubleClickAgent}
          targetPosition={agent.id === effectiveSelectedId ? moveTarget : null}
          onReached={handleReached}
        />
      ))}
      
      {/* Target marker */}
      {moveTarget && effectiveSelectedId && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[moveTarget.x, 0.03, moveTarget.z]}>
          <ringGeometry args={[0.6, 0.9, 24]} />
          <meshBasicMaterial color="#00ffff" transparent opacity={0.8} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

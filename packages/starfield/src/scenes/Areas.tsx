import { useMemo } from 'react'
import { Text } from '@react-three/drei'
import * as THREE from 'three'
import { useAreaStore } from '@/stores/areaStore'
import type { Area } from '@/types'

function AreaPolygon({ area }: { area: Area }) {
  const { edgePoints, center, labelPosition } = useMemo(() => {
    const points = area.polygon
    
    if (points.length === 0) {
      return { edgePoints: [], center: { x: 0, z: 0 }, labelPosition: { x: 0, z: 0 } }
    }
    
    const edgePts = points.map(([x, z]) => new THREE.Vector3(x, 0, z))
    
    // Calculate center
    const x = points.reduce((sum, p) => sum + p[0], 0) / points.length
    const z = points.reduce((sum, p) => sum + p[1], 0) / points.length
    
    // Find bottom-left corner for label position
    const minX = Math.min(...points.map(p => p[0]))
    const minZ = Math.min(...points.map(p => p[1]))
    
    return { 
      edgePoints: edgePts, 
      center: { x, z },
      labelPosition: { x: minX + 0.8, z: minZ + 0.8 }
    }
  }, [area.polygon])

  const fillGeometry = useMemo(() => {
    if (edgePoints.length === 0) return null
    
    const geometry = new THREE.BufferGeometry()
    const vertices = new Float32Array(edgePoints.flatMap(p => [p.x, p.y, p.z]))
    
    geometry.setAttribute('position', new THREE.BufferAttribute(vertices, 3))
    
    const indices: number[] = []
    for (let i = 1; i < edgePoints.length - 1; i++) {
      indices.push(0, i, i + 1)
    }
    geometry.setIndex(indices)
    geometry.computeVertexNormals()
    
    return geometry
  }, [edgePoints])

  return (
    <group>
      {/* Fill */}
      {fillGeometry && (
        <mesh position={[0, 0.02, 0]} geometry={fillGeometry}>
          <meshStandardMaterial
            color={area.color}
            transparent
            opacity={0.4}
            side={THREE.DoubleSide}
            depthWrite={false}
            depthTest={true}
          />
        </mesh>
      )}
      
      {/* Edge lines */}
      {edgePoints.length > 0 && (
        <line position={[0, 0.025, 0]}>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={edgePoints.length + 1}
              array={new Float32Array([
                ...edgePoints.flatMap(p => [p.x, p.y, p.z]),
                ...edgePoints[0].toArray()
              ])}
              itemSize={3}
            />
          </bufferGeometry>
          <lineBasicMaterial color={area.color} linewidth={2} />
        </line>
      )}
      
      {/* Label - en esquina inferior izquierda dentro del área */}
      <Text
        position={[labelPosition.x, 0.03, labelPosition.z]}
        rotation={[-Math.PI / 2, 0, 0]}
        fontSize={0.8}
        color="#ffffff"
        anchorX="left"
        anchorY="bottom"
        outlineWidth={0.03}
        outlineColor="#000000"
      >
        {area.name}
      </Text>
    </group>
  )
}

export function Areas() {
  const areas = useAreaStore((state) => state.areas)
  const selectedAreaId = useAreaStore((state) => state.selectedAreaId)
  const setSelectedArea = useAreaStore((state) => state.setSelectedArea)

  return (
    <group>
      {areas.map((area) => (
        <AreaPolygon 
          key={area.id} 
          area={area}
        />
      ))}
    </group>
  )
}

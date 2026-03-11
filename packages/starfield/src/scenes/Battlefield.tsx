import { useState, useCallback, useEffect, useRef } from 'react'
import { Canvas, useThree, ThreeEvent } from '@react-three/fiber'
import { OrbitControls, PerspectiveCamera } from '@react-three/drei'
import * as THREE from 'three'
import { Characters } from './Characters'
import { Areas } from './Areas'
import { useAreaStore } from '@/stores/areaStore'

function DrawingPreview({ points, cursorPosition }: { points: [number, number][]; cursorPosition: [number, number] | null }) {
  if (points.length === 0 && !cursorPosition) return null

  const showClosePreview = points.length >= 2

  return (
    <group position={[0, 0, 0.025]}>
      {/* Lines between points */}
      {points.length > 1 && (
        <line>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={points.length}
              array={new Float32Array(points.flatMap(([x, z]) => [x, 0, z]))}
              itemSize={3}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#ffffff" linewidth={2} />
        </line>
      )}
      
      {/* Preview line back to start (dotted) */}
      {showClosePreview && (
        <line>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={2}
              array={new Float32Array([
                points[points.length - 1][0], 0, points[points.length - 1][1],
                points[0][0], 0, points[0][1]
              ])}
              itemSize={3}
            />
          </bufferGeometry>
          <lineDashedMaterial color="#00ff00" dashSize={0.5} gapSize={0.3} opacity={0.5} transparent />
        </line>
      )}
      
      {/* Cursor preview line */}
      {cursorPosition && points.length > 0 && (
        <line>
          <bufferGeometry>
            <bufferAttribute
              attach="attributes-position"
              count={2}
              array={new Float32Array([
                points[points.length - 1][0], 0, points[points.length - 1][1],
                cursorPosition[0], 0, cursorPosition[1]
              ])}
              itemSize={3}
            />
          </bufferGeometry>
          <lineBasicMaterial color="#666" linewidth={1} transparent opacity={0.5} />
        </line>
      )}
      
      {/* Points */}
      {points.map(([x, z], i) => (
        <mesh key={i} position={[x, 0.03, z]}>
          <sphereGeometry args={[0.3, 16, 16]} />
          <meshBasicMaterial color={i === 0 && points.length > 2 ? '#00ff00' : '#ffffff'} />
        </mesh>
      ))}
      
      {/* First point highlighted if ready to close */}
      {points.length > 2 && (
        <mesh position={[points[0][0], 0.04, points[0][1]]}>
          <ringGeometry args={[0.5, 0.7, 32]} />
          <meshBasicMaterial color="#00ff00" transparent opacity={0.9} side={THREE.DoubleSide} />
        </mesh>
      )}
      
      {/* Cursor indicator */}
      {cursorPosition && (
        <mesh position={[cursorPosition[0], 0.04, cursorPosition[1]]}>
          <ringGeometry args={[0.2, 0.25, 16]} />
          <meshBasicMaterial color="#ffffff" transparent opacity={0.7} side={THREE.DoubleSide} />
        </mesh>
      )}
    </group>
  )
}

export function Battlefield({ drawingMode, onDrawingComplete }: { drawingMode?: boolean; onDrawingComplete?: () => void }) {
  const createArea = useAreaStore((state) => state.createArea)
  const [isDrawing, setIsDrawing] = useState(false)
  const [drawPoints, setDrawPoints] = useState<[number, number][]>([])
  const [drawingColor, setDrawingColor] = useState('#00ff00')
  const [cursorPos, setCursorPos] = useState<[number, number] | null>(null)
  const controlsRef = useRef<any>(null)

  useEffect(() => {
    if (drawingMode) {
      setIsDrawing(true)
    }
  }, [drawingMode])

  const handlePointClick = useCallback((x: number, z: number) => {
    const gridSize = 1
    const snappedX = Math.round(x / gridSize) * gridSize
    const snappedZ = Math.round(z / gridSize) * gridSize
    setDrawPoints(prev => [...prev, [snappedX, snappedZ]])
  }, [])

  const handlePointerMove = useCallback((e: ThreeEvent<PointerEvent>) => {
    if (!isDrawing) return
    const snappedX = Math.round(e.point.x)
    const snappedZ = Math.round(e.point.z)
    setCursorPos([snappedX, snappedZ])
  }, [isDrawing])

  // Shift para rotar
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Shift' && controlsRef.current) {
        controlsRef.current.enableRotate = true
        controlsRef.current.mouseButtons = {
          LEFT: THREE.MOUSE.ROTATE,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN
        }
      }
    }
    
    const handleKeyUp = () => {
      if (controlsRef.current) {
        controlsRef.current.enableRotate = !isDrawing
        controlsRef.current.mouseButtons = {
          LEFT: undefined,
          MIDDLE: THREE.MOUSE.DOLLY,
          RIGHT: THREE.MOUSE.PAN
        }
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    window.addEventListener('keyup', handleKeyUp)
    return () => {
      window.removeEventListener('keydown', handleKeyDown)
      window.removeEventListener('keyup', handleKeyUp)
    }
  }, [isDrawing])

  const handlePointerLeave = useCallback(() => {
    if (!isDrawing) return
    setCursorPos(null)
  }, [isDrawing])

  const finishDrawing = useCallback(() => {
    if (drawPoints.length < 3) {
      setDrawPoints([])
      setCursorPos(null)
      setIsDrawing(false)
      onDrawingComplete?.()
      return
    }

    createArea({
      name: `Área ${Date.now().toString().slice(-4)}`,
      color: drawingColor,
      folder: 'default',
      polygon: drawPoints
    })

    setDrawPoints([])
    setCursorPos(null)
    setIsDrawing(false)
    onDrawingComplete?.()
  }, [drawPoints, drawingColor, createArea, onDrawingComplete])

  const cancelDrawing = useCallback(() => {
    setDrawPoints([])
    setCursorPos(null)
    setIsDrawing(false)
    onDrawingComplete?.()
  }, [onDrawingComplete])

  const startDrawing = useCallback((color?: string) => {
    setDrawingColor(color || '#00ff00')
    setDrawPoints([])
    setCursorPos(null)
    setIsDrawing(true)
  }, [])

  // Keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isDrawing) return
      
      if (e.key === 'Enter' && drawPoints.length >= 3) {
        finishDrawing()
      } else if (e.key === 'Escape') {
        cancelDrawing()
      }
    }

    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isDrawing, drawPoints.length, finishDrawing, cancelDrawing])

  return (
    <>
      {isDrawing && (
        <div style={{
          position: 'absolute',
          top: 80,
          left: 16,
          zIndex: 100,
          background: 'rgba(0,0,0,0.85)',
          borderRadius: 4,
          color: '#fff',
          fontSize: 13,
          fontFamily: 'system-ui',
          border: '1px solid #333',
          padding: 12,
          minWidth: 180
        }}>
          <div style={{ marginBottom: 8 }}>
            <span style={{ color: '#888' }}>Puntos:</span>{' '}
            <strong style={{ color: '#00ff88' }}>{drawPoints.length}</strong>
          </div>
          <div style={{ color: '#aaa', fontSize: 12, lineHeight: 1.5 }}>
            <div>• Click para poner puntos</div>
            <div>• Mínimo 3 puntos</div>
            <div>• Enter para terminar</div>
          </div>
        </div>
      )}

      <Canvas
        dpr={[1, 2]}
        gl={{ antialias: true, alpha: false }}
        camera={{ position: [0, 30, 30], fov: 45 }}
        style={{ touchAction: 'none', pointerEvents: 'auto' }}
      >
        <PerspectiveCamera makeDefault position={[0, 30, 30]} fov={45} />
        
        <OrbitControls
          ref={controlsRef}
          enablePan={true}
          enableZoom={true}
          enableRotate={!isDrawing}
          mouseButtons={{
            LEFT: undefined,
            MIDDLE: THREE.MOUSE.DOLLY,
            RIGHT: THREE.MOUSE.PAN
          }}
          minDistance={10}
          maxDistance={100}
          maxPolarAngle={Math.PI / 2.2}
          rotateSpeed={0.5}
        />
        
        <fog attach="fog" args={['#0a0a0a', 20, 100]} />
        <ambientLight intensity={0.6} />
        <directionalLight position={[10, 20, 10]} intensity={1} />
        
        <gridHelper
          args={[50, 50, isDrawing ? '#2a4a2a' : '#1a1a1a', isDrawing ? '#2a4a2a' : '#1a1a1a']}
          position={[0, -0.01, 0]}
        />
        
        {/* Drawing plane */}
        <mesh 
          rotation={[-Math.PI / 2, 0, 0]} 
          position={[0, 0, 0]}
          onClick={(e) => {
            if (!isDrawing) return
            e.stopPropagation()
            handlePointClick(e.point.x, e.point.z)
          }}
          onPointerMove={handlePointerMove}
          onPointerLeave={handlePointerLeave}
          visible={isDrawing}
        >
          <planeGeometry args={[100, 100]} />
          <meshBasicMaterial transparent opacity={0} />
        </mesh>
        
        <DrawingPreview points={drawPoints} cursorPosition={cursorPos} />
        <Areas />
        <Characters />
      </Canvas>
    </>
  )
}

import { Canvas } from '@react-three/fiber'
import { PerspectiveCamera, OrbitControls } from '@react-three/drei'
import { Suspense } from 'react'
import { CharacterGLB } from './CharacterGLB'

interface CharacterPreviewProps {
  characterFile: string
  scale?: number
  emissive?: string
}

export function CharacterPreview({
  characterFile,
  scale = 0.5,
  emissive
}: CharacterPreviewProps) {
  if (!characterFile) {
    return (
      <div className="character-preview" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <span style={{ fontSize: 48 }}>🤖</span>
      </div>
    )
  }

  return (
    <div className="character-preview">
      <Canvas
        camera={{ position: [0, 1, 3], fov: 50 }}
        style={{ width: '100%', height: '100%' }}
      >
        <PerspectiveCamera makeDefault position={[0, 1, 3]} />
        <OrbitControls enableZoom={false} enablePan={false} />
        <ambientLight intensity={0.5} />
        <directionalLight position={[2, 2, 2]} intensity={1} />
        <Suspense fallback={null}>
          <CharacterGLB
            characterId={characterFile.replace('.glb', '')}
            position={[0, 0, 0]}
            areaColor={emissive}
            scale={scale}
          />
        </Suspense>
      </Canvas>
      <style>{`
        .character-preview {
          width: 150px;
          height: 150px;
          border-radius: 8px;
          overflow: hidden;
          background: #1a1a1a;
        }
      `}</style>
    </div>
  )
}

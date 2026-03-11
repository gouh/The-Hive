import { useState, useCallback } from 'react'

interface ResizeHandleProps {
  onResize: (width: number) => void
  minWidth: number
  maxWidth: number
}

export function ResizeHandle({ onResize, minWidth, maxWidth }: ResizeHandleProps) {
  const [isResizing, setIsResizing] = useState(false)

  const handleMouseDown = useCallback(() => {
    setIsResizing(true)
  }, [])

  const handleMouseMove = useCallback((e: MouseEvent) => {
    if (!isResizing) return

    const newWidth = window.innerWidth - e.clientX
    const constrainedWidth = Math.max(minWidth, Math.min(maxWidth, newWidth))
    onResize(constrainedWidth)
  }, [isResizing, minWidth, maxWidth, onResize])

  const handleMouseUp = useCallback(() => {
    setIsResizing(false)
  }, [])

  const handleTouchStart = useCallback(() => {
    setIsResizing(true)
  }, [])

  const handleTouchMove = useCallback((e: TouchEvent) => {
    if (!isResizing) return

    const touch = e.touches[0]
    const newWidth = window.innerWidth - touch.clientX
    const constrainedWidth = Math.max(minWidth, Math.min(maxWidth, newWidth))
    onResize(constrainedWidth)
  }, [isResizing, minWidth, maxWidth, onResize])

  const handleTouchEnd = useCallback(() => {
    setIsResizing(false)
  }, [])

  if (typeof window !== 'undefined') {
    if (isResizing) {
      window.addEventListener('mousemove', handleMouseMove)
      window.addEventListener('mouseup', handleMouseUp)
      window.addEventListener('touchmove', handleTouchMove)
      window.addEventListener('touchend', handleTouchEnd)
    }
  }

  return (
    <div
      className={`resize-handle ${isResizing ? 'resizing' : ''}`}
      onMouseDown={handleMouseDown}
      onTouchStart={handleTouchStart}
    />
  )
}

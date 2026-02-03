import React, { useState, useRef, useEffect, useCallback } from 'react'

const MIN_SIDE = 200
const MIN_CENTER = 400
const DIVIDER_W = 6

export default function ResizableLayout({ left, center, right }) {
  const containerRef = useRef(null)
  const [leftWidth, setLeftWidth] = useState(288)
  const [rightWidth, setRightWidth] = useState(384)
  const [dragging, setDragging] = useState(null)
  const dragStart = useRef({ x: 0, leftW: 0, rightW: 0 })

  const handleMouseDown = useCallback((side) => (e) => {
    e.preventDefault()
    setDragging(side)
    dragStart.current = {
      x: e.clientX,
      leftW: leftWidth,
      rightW: rightWidth,
    }
  }, [leftWidth, rightWidth])

  useEffect(() => {
    if (!dragging) return

    const handleMouseMove = (e) => {
      const container = containerRef.current
      if (!container) return
      const containerW = container.offsetWidth
      const delta = e.clientX - dragStart.current.x

      if (dragging === 'left') {
        const maxLeft = containerW - dragStart.current.rightW - MIN_CENTER - DIVIDER_W * 2
        const newLeft = Math.max(MIN_SIDE, Math.min(maxLeft, dragStart.current.leftW + delta))
        setLeftWidth(newLeft)
      } else {
        const maxRight = containerW - dragStart.current.leftW - MIN_CENTER - DIVIDER_W * 2
        const newRight = Math.max(MIN_SIDE, Math.min(maxRight, dragStart.current.rightW - delta))
        setRightWidth(newRight)
      }
    }

    const handleMouseUp = () => setDragging(null)

    document.addEventListener('mousemove', handleMouseMove)
    document.addEventListener('mouseup', handleMouseUp)
    return () => {
      document.removeEventListener('mousemove', handleMouseMove)
      document.removeEventListener('mouseup', handleMouseUp)
    }
  }, [dragging])

  return (
    <div ref={containerRef} className="flex-1 flex overflow-hidden relative">
      {/* Invisible overlay during drag to prevent text selection */}
      {dragging && (
        <div className="fixed inset-0 z-50 cursor-col-resize" />
      )}

      {/* Left panel */}
      <div
        className="shrink-0 overflow-y-auto border-r border-dark-700"
        style={{ width: leftWidth }}
      >
        {left}
      </div>

      {/* Left divider */}
      <div
        onMouseDown={handleMouseDown('left')}
        className={`panel-divider ${dragging === 'left' ? 'active' : ''}`}
      />

      {/* Center panel */}
      <div className="flex-1 overflow-y-auto min-w-0">
        {center}
      </div>

      {/* Right divider */}
      <div
        onMouseDown={handleMouseDown('right')}
        className={`panel-divider ${dragging === 'right' ? 'active' : ''}`}
      />

      {/* Right panel */}
      <div
        className="shrink-0 overflow-y-auto border-l border-dark-700"
        style={{ width: rightWidth }}
      >
        {right}
      </div>
    </div>
  )
}

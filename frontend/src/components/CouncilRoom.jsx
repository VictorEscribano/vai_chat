import React, { useRef, useEffect, useState, useCallback } from 'react'
import CouncilCharacter from './CouncilCharacter'
import { getNickname } from '../services/nicknames'
import { getAvatar } from '../services/avatars'

const GRID = 9
const TABLE_IX = 4.5
const TABLE_IY = 4.5
const SEAT_RADIUS = 2.4

function isoToScreen(ix, iy, tW, tH, ox, oy) {
  return {
    x: ox + (ix - iy) * (tW / 2),
    y: oy + (ix + iy) * (tH / 2),
  }
}

function drawRoom(ctx, w, h) {
  const wallH = Math.max(55, Math.floor(h * 0.16))
  const pad = 8
  const availW = w - pad * 2
  const availH = h - pad - wallH

  // Tile size: fit the GRID×GRID floor diamond in the available space
  // Floor bounding box: width = GRID*tW, height = GRID*tH, with tH = tW/2
  const tW = Math.floor(Math.min(availW / GRID, (availH * 2) / GRID))
  const tH = Math.floor(tW / 2)

  // Origin: top vertex of the floor diamond
  const ox = Math.floor(w / 2)
  const oy = wallH + pad

  // ---- BACKGROUND ----
  ctx.clearRect(0, 0, w, h)
  ctx.fillStyle = '#080706'
  ctx.fillRect(0, 0, w, h)

  // ---- BACK WALL (left edge of diamond, i=0, j varies) ----
  for (let j = 0; j < GRID; j++) {
    const p1 = isoToScreen(0, j, tW, tH, ox, oy)
    const p2 = isoToScreen(0, j + 1, tW, tH, ox, oy)

    ctx.beginPath()
    ctx.moveTo(p1.x, p1.y)
    ctx.lineTo(p2.x, p2.y)
    ctx.lineTo(p2.x, p2.y - wallH)
    ctx.lineTo(p1.x, p1.y - wallH)
    ctx.closePath()
    ctx.fillStyle = j % 2 === 0 ? '#3d3228' : '#352b22'
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,15,10,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()

    // Brick mortar lines (2 horizontal per panel)
    ctx.strokeStyle = 'rgba(20,15,10,0.2)'
    ctx.lineWidth = 0.5
    for (let r = 1; r <= 2; r++) {
      const f = r / 3
      const y1 = p1.y - wallH + wallH * f
      const y2 = p2.y - wallH + wallH * f
      ctx.beginPath()
      ctx.moveTo(p1.x, y1)
      ctx.lineTo(p2.x, y2)
      ctx.stroke()
    }
  }

  // ---- SIDE WALL (top edge, j=0, i varies) ----
  for (let i = 0; i < GRID; i++) {
    const p1 = isoToScreen(i, 0, tW, tH, ox, oy)
    const p2 = isoToScreen(i + 1, 0, tW, tH, ox, oy)

    ctx.beginPath()
    ctx.moveTo(p1.x, p1.y)
    ctx.lineTo(p2.x, p2.y)
    ctx.lineTo(p2.x, p2.y - wallH)
    ctx.lineTo(p1.x, p1.y - wallH)
    ctx.closePath()
    ctx.fillStyle = i % 2 === 0 ? '#302820' : '#2a221a'
    ctx.fill()
    ctx.strokeStyle = 'rgba(20,15,10,0.35)'
    ctx.lineWidth = 1
    ctx.stroke()

    // Brick mortar
    ctx.strokeStyle = 'rgba(20,15,10,0.15)'
    ctx.lineWidth = 0.5
    for (let r = 1; r <= 2; r++) {
      const f = r / 3
      const y1 = p1.y - wallH + wallH * f
      const y2 = p2.y - wallH + wallH * f
      ctx.beginPath()
      ctx.moveTo(p1.x, y1)
      ctx.lineTo(p2.x, y2)
      ctx.stroke()
    }
  }

  // Corner vertical edge
  const corner = isoToScreen(0, 0, tW, tH, ox, oy)
  ctx.beginPath()
  ctx.moveTo(corner.x, corner.y)
  ctx.lineTo(corner.x, corner.y - wallH)
  ctx.strokeStyle = '#1a1510'
  ctx.lineWidth = 2.5
  ctx.stroke()

  // Wall top trim
  const backEnd = isoToScreen(0, GRID, tW, tH, ox, oy)
  const sideEnd = isoToScreen(GRID, 0, tW, tH, ox, oy)
  ctx.strokeStyle = '#4a3e2e'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(corner.x, corner.y - wallH)
  ctx.lineTo(backEnd.x, backEnd.y - wallH)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(corner.x, corner.y - wallH)
  ctx.lineTo(sideEnd.x, sideEnd.y - wallH)
  ctx.stroke()

  // Baseboard at wall-floor junction
  ctx.strokeStyle = '#1e1810'
  ctx.lineWidth = 2.5
  ctx.beginPath()
  ctx.moveTo(corner.x, corner.y)
  ctx.lineTo(backEnd.x, backEnd.y)
  ctx.stroke()
  ctx.beginPath()
  ctx.moveTo(corner.x, corner.y)
  ctx.lineTo(sideEnd.x, sideEnd.y)
  ctx.stroke()

  // ---- TORCH GLOWS on walls ----
  const torches = [
    isoToScreen(0, 2, tW, tH, ox, oy),
    isoToScreen(0, 6, tW, tH, ox, oy),
    isoToScreen(2, 0, tW, tH, ox, oy),
    isoToScreen(6, 0, tW, tH, ox, oy),
  ]
  torches.forEach((tp) => {
    const ty = tp.y - wallH * 0.5
    const grad = ctx.createRadialGradient(tp.x, ty, 0, tp.x, ty, tW * 1.3)
    grad.addColorStop(0, 'rgba(255,150,40,0.14)')
    grad.addColorStop(0.4, 'rgba(255,100,20,0.05)')
    grad.addColorStop(1, 'transparent')
    ctx.beginPath()
    ctx.arc(tp.x, ty, tW * 1.3, 0, Math.PI * 2)
    ctx.fillStyle = grad
    ctx.fill()

    // Flame
    ctx.beginPath()
    ctx.ellipse(tp.x, ty, 2.5, 5, 0, 0, Math.PI * 2)
    ctx.fillStyle = 'rgba(255,170,50,0.85)'
    ctx.fill()

    // Sconce
    ctx.fillStyle = '#4a3520'
    ctx.fillRect(tp.x - 1.5, ty + 4, 3, 8)
  })

  // ---- FLOOR TILES ----
  for (let i = 0; i < GRID; i++) {
    for (let j = 0; j < GRID; j++) {
      const top = isoToScreen(i, j, tW, tH, ox, oy)

      ctx.beginPath()
      ctx.moveTo(top.x, top.y)
      ctx.lineTo(top.x + tW / 2, top.y + tH / 2)
      ctx.lineTo(top.x, top.y + tH)
      ctx.lineTo(top.x - tW / 2, top.y + tH / 2)
      ctx.closePath()

      ctx.fillStyle = (i + j) % 2 === 0 ? '#342c20' : '#3e3426'
      ctx.fill()
      ctx.strokeStyle = 'rgba(0,0,0,0.2)'
      ctx.lineWidth = 0.5
      ctx.stroke()
    }
  }

  // Subtle ambient center glow on floor
  const floorCenter = isoToScreen(GRID / 2, GRID / 2, tW, tH, ox, oy)
  floorCenter.y += tH / 2
  const ambGrad = ctx.createRadialGradient(
    floorCenter.x, floorCenter.y, 0,
    floorCenter.x, floorCenter.y, GRID * tW * 0.35
  )
  ambGrad.addColorStop(0, 'rgba(255,200,100,0.035)')
  ambGrad.addColorStop(1, 'transparent')
  ctx.beginPath()
  ctx.arc(floorCenter.x, floorCenter.y, GRID * tW * 0.35, 0, Math.PI * 2)
  ctx.fillStyle = ambGrad
  ctx.fill()

  // ---- TABLE ----
  const tc = isoToScreen(TABLE_IX, TABLE_IY, tW, tH, ox, oy)
  tc.y += tH / 2 // center of tile
  const trx = tW * 1.0
  const try_ = tH * 1.0
  const thick = Math.max(4, tH * 0.3)

  // Table shadow on floor
  ctx.save()
  ctx.globalAlpha = 0.3
  ctx.beginPath()
  ctx.ellipse(tc.x + 2, tc.y + thick + 4, trx * 1.05, try_ * 0.85, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#000'
  ctx.fill()
  ctx.restore()

  // Table side band (front-visible edge between top and bottom ellipses)
  ctx.beginPath()
  for (let a = 0; a <= Math.PI; a += 0.04) {
    const px = tc.x + trx * Math.cos(a)
    const py = tc.y + try_ * Math.sin(a)
    if (a === 0) ctx.moveTo(px, py)
    else ctx.lineTo(px, py)
  }
  for (let a = Math.PI; a >= 0; a -= 0.04) {
    const px = tc.x + trx * Math.cos(a)
    const py = tc.y + thick + try_ * Math.sin(a)
    ctx.lineTo(px, py)
  }
  ctx.closePath()
  ctx.fillStyle = '#4a3618'
  ctx.fill()
  ctx.strokeStyle = '#2a1808'
  ctx.lineWidth = 1
  ctx.stroke()

  // Table top surface
  ctx.beginPath()
  ctx.ellipse(tc.x, tc.y, trx, try_, 0, 0, Math.PI * 2)
  ctx.fillStyle = '#6a4e28'
  ctx.fill()
  ctx.strokeStyle = '#3a2810'
  ctx.lineWidth = 1.5
  ctx.stroke()

  // Wood grain highlight
  ctx.beginPath()
  ctx.ellipse(tc.x - trx * 0.12, tc.y - try_ * 0.12, trx * 0.45, try_ * 0.35, -0.15, 0, Math.PI * 2)
  ctx.fillStyle = 'rgba(200,160,80,0.08)'
  ctx.fill()

  // Inner ring
  ctx.beginPath()
  ctx.ellipse(tc.x, tc.y, trx * 0.8, try_ * 0.8, 0, 0, Math.PI * 2)
  ctx.strokeStyle = 'rgba(90,65,25,0.25)'
  ctx.lineWidth = 0.5
  ctx.stroke()

  return { tW, tH, ox, oy, wallH, tcX: tc.x, tcY: tc.y }
}

export default function CouncilRoom({
  modelTokens,
  modelStatus,
  debateRound,
  convergenceScore,
  killedModels,
  roundTokensHistory,
}) {
  const canvasRef = useRef(null)
  const containerRef = useRef(null)
  const [params, setParams] = useState(null)

  const redraw = useCallback(() => {
    const canvas = canvasRef.current
    const container = containerRef.current
    if (!canvas || !container) return

    const rect = container.getBoundingClientRect()
    const dpr = window.devicePixelRatio || 1
    canvas.width = Math.floor(rect.width * dpr)
    canvas.height = Math.floor(rect.height * dpr)
    canvas.style.width = rect.width + 'px'
    canvas.style.height = rect.height + 'px'

    const ctx = canvas.getContext('2d')
    ctx.scale(dpr, dpr)
    const p = drawRoom(ctx, rect.width, rect.height)
    setParams(p)
  }, [])

  useEffect(() => {
    redraw()
    const obs = new ResizeObserver(redraw)
    if (containerRef.current) obs.observe(containerRef.current)
    return () => obs.disconnect()
  }, [redraw])

  // Model helpers
  const buildModelHistory = (modelName) => {
    const history = {}
    if (roundTokensHistory) {
      Object.entries(roundTokensHistory).forEach(([round, models]) => {
        if (models[modelName]) history[round] = models[modelName]
      })
    }
    return history
  }
  const getKillEvents = (modelName) => killedModels.filter(k => k.model === modelName)

  const activeModels = Object.keys(modelTokens)
  const killedModelNames = killedModels.map(k => k.model).filter(m => !activeModels.includes(m))
  const uniqueModels = [...new Set([...activeModels, ...killedModelNames])]

  const total = uniqueModels.length || 1

  const getScreenPos = (index) => {
    if (!params) return { x: 0, y: 0 }
    const angle = (index / total) * 2 * Math.PI - Math.PI / 2
    const ix = TABLE_IX + SEAT_RADIUS * Math.cos(angle)
    const iy = TABLE_IY + SEAT_RADIUS * Math.sin(angle)
    const pos = isoToScreen(ix, iy, params.tW, params.tH, params.ox, params.oy)
    pos.y += params.tH / 2 // center of tile = feet
    return pos
  }

  return (
    <div ref={containerRef} className="council-room">
      <canvas ref={canvasRef} className="council-canvas" />

      {/* Table info overlay */}
      {params && debateRound > 0 && (
        <div className="council-table-info" style={{ left: params.tcX, top: params.tcY }}>
          <span className="council-table-round">Ronda {debateRound}</span>
          {convergenceScore !== null && (
            <span className={`council-table-convergence ${
              convergenceScore >= 0.75 ? 'convergence-high' :
              convergenceScore >= 0.5 ? 'convergence-mid' : 'convergence-low'
            }`}>
              {Math.round(convergenceScore * 100)}%
            </span>
          )}
        </div>
      )}

      {/* Characters sorted by Y for painter's algorithm */}
      {params && uniqueModels
        .map((model, i) => ({ model, i, pos: getScreenPos(i) }))
        .sort((a, b) => a.pos.y - b.pos.y)
        .map(({ model, i, pos }) => (
          <CouncilCharacter
            key={model}
            modelName={model}
            nickname={getNickname(model)}
            avatar={getAvatar(model)}
            status={modelStatus[model] || 'waiting'}
            currentTokens={modelTokens[model] || ''}
            roundHistory={buildModelHistory(model)}
            killEvents={getKillEvents(model)}
            index={i}
            totalCharacters={total}
            screenX={pos.x}
            screenY={pos.y}
          />
        ))}
    </div>
  )
}

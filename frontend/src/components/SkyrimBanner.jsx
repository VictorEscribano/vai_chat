import React, { useState, useEffect, useRef, useCallback } from 'react'

export default function SkyrimBanner({ kills }) {
  const [currentKill, setCurrentKill] = useState(null)
  const [visible, setVisible] = useState(false)
  const queueRef = useRef([])
  const processedRef = useRef(new Set())
  const timerRef = useRef(null)
  const fadeTimerRef = useRef(null)

  // Add new kills to queue
  useEffect(() => {
    for (const kill of kills) {
      const key = `${kill.model}-${kill.round}`
      if (!processedRef.current.has(key)) {
        processedRef.current.add(key)
        queueRef.current.push(kill)
      }
    }
  }, [kills])

  const dismiss = useCallback(() => {
    if (timerRef.current) clearTimeout(timerRef.current)
    if (fadeTimerRef.current) clearTimeout(fadeTimerRef.current)
    setVisible(false)
    fadeTimerRef.current = setTimeout(() => {
      setCurrentKill(null)
    }, 500)
  }, [])

  // Process queue: show next item when currentKill becomes null
  useEffect(() => {
    if (currentKill || queueRef.current.length === 0) return

    const next = queueRef.current.shift()
    setCurrentKill(next)
    setVisible(true)

    timerRef.current = setTimeout(() => {
      dismiss()
    }, 4000)

    return () => {
      if (timerRef.current) clearTimeout(timerRef.current)
    }
  }, [currentKill, kills, dismiss])

  if (!currentKill) return null

  return (
    <div className={`skyrim-banner ${visible ? 'skyrim-banner-enter' : 'skyrim-banner-exit'}`}>
      <div className="skyrim-banner-inner relative">
        {/* Close button */}
        <button
          onClick={dismiss}
          className="absolute top-2 right-2 w-6 h-6 flex items-center justify-center rounded-full text-dark-400 hover:text-gray-200 hover:bg-white/10 transition-colors pointer-events-auto"
          aria-label="Cerrar"
        >
          <svg width="14" height="14" viewBox="0 0 14 14" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
            <path d="M2 2l10 10M12 2L2 12" />
          </svg>
        </button>

        <div className="skyrim-banner-line" />
        <div className="text-center py-5 px-4">
          <p className="skyrim-banner-subtitle">Modelo Eliminado</p>
          <h2 className="skyrim-banner-title mt-1">{currentKill.model}</h2>
          <p className="skyrim-banner-subtitle mt-1">ha sido asesinado</p>
          <p className="skyrim-banner-reason mt-2">{currentKill.reason}</p>
          {currentKill.replacement && (
            <p className="skyrim-banner-replacement mt-1">
              Reemplazado por: {currentKill.replacement}
            </p>
          )}
        </div>
        <div className="skyrim-banner-line" />
      </div>
    </div>
  )
}

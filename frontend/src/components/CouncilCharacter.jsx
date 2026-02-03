import React, { useState } from 'react'

export default function CouncilCharacter({
  modelName,
  nickname,
  avatar,
  status,
  currentTokens,
  roundHistory,
  killEvents,
  index,
  totalCharacters,
  screenX,
  screenY,
}) {
  const [hovered, setHovered] = useState(false)

  const style = {
    left: `${screenX}px`,
    top: `${screenY}px`,
    zIndex: 10 + Math.round(screenY),
    animationDelay: `${index * 0.1}s`,
  }

  const tooltipBelow = screenY < 100
  const isKilled = status === 'killed'
  const isLoading = status === 'loading'

  const historyRounds = Object.entries(roundHistory || {}).sort(([a], [b]) => Number(a) - Number(b))

  return (
    <div
      className={`council-character ${isKilled ? 'council-character-dead' : ''}`}
      style={style}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
    >
      {/* Floor shadow */}
      <div className="character-shadow" />

      {/* Sprite container */}
      <div className={`character-sprite-area ${!isKilled ? 'council-idle' : 'council-ghost-float'}`}
           style={{ animationDelay: `${index * 0.35}s` }}>
        <div className={`pixel-sprite pixel-${avatar.key} ${isKilled ? 'council-ghost-sprite' : ''}`} />
        {isLoading && <div className="character-loading-dot" />}
      </div>

      {/* Name label */}
      <div className={`character-label ${isKilled ? 'character-label-ghost' : ''}`}>
        {nickname}
      </div>

      {/* Tooltip */}
      {hovered && (
        <div className={`council-tooltip ${tooltipBelow ? 'council-tooltip-below' : ''} ${isKilled ? 'council-tooltip-ghost' : ''}`}>
          <div className="parchment">
            <div className="parchment-header">
              <span className="parchment-avatar-label" style={{ color: avatar.color }}>
                {avatar.label}
              </span>
              <span className="parchment-model-name">{modelName}</span>
            </div>

            {isKilled ? (
              <>
                {killEvents.map((ke, ki) => (
                  <div key={ki} className="parchment-death">
                    <span className="parchment-death-icon">&#9760;</span> {ke.reason || 'Eliminado del debate'}
                  </div>
                ))}
                {historyRounds.length > 0 && (
                  <details className="parchment-details">
                    <summary>Historial ({historyRounds.length} rondas)</summary>
                    {historyRounds.map(([round, text]) => (
                      <div key={round} className="parchment-round">
                        <strong>Ronda {round}:</strong>
                        <p>{text.length > 200 ? text.slice(0, 200) + '...' : text}</p>
                      </div>
                    ))}
                  </details>
                )}
              </>
            ) : (
              <>
                <div className="parchment-current">
                  {currentTokens || <em className="parchment-empty">Sin respuesta aun...</em>}
                </div>
                {historyRounds.length > 0 && (
                  <details className="parchment-details">
                    <summary>Rondas anteriores ({historyRounds.length})</summary>
                    {historyRounds.map(([round, text]) => (
                      <div key={round} className="parchment-round">
                        <strong>Ronda {round}:</strong>
                        <p>{text.length > 200 ? text.slice(0, 200) + '...' : text}</p>
                      </div>
                    ))}
                  </details>
                )}
              </>
            )}
          </div>
        </div>
      )}
    </div>
  )
}

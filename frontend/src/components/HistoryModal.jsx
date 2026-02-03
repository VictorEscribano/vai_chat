import React, { useState } from 'react'
import ReactMarkdown from 'react-markdown'

function RoundSection({ round }) {
  const [open, setOpen] = useState(false)
  const responses = round.responses || {}

  return (
    <div className="border border-dark-600 rounded-lg overflow-hidden">
      <button
        onClick={() => setOpen(!open)}
        className="w-full flex items-center justify-between p-3 bg-dark-900/50 hover:bg-dark-700 transition-colors text-left"
      >
        <span className="text-sm font-semibold text-amber-300">
          Ronda {round.round}
        </span>
        <span className="text-dark-400 text-xs">
          {Object.keys(responses).length} modelos
          {open ? ' ▲' : ' ▼'}
        </span>
      </button>
      {open && (
        <div className="p-3 space-y-3">
          {Object.entries(responses).map(([model, text]) => (
            <div key={model} className="bg-dark-900/40 rounded-lg p-3 border border-dark-600">
              <div className="text-xs font-semibold text-indigo-300 mb-2">{model}</div>
              <div className="prose prose-invert prose-sm max-w-none text-gray-200">
                <ReactMarkdown>{text}</ReactMarkdown>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}

function WeightBadge({ vote }) {
  const pct = Math.round(vote.weight * 100)
  let color = 'text-green-400'
  if (pct < 40) color = 'text-red-400'
  else if (pct < 70) color = 'text-yellow-400'

  return (
    <div className="flex items-center gap-1.5 bg-dark-900/50 rounded-full px-2.5 py-1">
      <span className={`w-2 h-2 rounded-full shrink-0 ${
        vote.status === 'ok' ? 'bg-green-500'
        : vote.status === 'killed' ? 'bg-red-500'
        : 'bg-gray-500'
      }`} />
      <span className="text-xs text-gray-300 truncate max-w-[120px]">{vote.model}</span>
      <span className={`text-xs font-mono font-semibold ${color}`}>{pct}%</span>
    </div>
  )
}

export default function HistoryModal({ data, onClose, onDelete }) {
  if (!data) return null

  const handleDelete = () => {
    if (window.confirm('¿Eliminar este consenso del historial?')) {
      onDelete(data.id)
    }
  }

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-sm"
      onClick={onClose}
    >
      <div
        className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-dark-800 rounded-xl border border-dark-600 shadow-2xl m-4"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 bg-dark-800 border-b border-dark-600 p-4 flex items-start justify-between gap-4">
          <div className="min-w-0 flex-1">
            <p className="text-gray-100 font-semibold text-lg leading-snug line-clamp-2">{data.prompt}</p>
            <div className="flex items-center gap-3 mt-1.5 text-xs text-dark-400">
              <span className="badge bg-indigo-900/50 text-indigo-300">{data.mode}</span>
              {data.debate_rounds > 1 && (
                <span className="badge bg-purple-900/50 text-purple-300">
                  {data.debate_rounds} rondas
                </span>
              )}
              {data.timestamp && (
                <span>{new Date(data.timestamp).toLocaleString('es')}</span>
              )}
            </div>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              onClick={handleDelete}
              className="px-3 py-1.5 text-xs font-medium bg-red-900/40 text-red-400 rounded-lg hover:bg-red-900/60 transition-colors"
            >
              Eliminar
            </button>
            <button
              onClick={onClose}
              className="w-8 h-8 flex items-center justify-center rounded-lg hover:bg-dark-700 text-dark-400 hover:text-gray-200 transition-colors"
            >
              ✕
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-4 space-y-4">
          {/* Final response */}
          <div className="bg-dark-900/40 rounded-xl p-5 border border-indigo-800/30">
            <h4 className="text-xs font-semibold text-indigo-400 mb-3 uppercase tracking-wider">
              Respuesta final
            </h4>
            <div className="prose prose-invert prose-base max-w-none text-gray-100 leading-relaxed">
              <ReactMarkdown>{data.final_response}</ReactMarkdown>
            </div>
          </div>

          {/* Debate rounds */}
          {data.debate_history?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-amber-400 mb-2 uppercase tracking-wider">
                Rondas de debate
              </h4>
              <div className="space-y-2">
                {data.debate_history.map((round, i) => (
                  <RoundSection key={i} round={round} />
                ))}
              </div>
            </div>
          )}

          {/* Common ideas & contradictions */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
            {data.common_ideas?.length > 0 && (
              <div className="bg-green-900/10 rounded-lg p-3 border border-green-900/20">
                <h4 className="text-xs font-semibold text-green-400 mb-2 uppercase tracking-wider">
                  Ideas comunes
                </h4>
                <ul className="space-y-1">
                  {data.common_ideas.map((idea, i) => (
                    <li key={i} className="text-sm text-dark-200 flex items-start gap-2">
                      <span className="text-green-500 mt-0.5 shrink-0">+</span>
                      {idea}
                    </li>
                  ))}
                </ul>
              </div>
            )}
            {data.contradictions?.length > 0 && (
              <div className="bg-red-900/10 rounded-lg p-3 border border-red-900/20">
                <h4 className="text-xs font-semibold text-red-400 mb-2 uppercase tracking-wider">
                  Diferencias clave
                </h4>
                <ul className="space-y-1">
                  {data.contradictions.map((c, i) => (
                    <li key={i} className="text-sm text-dark-200 flex items-start gap-2">
                      <span className="text-red-500 mt-0.5 shrink-0">!</span>
                      {c}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          {/* Model weights */}
          {data.votes?.length > 0 && (
            <div>
              <h4 className="text-xs font-semibold text-dark-400 mb-2 uppercase tracking-wider">
                Pesos por modelo
              </h4>
              <div className="flex flex-wrap gap-2">
                {data.votes.map((v) => (
                  <WeightBadge key={v.model} vote={v} />
                ))}
              </div>
            </div>
          )}

          {/* Killed models */}
          {data.killed_models?.length > 0 && (
            <div className="bg-red-900/10 rounded-lg p-3 border border-red-900/20">
              <h4 className="text-xs font-semibold text-red-400 mb-1 uppercase tracking-wider">
                Modelos eliminados
              </h4>
              {data.killed_models.map((km, i) => (
                <div key={i} className="text-xs text-dark-300">
                  <span className="text-red-400 font-medium">{km.model}</span>
                  {' — '}{km.reason}
                  {km.replacement && (
                    <span className="text-green-400"> (reemplazado por {km.replacement})</span>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

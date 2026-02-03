import React from 'react'

function KillPanel({ modelStatus, onKillModel, phase }) {
  // Show kill panel only during streaming phase
  if (phase !== 'streaming') return null

  // Get active (non-killed) models that have finished responding (status === 'ok')
  const activeModels = Object.entries(modelStatus).filter(
    ([, status]) => status !== 'killed'
  )

  if (activeModels.length === 0) return null

  return (
    <div className="card bg-dark-900/60 border-red-900/30 shrink-0">
      <div className="card-header text-red-400">
        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18.364 18.364A9 9 0 005.636 5.636m12.728 12.728L5.636 5.636" />
        </svg>
        Eliminar consejero
      </div>
      <div className="flex flex-wrap gap-2">
        {activeModels.map(([model, status]) => (
          <button
            key={model}
            onClick={() => onKillModel(model)}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors bg-red-900/30 text-red-400 border-red-800/40 hover:bg-red-800/50 hover:text-red-300 cursor-pointer"
            title={`Eliminar ${model}`}
          >
            <span className={`w-2 h-2 rounded-full shrink-0 ${
              status === 'ok' ? 'bg-green-500'
              : status === 'loading' ? 'bg-yellow-500 animate-pulse'
              : status === 'error' ? 'bg-red-500'
              : 'bg-dark-500'
            }`} />
            <span className="truncate max-w-[120px]">{model}</span>
            <span className="text-red-500">✕</span>
          </button>
        ))}
      </div>
    </div>
  )
}

function HistoryItem({ entry, onClick }) {
  return (
    <button
      onClick={() => onClick(entry.id)}
      className="w-full text-left p-3 bg-dark-900/50 rounded-lg hover:bg-dark-700 transition-colors"
    >
      <p className="text-sm text-gray-200 line-clamp-2">{entry.prompt}</p>
      <div className="flex items-center gap-3 mt-1.5 text-xs text-dark-400">
        <span>{entry.model_count} modelos</span>
        <span>{entry.mode}</span>
        {entry.debate_rounds > 1 && (
          <span className="text-amber-400">{entry.debate_rounds} rondas</span>
        )}
        <span>{new Date(entry.timestamp).toLocaleString('es')}</span>
      </div>
      <p className="text-xs text-dark-300 mt-1 line-clamp-2">{entry.final_response}</p>
    </button>
  )
}

export default function ResultPanel({ history, onHistoryClick, modelStatus, onKillModel, phase }) {
  return (
    <div className="flex flex-col gap-4 h-full p-4">
      {/* Kill buttons — above history */}
      <KillPanel modelStatus={modelStatus} onKillModel={onKillModel} phase={phase} />

      <h2 className="text-lg font-bold text-gray-100">Historial</h2>

      <div className="flex-1 overflow-y-auto">
        {history.length === 0 ? (
          <div className="card flex items-center justify-center h-40">
            <p className="text-dark-500 text-sm text-center">
              Sin consultas previas.<br />
              Los consensos anteriores apareceran aqui.
            </p>
          </div>
        ) : (
          <div className="space-y-2">
            {history.map((entry) => (
              <HistoryItem key={entry.id} entry={entry} onClick={onHistoryClick} />
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

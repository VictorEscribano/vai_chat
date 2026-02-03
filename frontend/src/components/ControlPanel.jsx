import React from 'react'
import { getNickname } from '../services/nicknames'

export default function ControlPanel({
  models,
  localModels,
  selectedModels,
  onToggleModel,
  mode,
  onModeChange,
  onCancel,
  onNewChat,
  hasConversation,
  phase,
  arbiterModel,
  onArbiterChange,
  strictness,
  onStrictnessChange,
}) {
  const isRunning = phase === 'streaming' || phase === 'consensus'

  const strictnessLabel =
    strictness >= 0.8 ? 'Despiadado' :
    strictness >= 0.6 ? 'Exigente' :
    strictness >= 0.4 ? 'Equilibrado' :
    strictness >= 0.2 ? 'Tolerante' : 'Blandito'

  const strictnessColor =
    strictness >= 0.8 ? 'text-red-400' :
    strictness >= 0.6 ? 'text-orange-400' :
    strictness >= 0.4 ? 'text-yellow-400' :
    strictness >= 0.2 ? 'text-green-400' : 'text-emerald-400'

  return (
    <div className="flex flex-col gap-4 h-full p-4">
      <h2 className="text-lg font-bold text-gray-100">Control</h2>

      {/* New Chat button */}
      {hasConversation && !isRunning && (
        <button onClick={onNewChat} className="w-full py-2 px-3 rounded-lg text-sm font-medium bg-emerald-700 hover:bg-emerald-600 text-white transition-colors">
          Nuevo Chat
        </button>
      )}

      {/* Mode selector */}
      <div className="card">
        <div className="card-header">Modo</div>
        <div className="flex gap-2">
          <button
            onClick={() => onModeChange('fast')}
            className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
              mode === 'fast'
                ? 'bg-indigo-600 text-white'
                : 'bg-dark-700 text-dark-300 hover:bg-dark-600'
            }`}
          >
            Rapido
          </button>
          <button
            onClick={() => onModeChange('deep')}
            className={`flex-1 py-2 px-3 rounded-lg text-sm font-medium transition-colors ${
              mode === 'deep'
                ? 'bg-purple-600 text-white'
                : 'bg-dark-700 text-dark-300 hover:bg-dark-600'
            }`}
          >
            Profundo
          </button>
        </div>
      </div>

      {/* Arbiter selector */}
      {selectedModels.length >= 2 && (
        <div className="card">
          <div className="card-header">Consejero Maestro</div>
          <select
            value={arbiterModel || ''}
            onChange={(e) => onArbiterChange(e.target.value || null)}
            disabled={isRunning}
            className="w-full bg-dark-700 border border-dark-500 rounded-lg p-2 text-sm text-gray-200 focus:outline-none focus:border-indigo-500"
          >
            {selectedModels.map((m) => (
              <option key={m} value={m}>{getNickname(m)} ({m})</option>
            ))}
          </select>
          <p className="text-xs text-dark-400 mt-1.5">
            Este modelo juzga al resto y elige la mejor respuesta.
          </p>
        </div>
      )}

      {/* Strictness slider */}
      <div className="card">
        <div className="card-header">
          Dureza
          <span className={`ml-auto text-xs font-mono ${strictnessColor}`}>
            {strictnessLabel}
          </span>
        </div>
        <input
          type="range"
          min="0"
          max="1"
          step="0.05"
          value={strictness}
          onChange={(e) => onStrictnessChange(parseFloat(e.target.value))}
          disabled={isRunning}
          className="w-full accent-indigo-500 h-2 bg-dark-700 rounded-full cursor-pointer"
        />
        <div className="flex justify-between text-xs text-dark-500 mt-1">
          <span>Blandito</span>
          <span>Despiadado</span>
        </div>
        <p className="text-xs text-dark-400 mt-1.5">
          A mayor dureza, mas facil que una IA sea eliminada.
        </p>
      </div>

      {/* Model selection */}
      <div className="card flex-1 overflow-y-auto">
        <div className="card-header">Modelos</div>
        {models.length === 0 ? (
          <p className="text-sm text-dark-400">Cargando modelos...</p>
        ) : (
          <div className="space-y-2">
            {models.map((m) => {
              const isLocal = localModels.includes(m.name)
              const isSelected = selectedModels.includes(m.name)
              const nickname = getNickname(m.name)
              return (
                <label
                  key={m.name}
                  className={`flex items-start gap-3 p-2 rounded-lg cursor-pointer transition-colors ${
                    isSelected ? 'bg-dark-700' : 'hover:bg-dark-700/50'
                  } ${!isLocal ? 'opacity-50' : ''}`}
                >
                  <input
                    type="checkbox"
                    checked={isSelected}
                    disabled={!isLocal || isRunning}
                    onChange={() => onToggleModel(m.name)}
                    className="mt-1 rounded border-dark-500 bg-dark-700 text-indigo-500 focus:ring-indigo-500"
                  />
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-sm font-bold text-indigo-300">{nickname}</span>
                      <span className="text-xs text-dark-400 truncate">{m.name}</span>
                      {!isLocal && (
                        <span className="badge bg-dark-600 text-dark-300">no instalado</span>
                      )}
                      <span className={`badge ${
                        m.tier === 'light' ? 'bg-green-900/30 text-green-400'
                        : m.tier === 'medium' ? 'bg-yellow-900/30 text-yellow-400'
                        : m.tier === 'heavy' ? 'bg-orange-900/30 text-orange-400'
                        : 'bg-red-900/30 text-red-400'
                      }`}>
                        {m.tier}
                      </span>
                    </div>
                    <div className="text-xs text-dark-400 mt-0.5">
                      ~{m.size_gb} GB | RAM ~{m.ram_estimate_gb} GB | VRAM ~{m.vram_estimate_gb} GB
                    </div>
                  </div>
                </label>
              )
            })}
          </div>
        )}
      </div>

      {/* Resource estimate */}
      {selectedModels.length > 0 && (
        <div className="card">
          <div className="card-header">Consumo estimado</div>
          <div className="text-sm text-dark-300">
            <div className="flex justify-between">
              <span>Modelos:</span>
              <span>{selectedModels.length}</span>
            </div>
            <div className="flex justify-between">
              <span>RAM est.:</span>
              <span>
                ~{models
                  .filter(m => selectedModels.includes(m.name))
                  .reduce((s, m) => s + m.ram_estimate_gb, 0)
                  .toFixed(1)} GB
              </span>
            </div>
            <div className="flex justify-between">
              <span>VRAM est.:</span>
              <span>
                ~{models
                  .filter(m => selectedModels.includes(m.name))
                  .reduce((s, m) => s + m.vram_estimate_gb, 0)
                  .toFixed(1)} GB
              </span>
            </div>
          </div>
        </div>
      )}

      {/* Cancel */}
      {isRunning && (
        <button onClick={onCancel} className="btn-danger w-full">
          Cancelar
        </button>
      )}
    </div>
  )
}

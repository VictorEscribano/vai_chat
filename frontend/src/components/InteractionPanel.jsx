import React, { useRef, useEffect, useState } from 'react'
import ReactMarkdown from 'react-markdown'
import ConsensusDisplay from './ConsensusDisplay'
import CouncilRoom from './CouncilRoom'

function ModelCard({ name, status, tokens }) {
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [tokens])

  const statusConfig = {
    waiting: { cls: 'badge bg-dark-600 text-dark-300', label: 'Esperando' },
    loading: { cls: 'badge-loading badge', label: 'Generando...' },
    ok: { cls: 'badge-ok badge', label: 'Completado' },
    error: { cls: 'badge-error badge', label: 'Error' },
    killed: { cls: 'badge bg-red-900/70 text-red-300', label: 'ELIMINADO' },
  }

  const cfg = statusConfig[status] || statusConfig.waiting
  const isKilled = status === 'killed'

  return (
    <div className={`card flex flex-col transition-all ${isKilled ? 'opacity-40 border-red-800/50' : ''}`}>
      <div className="flex items-center justify-between mb-2">
        <span className={`text-sm font-semibold ${isKilled ? 'text-red-400 line-through' : 'text-gray-200'}`}>
          {name}
        </span>
        <span className={cfg.cls}>{cfg.label}</span>
      </div>
      <div
        ref={scrollRef}
        className="flex-1 overflow-y-auto text-sm text-gray-300 bg-dark-900/50 rounded-lg p-3 min-h-[100px] max-h-[250px] prose prose-invert prose-sm max-w-none"
      >
        {tokens ? (
          <ReactMarkdown>{tokens}</ReactMarkdown>
        ) : (
          <span className="text-dark-500 italic">
            {status === 'loading' ? 'Generando respuesta...' :
             isKilled ? 'Este modelo ha sido eliminado del debate.' :
             'Sin respuesta aun'}
          </span>
        )}
      </div>
    </div>
  )
}

function ConversationThread({ conversation }) {
  const scrollRef = useRef(null)

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight
    }
  }, [conversation.length])

  if (conversation.length === 0) return null

  return (
    <div ref={scrollRef} className="card max-h-[250px] overflow-y-auto space-y-3 mb-3">
      <div className="card-header text-dark-400">Conversacion</div>
      {conversation.map((msg, i) => (
        <div key={i} className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}>
          <div className={`max-w-[85%] rounded-lg p-3 text-sm ${
            msg.role === 'user'
              ? 'bg-indigo-900/30 text-indigo-200 border border-indigo-800/30'
              : 'bg-dark-700 text-gray-200 border border-dark-600'
          }`}>
            <div className="prose prose-invert prose-sm max-w-none">
              <ReactMarkdown>{msg.content}</ReactMarkdown>
            </div>
          </div>
        </div>
      ))}
    </div>
  )
}

export default function InteractionPanel({
  prompt,
  onPromptChange,
  onExecute,
  onCancel,
  selectedModels,
  modelTokens,
  modelStatus,
  phase,
  connected,
  result,
  conversation,
  debateRound,
  convergenceScore,
  debateStatus,
  onRespuestaYa,
  killedModels,
  roundTokensHistory,
}) {
  const [viewMode, setViewMode] = useState('chat')
  const isRunning = phase === 'streaming' || phase === 'consensus'
  const canExecute = connected && selectedModels.length >= 2 && prompt.trim().length > 0 && !isRunning

  return (
    <div className="flex flex-col h-full p-4">
      {/* Fixed header with tabs */}
      <div className="flex items-center justify-between shrink-0 mb-3">
        <h2 className="text-lg font-bold text-gray-100">Interaccion</h2>
        <div className="flex gap-1 bg-dark-700 rounded-lg p-0.5">
          <button
            className={`text-xs font-medium px-3 py-1 rounded-md transition-colors ${
              viewMode === 'chat'
                ? 'bg-indigo-600 text-white'
                : 'text-dark-300 hover:text-gray-200'
            }`}
            onClick={() => setViewMode('chat')}
          >
            Chat
          </button>
          <button
            className={`text-xs font-medium px-3 py-1 rounded-md transition-colors ${
              viewMode === 'consejo'
                ? 'bg-indigo-600 text-white'
                : 'text-dark-300 hover:text-gray-200'
            }`}
            onClick={() => setViewMode('consejo')}
          >
            Consejo
          </button>
        </div>
      </div>

      {/* Scrollable content area — this is the single scroll container */}
      <div className="flex-1 min-h-0 overflow-y-auto space-y-3">

        {/* Conversation thread */}
        <ConversationThread conversation={conversation} />

        {/* Consensus result — prominent, in center */}
        {result && (
          <ConsensusDisplay result={result} />
        )}

        {/* Input */}
        <div className="card shrink-0">
          <textarea
            className="input-field min-h-[80px]"
            placeholder="Escribe tu propuesta o pregunta aqui..."
            value={prompt}
            onChange={(e) => onPromptChange(e.target.value)}
            disabled={isRunning}
            rows={3}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && !e.shiftKey && canExecute) {
                e.preventDefault()
                onExecute()
              }
            }}
          />
          <div className="flex items-center justify-between mt-3">
            <div className="text-xs text-dark-400">
              {connected ? (
                <span className="text-green-400">Conectado</span>
              ) : (
                <span className="text-red-400">Desconectado</span>
              )}
              {selectedModels.length > 0 && (
                <span className="ml-2">{selectedModels.length} modelo(s)</span>
              )}
            </div>
            {isRunning ? (
              <button
                className="btn-danger"
                onClick={onCancel}
              >
                Parar
              </button>
            ) : (
              <button
                className="btn-primary"
                onClick={onExecute}
                disabled={!canExecute}
              >
                Ejecutar Consenso
              </button>
            )}
          </div>
          {selectedModels.length < 2 && !isRunning && (
            <p className="text-xs text-yellow-400 mt-2">
              Selecciona al menos 2 modelos para generar consenso.
            </p>
          )}
        </div>

        {/* Debate round indicator + RESPUESTA YA */}
        {debateRound > 0 && phase !== 'done' && (
          <div className="card bg-amber-900/15 border-amber-800/40">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-2">
                  <div className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />
                  <span className="text-sm font-semibold text-amber-300">
                    Ronda {debateRound}
                  </span>
                </div>
                {convergenceScore !== null && (
                  <div className="flex items-center gap-1.5">
                    <span className="text-xs text-dark-400">Convergencia:</span>
                    <span className={`text-xs font-mono font-semibold ${
                      convergenceScore >= 0.75 ? 'text-green-400' :
                      convergenceScore >= 0.5 ? 'text-yellow-400' : 'text-red-400'
                    }`}>
                      {Math.round(convergenceScore * 100)}%
                    </span>
                  </div>
                )}
              </div>
              {(phase === 'streaming' && debateRound >= 1) && (
                <button
                  onClick={onRespuestaYa}
                  className="respuesta-ya-btn"
                >
                  RESPUESTA YA
                </button>
              )}
            </div>
            {debateStatus === 'debating' && (
              <p className="text-xs text-amber-400/60 mt-2">
                Los modelos estan debatiendo. Pulsa "RESPUESTA YA" para forzar el consenso.
              </p>
            )}
            {debateStatus === 'converged' && (
              <p className="text-xs text-green-400/80 mt-2">
                Los modelos han convergido. Generando consenso final...
              </p>
            )}
            {debateStatus === 'forced_stop' && (
              <p className="text-xs text-amber-400/80 mt-2">
                Consenso forzado. Generando respuesta final...
              </p>
            )}
          </div>
        )}

        {/* Consensus phase indicator */}
        {phase === 'consensus' && (
          <div className="card bg-purple-900/20 border-purple-800/40">
            <div className="flex items-center gap-2 text-purple-300 text-sm">
              <svg className="animate-spin h-4 w-4" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" fill="none" />
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
              </svg>
              El arbitro esta sintetizando el consenso final...
            </div>
          </div>
        )}

        {/* Model cards or Council Room */}
        {viewMode === 'consejo' ? (
          <CouncilRoom
            modelTokens={modelTokens}
            modelStatus={modelStatus}
            debateRound={debateRound}
            convergenceScore={convergenceScore}
            killedModels={killedModels || []}
            roundTokensHistory={roundTokensHistory || {}}
          />
        ) : (
          Object.keys(modelTokens).length > 0 ? (
            Object.entries(modelTokens).map(([model, tokens]) => (
              <ModelCard
                key={model}
                name={model}
                status={modelStatus[model] || 'waiting'}
                tokens={tokens}
              />
            ))
          ) : (
            phase === 'idle' && !result && (
              <div className="flex items-center justify-center h-32 text-dark-500 text-sm">
                Las respuestas de cada modelo apareceran aqui.
              </div>
            )
          )
        )}

      </div>
    </div>
  )
}

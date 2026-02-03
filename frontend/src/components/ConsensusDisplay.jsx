import React from 'react'
import ReactMarkdown from 'react-markdown'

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

export default function ConsensusDisplay({ result }) {
  if (!result) return null

  return (
    <div className="consensus-display mb-4">
      {/* Glowing header */}
      <div className="flex items-center gap-3 mb-4">
        <div className="relative">
          <div className="w-3 h-3 rounded-full bg-indigo-400 animate-pulse" />
          <div className="absolute inset-0 w-3 h-3 rounded-full bg-indigo-400 animate-ping opacity-30" />
        </div>
        <h3 className="text-xl font-bold text-indigo-200 tracking-wide">
          Consenso Alcanzado
        </h3>
        {result.debate_rounds > 1 && (
          <span className="badge bg-purple-900/50 text-purple-300">
            {result.debate_rounds} rondas
          </span>
        )}
      </div>

      {/* Final response — large and prominent */}
      <div className="bg-dark-900/40 rounded-xl p-5 mb-4 border border-indigo-800/30">
        <div className="prose prose-invert prose-base max-w-none text-gray-100 leading-relaxed">
          <ReactMarkdown>{result.final_response}</ReactMarkdown>
        </div>
      </div>

      {/* Analysis section */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-4">
        {/* Common ideas */}
        {result.common_ideas?.length > 0 && (
          <div className="bg-green-900/10 rounded-lg p-3 border border-green-900/20">
            <h4 className="text-xs font-semibold text-green-400 mb-2 uppercase tracking-wider">
              Ideas comunes
            </h4>
            <ul className="space-y-1">
              {result.common_ideas.map((idea, i) => (
                <li key={i} className="text-sm text-dark-200 flex items-start gap-2">
                  <span className="text-green-500 mt-0.5 shrink-0">+</span>
                  {idea}
                </li>
              ))}
            </ul>
          </div>
        )}

        {/* Contradictions */}
        {result.contradictions?.length > 0 && (
          <div className="bg-red-900/10 rounded-lg p-3 border border-red-900/20">
            <h4 className="text-xs font-semibold text-red-400 mb-2 uppercase tracking-wider">
              Diferencias clave
            </h4>
            <ul className="space-y-1">
              {result.contradictions.map((c, i) => (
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
      <div>
        <h4 className="text-xs font-semibold text-dark-400 mb-2 uppercase tracking-wider">
          Pesos por modelo
        </h4>
        <div className="flex flex-wrap gap-2">
          {result.votes?.map((v) => (
            <WeightBadge key={v.model} vote={v} />
          ))}
        </div>
      </div>

      {/* Killed models info */}
      {result.killed_models?.length > 0 && (
        <div className="mt-3 bg-red-900/10 rounded-lg p-3 border border-red-900/20">
          <h4 className="text-xs font-semibold text-red-400 mb-1 uppercase tracking-wider">
            Modelos eliminados
          </h4>
          {result.killed_models.map((km, i) => (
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
  )
}

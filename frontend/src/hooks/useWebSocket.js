import { useRef, useCallback, useEffect, useState } from 'react'

export function useConsensusSocket() {
  const wsRef = useRef(null)
  const [connected, setConnected] = useState(false)
  const [modelTokens, setModelTokens] = useState({})
  const [modelStatus, setModelStatus] = useState({})
  const [phase, setPhase] = useState('idle')
  const [result, setResult] = useState(null)
  const [error, setError] = useState(null)
  const [debateRound, setDebateRound] = useState(0)
  const [convergenceScore, setConvergenceScore] = useState(null)
  const [debateStatus, setDebateStatus] = useState(null)
  const [killedModels, setKilledModels] = useState([])
  const [roundTokensHistory, setRoundTokensHistory] = useState({})
  const tokensCacheRef = useRef({})

  const connect = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) return

    const protocol = window.location.protocol === 'https:' ? 'wss:' : 'ws:'
    const host = window.location.host
    const ws = new WebSocket(`${protocol}//${host}/api/consensus/ws/stream`)

    ws.onopen = () => setConnected(true)
    ws.onclose = () => {
      setConnected(false)
      setTimeout(connect, 2000)
    }
    ws.onerror = () => setConnected(false)

    ws.onmessage = (event) => {
      const data = JSON.parse(event.data)

      switch (data.type) {
        case 'start':
          setPhase('streaming')
          setResult(null)
          setError(null)
          setDebateRound(0)
          setConvergenceScore(null)
          setDebateStatus(null)
          setKilledModels([])
          setRoundTokensHistory({})
          tokensCacheRef.current = {}
          setModelTokens(Object.fromEntries(data.models.map(m => [m, ''])))
          setModelStatus(Object.fromEntries(data.models.map(m => [m, 'waiting'])))
          break

        case 'debate_round_start':
          setDebateRound(data.round)
          setDebateStatus('debating')
          if (data.round > 1) {
            // Snapshot current tokens before resetting
            const snapshot = { ...tokensCacheRef.current }
            setRoundTokensHistory(prev => ({ ...prev, [data.round - 1]: snapshot }))
            // Reset tokens for new round
            tokensCacheRef.current = {}
            setModelTokens(Object.fromEntries(data.models.map(m => [m, ''])))
            setModelStatus(Object.fromEntries(data.models.map(m => [m, 'waiting'])))
          }
          break

        case 'debate_round_end':
          break

        case 'convergence_check':
          setConvergenceScore(data.score)
          break

        case 'debate_status':
          setDebateStatus(data.status)
          break

        case 'model_killed':
          setKilledModels(prev => [...prev, data])
          setModelStatus(prev => ({ ...prev, [data.model]: 'killed' }))
          if (data.replacement) {
            setModelTokens(prev => ({ ...prev, [data.replacement]: '' }))
            setModelStatus(prev => ({ ...prev, [data.replacement]: 'waiting' }))
          }
          break

        case 'token':
          setModelTokens(prev => {
            const updated = { ...prev, [data.model]: (prev[data.model] || '') + data.token }
            tokensCacheRef.current = updated
            return updated
          })
          break

        case 'model_status':
          setModelStatus(prev => ({ ...prev, [data.model]: data.status }))
          break

        case 'phase':
          setPhase(data.phase)
          break

        case 'result':
          setPhase('done')
          setResult(data.data)
          break

        case 'cancelled':
          setPhase('idle')
          break

        case 'error':
          setError(data.error)
          setPhase('error')
          break
      }
    }

    wsRef.current = ws
  }, [])

  useEffect(() => {
    connect()
    return () => wsRef.current?.close()
  }, [connect])

  const execute = useCallback((prompt, models, mode, conversationHistory = [], arbiterModel = null, strictness = 0.5) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({
        action: 'execute',
        prompt,
        models,
        mode,
        conversation_history: conversationHistory,
        arbiter_model: arbiterModel,
        strictness,
      }))
    }
  }, [])

  const cancel = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'cancel' }))
    }
  }, [])

  const sendRespuestaYa = useCallback(() => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'respuesta_ya' }))
    }
  }, [])

  const sendKillModel = useCallback((model) => {
    if (wsRef.current?.readyState === WebSocket.OPEN) {
      wsRef.current.send(JSON.stringify({ action: 'kill_model', model }))
    }
  }, [])

  const reset = useCallback(() => {
    setModelTokens({})
    setModelStatus({})
    setPhase('idle')
    setResult(null)
    setError(null)
    setDebateRound(0)
    setConvergenceScore(null)
    setDebateStatus(null)
    setKilledModels([])
    setRoundTokensHistory({})
    tokensCacheRef.current = {}
  }, [])

  return {
    connected,
    modelTokens,
    modelStatus,
    phase,
    result,
    error,
    debateRound,
    convergenceScore,
    debateStatus,
    killedModels,
    roundTokensHistory,
    execute,
    cancel,
    sendRespuestaYa,
    sendKillModel,
    reset,
  }
}

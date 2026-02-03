import React, { useState, useCallback, useEffect, useRef } from 'react'
import SystemBar from './components/SystemBar'
import ControlPanel from './components/ControlPanel'
import InteractionPanel from './components/InteractionPanel'
import ResultPanel from './components/ResultPanel'
import ResizableLayout from './components/ResizableLayout'
import SkyrimBanner from './components/SkyrimBanner'
import HistoryModal from './components/HistoryModal'
import { useHardware, useModels, useHistory } from './hooks/useHardware'
import { useConsensusSocket } from './hooks/useWebSocket'
import { useSound } from './hooks/useSound'

export default function App() {
  const { hardware } = useHardware(4000)
  const { recommended, local, refresh: refreshModels } = useModels()
  const { history, refresh: refreshHistory } = useHistory()
  const ws = useConsensusSocket()
  const { play: playSound } = useSound()

  const [selectedModels, setSelectedModels] = useState([])
  const [mode, setMode] = useState('fast')
  const [prompt, setPrompt] = useState('')
  const [conversation, setConversation] = useState([])
  const [historyModal, setHistoryModal] = useState(null)
  const [arbiterModel, setArbiterModel] = useState(null)
  const [strictness, setStrictness] = useState(0.5)

  const prevKillCount = useRef(0)

  // Auto-select first local models on load
  useEffect(() => {
    if (local.length >= 2 && selectedModels.length === 0) {
      setSelectedModels(local.slice(0, Math.min(3, local.length)))
    }
  }, [local])

  // When consensus completes: play sound, update conversation, refresh history
  useEffect(() => {
    if (ws.phase === 'done' && ws.result) {
      playSound('halo_consensus.mp3', { volume: 0.6, duration: 9000 })
      setConversation(prev => [...prev, { role: 'assistant', content: ws.result.final_response }])
      refreshHistory()
    }
  }, [ws.phase, ws.result, refreshHistory, playSound])

  // Play skyrim sound on new kill
  useEffect(() => {
    if (ws.killedModels.length > prevKillCount.current) {
      playSound('skyrim_kill.mp3', { volume: 0.8 })
    }
    prevKillCount.current = ws.killedModels.length
  }, [ws.killedModels.length, playSound])

  const toggleModel = useCallback((name) => {
    setSelectedModels((prev) =>
      prev.includes(name) ? prev.filter((m) => m !== name) : [...prev, name]
    )
  }, [])

  const handleExecute = useCallback(() => {
    if (selectedModels.length < 2 || !prompt.trim()) return
    setHistoryModal(null)
    const newConversation = [...conversation, { role: 'user', content: prompt }]
    setConversation(newConversation)
    ws.execute(prompt, selectedModels, mode, conversation, arbiterModel, strictness)
    setPrompt('')
  }, [selectedModels, prompt, mode, ws, conversation, arbiterModel, strictness])

  const handleNewChat = useCallback(() => {
    setConversation([])
    setPrompt('')
    setHistoryModal(null)
    ws.reset()
  }, [ws])

  const handleHistoryClick = useCallback(async (id) => {
    try {
      const res = await fetch(`/api/consensus/history/${id}`)
      if (res.ok) {
        const data = await res.json()
        setHistoryModal(data)
      }
    } catch {
      // ignore
    }
  }, [])

  const handleDeleteHistory = useCallback(async (id) => {
    try {
      const res = await fetch(`/api/consensus/history/${id}`, { method: 'DELETE' })
      if (res.ok) {
        setHistoryModal(null)
        refreshHistory()
      }
    } catch {
      // ignore
    }
  }, [refreshHistory])

  return (
    <div className="h-screen flex flex-col overflow-hidden">
      {/* System bar */}
      <SystemBar hardware={hardware} />

      {/* Skyrim kill banner */}
      <SkyrimBanner kills={ws.killedModels} />

      {/* Main content — resizable 3-column layout */}
      <ResizableLayout
        left={
          <ControlPanel
            models={recommended}
            localModels={local}
            selectedModels={selectedModels}
            onToggleModel={toggleModel}
            mode={mode}
            onModeChange={setMode}
            onCancel={ws.cancel}
            onNewChat={handleNewChat}
            hasConversation={conversation.length > 0}
            phase={ws.phase}
            arbiterModel={arbiterModel}
            onArbiterChange={setArbiterModel}
            strictness={strictness}
            onStrictnessChange={setStrictness}
          />
        }
        center={
          <InteractionPanel
            prompt={prompt}
            onPromptChange={setPrompt}
            onExecute={handleExecute}
            onCancel={ws.cancel}
            selectedModels={selectedModels}
            modelTokens={ws.modelTokens}
            modelStatus={ws.modelStatus}
            phase={ws.phase}
            connected={ws.connected}
            result={ws.result}
            conversation={conversation}
            debateRound={ws.debateRound}
            convergenceScore={ws.convergenceScore}
            debateStatus={ws.debateStatus}
            onRespuestaYa={ws.sendRespuestaYa}
            killedModels={ws.killedModels}
            roundTokensHistory={ws.roundTokensHistory}
          />
        }
        right={
          <ResultPanel
            history={history}
            onHistoryClick={handleHistoryClick}
            modelStatus={ws.modelStatus}
            onKillModel={ws.sendKillModel}
            phase={ws.phase}
          />
        }
      />

      {/* History detail modal */}
      {historyModal && (
        <HistoryModal
          data={historyModal}
          onClose={() => setHistoryModal(null)}
          onDelete={handleDeleteHistory}
        />
      )}
    </div>
  )
}

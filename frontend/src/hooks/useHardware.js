import { useState, useEffect, useCallback } from 'react'

export function useHardware(pollInterval = 5000) {
  const [hardware, setHardware] = useState(null)
  const [loading, setLoading] = useState(true)

  const fetch_ = useCallback(async () => {
    try {
      const res = await fetch('/api/system/hardware')
      if (res.ok) {
        setHardware(await res.json())
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    fetch_()
    const id = setInterval(fetch_, pollInterval)
    return () => clearInterval(id)
  }, [fetch_, pollInterval])

  return { hardware, loading }
}

export function useModels() {
  const [recommended, setRecommended] = useState([])
  const [local, setLocal] = useState([])
  const [loading, setLoading] = useState(true)

  const refresh = useCallback(async () => {
    try {
      const [recRes, locRes] = await Promise.all([
        fetch('/api/system/models/recommended'),
        fetch('/api/system/models/local'),
      ])
      if (recRes.ok) setRecommended(await recRes.json())
      if (locRes.ok) {
        const data = await locRes.json()
        setLocal(data.models || [])
      }
    } catch {
      // ignore
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { recommended, local, loading, refresh }
}

export function useHistory() {
  const [history, setHistory] = useState([])

  const refresh = useCallback(async () => {
    try {
      const res = await fetch('/api/consensus/history')
      if (res.ok) setHistory(await res.json())
    } catch {
      // ignore
    }
  }, [])

  useEffect(() => { refresh() }, [refresh])

  return { history, refresh }
}

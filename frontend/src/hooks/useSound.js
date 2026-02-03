import { useRef, useCallback } from 'react'

export function useSound() {
  const audioRefs = useRef({})

  const play = useCallback((soundName, options = {}) => {
    const { volume = 0.7, duration = null } = options

    if (!audioRefs.current[soundName]) {
      audioRefs.current[soundName] = new Audio(`/sounds/${soundName}`)
    }

    const audio = audioRefs.current[soundName]
    audio.volume = volume
    audio.currentTime = 0

    const playPromise = audio.play()
    if (playPromise) {
      playPromise.catch(() => {
        // Autoplay blocked by browser — ignore silently
      })
    }

    if (duration) {
      setTimeout(() => {
        audio.pause()
        audio.currentTime = 0
      }, duration)
    }

    return audio
  }, [])

  const stop = useCallback((soundName) => {
    const audio = audioRefs.current[soundName]
    if (audio) {
      audio.pause()
      audio.currentTime = 0
    }
  }, [])

  return { play, stop }
}

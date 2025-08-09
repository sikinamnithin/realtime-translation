'use client'

import { useState, useRef, useEffect } from 'react'
import { config } from './config'

interface Token {
  text: string
  is_final: boolean
  speaker?: string
  language?: string
  start_ms?: number
  end_ms?: number
}

export default function Home() {
  const [isRecording, setIsRecording] = useState(false)
  const [transcript, setTranscript] = useState<string>('')
  const [finalTokens, setFinalTokens] = useState<Token[]>([])
  const [nonFinalTokens, setNonFinalTokens] = useState<Token[]>([])
  const [error, setError] = useState<string>('')
  const [status, setStatus] = useState<string>('Ready to start')
  const [isTTSEnabled, setIsTTSEnabled] = useState(false)
  const [isPlayingTTS, setIsPlayingTTS] = useState(false)
  const [ttsQueue, setTtsQueue] = useState<string[]>([])
  const [isPausedForTTS, setIsPausedForTTS] = useState(false)
  const [endDelayMs, setEndDelayMs] = useState<number>(3000)
  const [sessionAudioUrl, setSessionAudioUrl] = useState<string | null>(null)
  const [sessionSavedPath, setSessionSavedPath] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [sessionHasMp3, setSessionHasMp3] = useState<boolean>(false)
  const [translationMode, setTranslationMode] = useState<'one_way' | 'two_way'>('two_way')
  const [languageA, setLanguageA] = useState<string>('en')
  const [languageB, setLanguageB] = useState<string>('es')
  const [sourceLanguages, setSourceLanguages] = useState<string>('en')
  const [targetLanguage, setTargetLanguage] = useState<string>('es')
  
  // State to accumulate complete translations by speaker and language
  const [translationBuffer, setTranslationBuffer] = useState<{[key: string]: string}>({})
  const [lastSentenceEndTime, setLastSentenceEndTime] = useState<{[key: string]: number}>({})
  
  // State for latency tracking
  const [latency, setLatency] = useState<number>(0)
  const [lastLatencyUpdate, setLastLatencyUpdate] = useState<number>(0)
  const [latencyHistory, setLatencyHistory] = useState<number[]>([])
  
  const mediaRecorderRef = useRef<MediaRecorder | null>(null)
  const websocketRef = useRef<WebSocket | null>(null)
  const audioContextRef = useRef<AudioContext | null>(null)
  const processorRef = useRef<ScriptProcessorNode | null>(null)
  const sourceNodeRef = useRef<MediaStreamAudioSourceNode | null>(null)
  const mediaStreamRef = useRef<MediaStream | null>(null)
  const translationBufferRef = useRef<{ [key: string]: string }>({})
  const endDelayTimerRef = useRef<number | null>(null)
  const currentAudioRef = useRef<HTMLAudioElement | null>(null)
  const recordedChunksRef = useRef<Blob[]>([])
  
  
  // Ref to track when audio was sent
  const lastAudioSentTime = useRef<number>(0)

  const API_KEY = config.SONIOX_API_KEY
  const formatMmSs = (ms: number): string => {
    const totalSeconds = Math.max(0, Math.floor(ms / 1000))
    const minutes = Math.floor(totalSeconds / 60)
    const seconds = totalSeconds % 60
    const mm = String(minutes).padStart(2, '0')
    const ss = String(seconds).padStart(2, '0')
    return `${mm}:${ss}`
  }

  const getSpeakerDisplay = (speakerId?: string): string => {
    return (speakerId ?? '') === '1' ? 'Doctor' : 'Patient'
  }

  const WEBSOCKET_URL = config.SONIOX_WEBSOCKET_URL

  const languages: { code: string; name: string }[] = [
    { code: 'af', name: 'Afrikaans' },
    { code: 'sq', name: 'Albanian' },
    { code: 'ar', name: 'Arabic' },
    { code: 'az', name: 'Azerbaijani' },
    { code: 'eu', name: 'Basque' },
    { code: 'be', name: 'Belarusian' },
    { code: 'bn', name: 'Bengali' },
    { code: 'bs', name: 'Bosnian' },
    { code: 'bg', name: 'Bulgarian' },
    { code: 'ca', name: 'Catalan' },
    { code: 'zh', name: 'Chinese' },
    { code: 'hr', name: 'Croatian' },
    { code: 'cs', name: 'Czech' },
    { code: 'da', name: 'Danish' },
    { code: 'nl', name: 'Dutch' },
    { code: 'en', name: 'English' },
    { code: 'et', name: 'Estonian' },
    { code: 'fi', name: 'Finnish' },
    { code: 'fr', name: 'French' },
    { code: 'gl', name: 'Galician' },
    { code: 'de', name: 'German' },
    { code: 'el', name: 'Greek' },
    { code: 'gu', name: 'Gujarati' },
    { code: 'he', name: 'Hebrew' },
    { code: 'hi', name: 'Hindi' },
    { code: 'hu', name: 'Hungarian' },
    { code: 'id', name: 'Indonesian' },
    { code: 'it', name: 'Italian' },
    { code: 'ja', name: 'Japanese' },
    { code: 'kn', name: 'Kannada' },
    { code: 'kk', name: 'Kazakh' },
    { code: 'ko', name: 'Korean' },
    { code: 'lv', name: 'Latvian' },
    { code: 'lt', name: 'Lithuanian' },
    { code: 'mk', name: 'Macedonian' },
    { code: 'ms', name: 'Malay' },
    { code: 'ml', name: 'Malayalam' },
    { code: 'mr', name: 'Marathi' },
    { code: 'no', name: 'Norwegian' },
    { code: 'fa', name: 'Persian' },
    { code: 'pl', name: 'Polish' },
    { code: 'pt', name: 'Portuguese' },
    { code: 'pa', name: 'Punjabi' },
    { code: 'ro', name: 'Romanian' },
    { code: 'ru', name: 'Russian' },
    { code: 'sr', name: 'Serbian' },
    { code: 'sk', name: 'Slovak' },
    { code: 'sl', name: 'Slovenian' },
    { code: 'es', name: 'Spanish' },
    { code: 'sw', name: 'Swahili' },
    { code: 'sv', name: 'Swedish' },
    { code: 'tl', name: 'Tagalog' },
    { code: 'ta', name: 'Tamil' },
    { code: 'te', name: 'Telugu' },
    { code: 'th', name: 'Thai' },
    { code: 'tr', name: 'Turkish' },
    { code: 'uk', name: 'Ukrainian' },
    { code: 'ur', name: 'Urdu' },
    { code: 'vi', name: 'Vietnamese' },
    { code: 'cy', name: 'Welsh' },
  ]

  const startRecording = async () => {
    try {
      setError('')
      setStatus('Requesting microphone access...')
      
      const stream = await navigator.mediaDevices.getUserMedia({ 
        audio: {
          sampleRate: 16000,
          channelCount: 1,
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        } 
      })
      mediaStreamRef.current = stream
      // reset prior download URL
      if (sessionAudioUrl) {
        try { URL.revokeObjectURL(sessionAudioUrl) } catch {}
        setSessionAudioUrl(null)
      }
      // start session media recorder
      const newId = `${Date.now()}`
      setSessionId(newId)
      setSessionHasMp3(false)
      setSessionSavedPath(null)
      startSessionMediaRecorder(stream)
      
      setStatus('Initializing WebSocket connection...')
      
      // Initialize WebSocket
      const ws = new WebSocket(WEBSOCKET_URL)
      websocketRef.current = ws
      
             ws.onopen = async () => {
         setStatus('Sending configuration...')
         // Send start request
             ws.send(JSON.stringify({
            api_key: API_KEY,
            audio_format: "pcm_s16le",
            sample_rate: 16000,
            num_channels: 1,
            model: "stt-rt-preview",
             language_hints: [languageA, languageB],
            enable_speaker_diarization: true,
              enable_endpoint_detection: true,
            translation:
              translationMode === 'two_way'
                ? {
                    type: 'two_way',
                    language_a: languageA,
                    language_b: languageB,
                  }
                : {
                    type: 'one_way',
                    target_language: targetLanguage,
                     source_languages: [sourceLanguages],
                  },
          }))
         
         setStatus('Starting audio recording...')
         await startAudioProcessing(stream, ws)
       }
      
      ws.onmessage = (event) => {
        try {
          const response = JSON.parse(event.data)
          
          if (response.error_code) {
            setError(`Error: ${response.error_code} - ${response.error_message}`)
            stopRecording()
            return
          }
          
          const newNonFinalTokens: Token[] = []
          let messageHasText = false
          let encounteredEndpoint = false
          let endpointSpeaker: string | undefined = undefined
          
                                for (const token of response.tokens || []) {
            if (token.text) {
               messageHasText = true
               // Calculate latency when we receive any token
               const currentTime = Date.now()
               const audioLatency = currentTime - lastAudioSentTime.current
               
               // Update latency (average of last few measurements)
               if (audioLatency > 0 && audioLatency < 10000) { // Sanity check: less than 10 seconds
                 setLatency(prev => {
                   const newLatency = Math.round((prev + audioLatency) / 2)
                   setLastLatencyUpdate(currentTime)
                   return newLatency
                 })
                 
                 // Add to latency history (keep last 20 measurements)
                 setLatencyHistory(prev => {
                   const newHistory = [...prev, audioLatency]
                   return newHistory.slice(-20)
                 })
               }
               
               // Create a properly typed token with all properties
              // Special handling for endpoint token
              if (token.text === '<end>' && token.is_final) {
                encounteredEndpoint = true
                endpointSpeaker = token.speaker
                continue
              }

              const processedToken: Token = {
                 text: token.text,
                 is_final: token.is_final,
                 speaker: token.speaker,
                 language: token.language,
                 start_ms: token.start_ms,
                 end_ms: token.end_ms
               }
               
                if (token.is_final) {
                  setFinalTokens(prev => [...prev, processedToken])
                  // Add translated text to buffer based on configured translation mode
                  const tokenLang = token.language
                  const shouldQueue = translationMode === 'two_way'
                    ? (tokenLang && tokenLang !== languageA)
                    : (tokenLang && tokenLang === targetLanguage)
                  if (shouldQueue && tokenLang) {
                    const bufferKey = `${token.speaker || 'unknown'}_${tokenLang}`
                    accumulateTranslation(bufferKey, token.text, tokenLang)
                  }
                } else {
                 newNonFinalTokens.push(processedToken)
               }
             }
           }
          
          setNonFinalTokens(newNonFinalTokens)
          // If endpoint was detected for a speaker, start delay then pause+flush
          if (encounteredEndpoint && isRecording && !isPausedForTTS) {
            if (endDelayTimerRef.current !== null) {
              clearTimeout(endDelayTimerRef.current)
              endDelayTimerRef.current = null
            }
            endDelayTimerRef.current = window.setTimeout(() => {
              endDelayTimerRef.current = null
              pauseMicrophone()
              flushSpeakerTranslationsToQueue(endpointSpeaker)
            }, endDelayMs)
          }
          // Cancel pending end-delay if new text arrives before it fires
          if (messageHasText && endDelayTimerRef.current !== null) {
            clearTimeout(endDelayTimerRef.current)
            endDelayTimerRef.current = null
          }
          
          if (response.finished) {
            setStatus('Transcription complete')
            stopRecording()
          }
        } catch (e) {
          console.error('Error parsing WebSocket message:', e)
        }
      }
      
      ws.onerror = (error) => {
        setError('WebSocket error occurred')
        console.error('WebSocket error:', error)
        stopRecording()
      }
      
      ws.onclose = () => {
        setStatus('WebSocket connection closed')
      }
      
    } catch (err) {
      setError('Failed to access microphone: ' + (err as Error).message)
      setStatus('Error occurred')
    }
  }

  const resetSession = () => {
    try {
      // Cancel end-delay timer
      if (endDelayTimerRef.current !== null) {
        clearTimeout(endDelayTimerRef.current)
        endDelayTimerRef.current = null
      }
      // Stop any playing TTS
      if (currentAudioRef.current) {
        try { currentAudioRef.current.pause() } catch {}
        try { URL.revokeObjectURL(currentAudioRef.current.src) } catch {}
        currentAudioRef.current = null
      }
      setIsPlayingTTS(false)
      // Stop audio processing
      if (processorRef.current) {
        try { processorRef.current.disconnect() } catch {}
        processorRef.current = null
      }
      if (audioContextRef.current) {
        try { audioContextRef.current.close() } catch {}
        audioContextRef.current = null
      }
      if (mediaStreamRef.current) {
        try { mediaStreamRef.current.getTracks().forEach((t) => t.stop()) } catch {}
        mediaStreamRef.current = null
      }
      // stop media recorder and finalize blob
      if (mediaRecorderRef.current) {
        try { mediaRecorderRef.current.stop() } catch {}
      }
      // Close WebSocket without sending remaining buffers to TTS
      if (websocketRef.current) {
        try {
          if (websocketRef.current.readyState === WebSocket.OPEN) {
            websocketRef.current.send("")
          }
          websocketRef.current.close()
        } catch {}
        websocketRef.current = null
      }
      // Clear all state
      setIsRecording(false)
      setIsPausedForTTS(false)
      setFinalTokens([])
      setNonFinalTokens([])
      setTranscript('')
      setTranslationBuffer({})
      translationBufferRef.current = {}
      setTtsQueue([])
      setStatus('Ready to start')
    } catch {}
  }

  const startSessionMediaRecorder = (stream: MediaStream) => {
    try {
      recordedChunksRef.current = []
      let mimeType = ''
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) mimeType = 'audio/webm;codecs=opus'
      else if (MediaRecorder.isTypeSupported('audio/webm')) mimeType = 'audio/webm'
      const mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      mediaRecorderRef.current = mr
      mr.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size > 0) recordedChunksRef.current.push(e.data)
      }
      mr.onstop = async () => {
        try {
          if (recordedChunksRef.current.length > 0) {
            const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'audio/webm' })
            const url = URL.createObjectURL(blob)
            setSessionAudioUrl((prev) => {
              if (prev) try { URL.revokeObjectURL(prev) } catch {}
              return url
            })
            // push to server to persist and convert to mp3 if available
            try {
              const ab = await blob.arrayBuffer()
              const id = sessionId || `${Date.now()}`
              const resp = await fetch(`/api/session/upload?sessionId=${id}&format=mp3`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: ab
              })
              if (resp.ok) {
                const data = await resp.json()
                setSessionSavedPath(data.mp3Path || data.webmPath || null)
                setSessionHasMp3(Boolean(data.mp3Path))
              }
            } catch {}
          }
        } catch {}
      }
      mr.start(1000) // collect chunks every second
    } catch (e) {
      // ignore media recorder errors; transcript still works
    }
  }

  const startAudioProcessing = async (stream: MediaStream, ws: WebSocket) => {
    try {
      const audioContext = new AudioContext({ sampleRate: 16000 })
      audioContextRef.current = audioContext
      
      // Resume audio context if it's suspended (required in some browsers)
      if (audioContext.state === 'suspended') {
        await audioContext.resume()
      }
      
      const source = audioContext.createMediaStreamSource(stream)
      sourceNodeRef.current = source
      // Use 4096 as buffer size (power of 2 between 256 and 16384)
      const processor = audioContext.createScriptProcessor(4096, 1, 1)
      processorRef.current = processor
      
             processor.onaudioprocess = (event) => {
         if (ws.readyState === WebSocket.OPEN) {
           const inputData = event.inputBuffer.getChannelData(0)
           // Convert float32 to int16
             const int16Array = new Int16Array(inputData.length)
             for (let i = 0; i < inputData.length; i++) {
               const sample = inputData[i]
               int16Array[i] = Math.max(-32768, Math.min(32767, sample * 32767))
             }
           ws.send(int16Array.buffer)
           // Track when audio was sent
           lastAudioSentTime.current = Date.now()
            
         }
       }
      
      source.connect(processor)
      processor.connect(audioContext.destination)
      
      setIsRecording(true)
      setStatus('Recording... Speak now!')
      
    } catch (err) {
      setError('Failed to start audio processing: ' + (err as Error).message)
      setStatus('Error occurred')
    }
  }

  const stopRecording = () => {
    setIsRecording(false)
    setStatus('Stopping recording...')
    
    // Stop audio processing
    if (processorRef.current) {
      processorRef.current.disconnect()
      processorRef.current = null
    }
    
    if (audioContextRef.current) {
      audioContextRef.current.close()
      audioContextRef.current = null
    }
    sourceNodeRef.current = null
    mediaStreamRef.current = null
    
    // Close WebSocket
    if (websocketRef.current) {
      if (websocketRef.current.readyState === WebSocket.OPEN) {
        websocketRef.current.send("") // Signal end of stream
      }
      websocketRef.current.close()
      websocketRef.current = null
    }
    if (endDelayTimerRef.current !== null) {
      clearTimeout(endDelayTimerRef.current)
      endDelayTimerRef.current = null
    }
    
    // Process any remaining translations in buffer using ref snapshot to avoid races/duplicates
    const snapshot = { ...translationBufferRef.current }
    if (Object.keys(snapshot).length > 0) {
      Object.entries(snapshot).forEach(([key, text]) => {
        if ((text || '').trim()) {
          const language = key.split('_')[1] || 'en'
          addToTTSQueue(text, language)
        }
      })
    }
    translationBufferRef.current = {}
    setTranslationBuffer({})
    
    setStatus('Recording stopped')
  }

  const clearTranscript = () => {
    setFinalTokens([])
    setNonFinalTokens([])
    setTranscript('')
    setTranslationBuffer({})
    setLastSentenceEndTime({})
    setLatency(0)
    setLastLatencyUpdate(0)
    setLatencyHistory([])
  }
  
  // Accumulate translations per speaker-language (flush happens on silence timer)
  const accumulateTranslation = (bufferKey: string, text: string, _language: string) => {
    if (!isTTSEnabled) return
    setTranslationBuffer(prev => ({
      ...prev,
      [bufferKey]: (prev[bufferKey] || '') + text
    }))
  }

  // TTS Functions
  const pauseMicrophone = () => {
    try {
      if (endDelayTimerRef.current !== null) {
        clearTimeout(endDelayTimerRef.current)
        endDelayTimerRef.current = null
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        try { mediaRecorderRef.current.pause() } catch {}
      }
      if (processorRef.current) {
        processorRef.current.disconnect()
      }
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = false))
      }
      setIsPausedForTTS(true)
      setStatus('Paused for TTS playback')
    } catch {}
  }

  const resumeMicrophone = async () => {
    try {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = true))
      }
      if (audioContextRef.current && sourceNodeRef.current && processorRef.current) {
        // Reconnect the graph if needed
        try {
          sourceNodeRef.current.connect(processorRef.current)
          processorRef.current.connect(audioContextRef.current.destination)
        } catch {}
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
        try { mediaRecorderRef.current.resume() } catch {}
      }
      setIsPausedForTTS(false)
      setStatus('Recording... Speak now!')
    } catch {}
  }

  const speakText = async (text: string, language: string = 'en') => {
    if (!isTTSEnabled || !text.trim()) return
    return new Promise<void>(async (resolve, reject) => {
      try {
        setIsPlayingTTS(true)
        const voice = language.toLowerCase().startsWith('es') ? 'verse' : 'alloy'
        const response = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice, format: 'mp3' })
        })
        if (!response.ok || !response.body) {
          const text = await response.text().catch(() => '')
          throw new Error(`TTS API error: ${response.status}${text ? ' - ' + text : ''}`)
        }
        // Stream into a blob for playback
        const reader = response.body.getReader()
        const chunks: Uint8Array[] = []
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (value) chunks.push(value)
        }
        const audioBlob = new Blob(chunks, { type: 'audio/mpeg' })
        const audioUrl = URL.createObjectURL(audioBlob)
        const audio = new Audio(audioUrl)
        currentAudioRef.current = audio
        audio.onended = () => {
          setIsPlayingTTS(false)
          URL.revokeObjectURL(audioUrl)
          if (currentAudioRef.current === audio) currentAudioRef.current = null
          resolve()
        }
        audio.onpause = () => {
          // Ensure we don't leave paused mic state if the user pauses the audio
          setIsPlayingTTS(false)
          URL.revokeObjectURL(audioUrl)
          if (currentAudioRef.current === audio) currentAudioRef.current = null
          resolve()
        }
        await audio.play()
      } catch (err) {
        console.error('TTS Error:', err)
        setIsPlayingTTS(false)
        reject(err)
      }
    })
  }

  const addToTTSQueue = (text: string, language: string = 'en') => {
    if (isTTSEnabled && text.trim()) {
      setTtsQueue(prev => [...prev, `${language}:${text}`])
    }
  }

  const flushAllTranslationsToQueue = () => {
    setTranslationBuffer(prev => {
      Object.entries(prev).forEach(([key, text]) => {
        if (!text.trim()) return
        const language = key.split('_')[1] || 'en'
        addToTTSQueue(text, language)
      })
      return {}
    })
    // Immediately clear the ref snapshot as well to avoid double-enqueue on races
    translationBufferRef.current = {}
    setLastSentenceEndTime({})
  }

  const flushSpeakerTranslationsToQueue = (speakerId?: string) => {
    setTranslationBuffer(prev => {
      const newBuffer: { [key: string]: string } = { ...prev }
      const entries = Object.entries(prev)
      for (const [key, text] of entries) {
        if (!text.trim()) continue
        const [keySpeaker, lang] = key.split('_')
        if (!speakerId || keySpeaker === (speakerId || 'unknown')) {
          addToTTSQueue(text, lang || 'en')
          delete newBuffer[key]
        }
      }
      translationBufferRef.current = newBuffer
      return newBuffer
    })
    setLastSentenceEndTime(prev => {
      const next: { [key: string]: number } = { ...prev }
      if (speakerId) {
        Object.keys(next).forEach(k => {
          if (k.startsWith(`${speakerId}_`)) delete next[k]
        })
      } else {
        return {}
      }
      return next
    })
  }

  const processTTSQueue = async () => {
    if (ttsQueue.length > 0 && !isPlayingTTS) {
      const nextItem = ttsQueue[0]
      const [language, text] = nextItem.split(':', 2)
      
      setTtsQueue(prev => prev.slice(1))
      if (!isPausedForTTS) pauseMicrophone()
      // Prevent any pending end-delay from also triggering a flush during stop
      if (endDelayTimerRef.current !== null) {
        clearTimeout(endDelayTimerRef.current)
        endDelayTimerRef.current = null
      }
      try {
        await speakText(text, language)
      } finally {
        await resumeMicrophone()
      }
    }
  }

  // Process TTS queue when it changes
  useEffect(() => {
    processTTSQueue()
  }, [ttsQueue, isPlayingTTS])

  // Keep a ref to translationBuffer for timers
  useEffect(() => {
    translationBufferRef.current = translationBuffer
  }, [translationBuffer])

  // No timer refs needed

  // Removed polling-based silence flush in favor of STT-driven silence timer

  // Render transcript as conversation turns (new turn when speaker changes)
  useEffect(() => {
    let text = ''
    const allTokens = [...finalTokens, ...nonFinalTokens]
      .filter(t => t.text)
      .sort((a, b) => (a.start_ms || 0) - (b.start_ms || 0))

    type LangAgg = { tokens: Token[] }
    let currentSpeaker: string | undefined
    let currentLangMap: Map<string, LangAgg> = new Map()
    let hasTokensInTurn = false

    const flushTurn = () => {
      if (!hasTokensInTurn || !currentSpeaker) return
      if (text) text += '\n\n'
      text += `${getSpeakerDisplay(currentSpeaker)}: `
      currentLangMap.forEach((agg, language) => {
        if (!agg.tokens.length) return
        text += '\n'
        const startMs = Math.min(...agg.tokens.map(t => t.start_ms || 0))
        const endMs = Math.max(...agg.tokens.map(t => t.end_ms || 0))
        if (startMs > 0 && endMs > 0) {
          text += `[${language}] [${formatMmSs(startMs)}-${formatMmSs(endMs)}] `
        } else {
          text += `[${language}] `
        }
        text += agg.tokens.map(t => t.text).join('')
      })
      // reset
      currentLangMap = new Map()
      hasTokensInTurn = false
    }

    for (const token of allTokens) {
      const sp = token.speaker || 'unknown'
      const lg = token.language || 'unknown'
      if (currentSpeaker === undefined) {
        currentSpeaker = sp
      }
      if (sp !== currentSpeaker) {
        flushTurn()
        currentSpeaker = sp
      }
      if (!currentLangMap.has(lg)) currentLangMap.set(lg, { tokens: [] })
      currentLangMap.get(lg)!.tokens.push(token)
      hasTokensInTurn = true
    }

    flushTurn()
    setTranscript(text)
  }, [finalTokens, nonFinalTokens])

  return (
    <main className="min-h-screen p-8">
      <div className="max-w-4xl mx-auto">
        <h1 className="text-4xl font-bold text-center mb-8 text-gray-800">
          BRDS AI - Real-time Speech Recognition
        </h1>
        
        <div className="bg-white rounded-lg shadow-lg p-6 mb-6">
          <div className="flex items-center justify-between mb-4">
                         <div className="flex items-center space-x-4">
                <button
                  onClick={() => {
                    if (!isRecording) {
                      startRecording()
                    }
                  }}
                  disabled={isRecording}
                  className={`px-6 py-3 rounded-lg font-semibold transition-colors ${
                    isRecording
                      ? 'bg-gray-300 text-gray-600 cursor-not-allowed'
                      : 'bg-blue-500 hover:bg-blue-600 text-white'
                  }`}
                >
                  {isRecording ? 'Session Running' : 'Start Session'}
                </button>

                <button
                  onClick={resetSession}
                  className="px-4 py-3 bg-gray-500 hover:bg-gray-600 text-white rounded-lg font-semibold transition-colors"
                >
                  Reset Session
                </button>
               
                <div className="flex items-center space-x-2">
                 <label className="flex items-center space-x-2 text-sm text-gray-600">
                   <input
                     type="checkbox"
                     checked={isTTSEnabled}
                     onChange={(e) => setIsTTSEnabled(e.target.checked)}
                     className="rounded"
                   />
                   <span>TTS</span>
                 </label>
                  <div className="flex items-center space-x-2 text-sm text-gray-600">
                    <label className="flex items-center space-x-1">
                      <span>End delay (s):</span>
                      <input
                        type="number"
                        min={0}
                        step={0.5}
                        value={(endDelayMs / 1000).toString()}
                        onChange={(e) => setEndDelayMs(Math.max(0, Math.round((parseFloat(e.target.value || '0') || 0) * 1000)))}
                        className="w-20 px-2 py-1 border rounded"
                      />
                    </label>
                  </div>
                                   {isPlayingTTS && (
                    <div className="flex items-center space-x-1">
                      <div className="w-2 h-2 bg-green-500 rounded-full animate-pulse"></div>
                      <span className="text-xs text-green-600">Playing</span>
                    </div>
                  )}
                  {isPausedForTTS && (
                    <div className="flex items-center space-x-1">
                      <div className="w-2 h-2 bg-purple-500 rounded-full animate-pulse"></div>
                      <span className="text-xs text-purple-600">Mic Paused</span>
                    </div>
                  )}
                   {Object.keys(translationBuffer).length > 0 && (
                    <div className="flex items-center space-x-1">
                      <div className="w-2 h-2 bg-blue-500 rounded-full animate-pulse"></div>
                      <span className="text-xs text-blue-600">Accumulating ({Object.keys(translationBuffer).length})</span>
                    </div>
                  )}
                   {(sessionId && sessionHasMp3) ? (
                     <>
                       <audio
                         controls
                         src={`/api/session/download?sessionId=${sessionId}&format=mp3`}
                         className="ml-2"
                       />
                       <a
                         href={`/api/session/download?sessionId=${sessionId}&format=mp3`}
                         download={`session_${sessionId}.mp3`}
                         className="ml-2 text-xs text-indigo-600 underline"
                       >
                         Download MP3
                       </a>
                     </>
                   ) : (
                     sessionAudioUrl && (
                       <a
                         href={sessionAudioUrl}
                         download={`session_${Date.now()}.webm`}
                         className="ml-2 text-xs text-indigo-600 underline"
                       >
                         Download WEBM
                       </a>
                     )
                   )}
                   {sessionSavedPath && (
                     <span className="ml-2 text-xs text-gray-600">Saved: {sessionSavedPath}</span>
                   )}
               </div>
             </div>
            
                         <div className="text-sm text-gray-600">
               Status: {status}
               {latency > 0 && (
                 <span className={`ml-4 font-mono ${
                   latency < 500 ? 'text-green-600' : 
                   latency < 1000 ? 'text-yellow-600' : 
                   'text-red-600'
                 }`}>
                   Latency: {latency}ms
                   {latency < 500 && ' (Excellent)'}
                   {latency >= 500 && latency < 1000 && ' (Good)'}
                   {latency >= 1000 && ' (Slow)'}
                 </span>
               )}
               {latencyHistory.length > 0 && (
                 <div className="mt-2 text-xs text-gray-500">
                   Avg: {Math.round(latencyHistory.reduce((a, b) => a + b, 0) / latencyHistory.length)}ms | 
                   Min: {Math.min(...latencyHistory)}ms | 
                   Max: {Math.max(...latencyHistory)}ms | 
                   Samples: {latencyHistory.length}
                 </div>
               )}
             </div>
          </div>
          
          {error && (
            <div className="mb-4 p-4 bg-red-100 border border-red-400 text-red-700 rounded-lg">
              {error}
            </div>
          )}
          
          {/* Config controls */}
          <div className="mb-4 p-4 bg-gray-50 rounded-lg grid grid-cols-1 md:grid-cols-3 gap-3">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-1">Translation mode</label>
              <select
                value={translationMode}
                onChange={(e) => setTranslationMode(e.target.value as 'one_way' | 'two_way')}
                className="w-full px-3 py-2 border rounded"
              >
                <option value="two_way">Two-way</option>
                <option value="one_way">One-way</option>
              </select>
            </div>
            {translationMode === 'two_way' ? (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Language A</label>
                  <select
                    value={languageA}
                    onChange={(e) => setLanguageA(e.target.value)}
                    className="w-full px-3 py-2 border rounded"
                  >
                    {languages.map(l => (
                      <option key={l.code} value={l.code}>{l.name} ({l.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Language B</label>
                  <select
                    value={languageB}
                    onChange={(e) => setLanguageB(e.target.value)}
                    className="w-full px-3 py-2 border rounded"
                  >
                    {languages.map(l => (
                      <option key={l.code} value={l.code}>{l.name} ({l.code})</option>
                    ))}
                  </select>
                </div>
              </>
            ) : (
              <>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Source language</label>
                  <select
                    value={sourceLanguages}
                    onChange={(e) => setSourceLanguages(e.target.value)}
                    className="w-full px-3 py-2 border rounded"
                  >
                    {languages.map(l => (
                      <option key={l.code} value={l.code}>{l.name} ({l.code})</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-700 mb-1">Target language</label>
                  <select
                    value={targetLanguage}
                    onChange={(e) => setTargetLanguage(e.target.value)}
                    className="w-full px-3 py-2 border rounded"
                  >
                    {languages.map(l => (
                      <option key={l.code} value={l.code}>{l.name} ({l.code})</option>
                    ))}
                  </select>
                </div>
              </>
            )}
          </div>

          <div className="transcript-container">
            <div className="transcript-text">
              {transcript || 'Transcript will appear here...'}
            </div>
          </div>
          
          {/* Detailed token view with timestamps */}
          {(finalTokens.length > 0 || nonFinalTokens.length > 0) && (
            <div className="mt-4 p-4 bg-gray-50 rounded-lg">
              <h3 className="text-lg font-semibold mb-3">Detailed Token View:</h3>
              <div className="space-y-2 max-h-60 overflow-y-auto">
                {[...finalTokens, ...nonFinalTokens].map((token, index) => (
                  <div key={index} className={`p-2 rounded border-l-4 ${
                    token.is_final ? 'border-green-500 bg-green-50' : 'border-yellow-500 bg-yellow-50'
                  }`}>
                    <div className="flex items-center justify-between text-sm">
                      <span className="font-medium">
                        {`${getSpeakerDisplay(token.speaker)}`} 
                        {token.language && ` (${token.language})`}
                      </span>
                      <span className={`px-2 py-1 rounded text-xs ${
                        token.is_final ? 'bg-green-200 text-green-800' : 'bg-yellow-200 text-yellow-800'
                      }`}>
                        {token.is_final ? 'Final' : 'Interim'}
                      </span>
                    </div>
                    <div className="text-sm text-gray-600 mt-1">
                      {token.start_ms !== undefined && token.end_ms !== undefined && (
                        <span className="font-mono">
                          Time: {token.start_ms}ms - {token.end_ms}ms 
                          ({(token.end_ms - token.start_ms).toFixed(0)}ms duration)
                        </span>
                      )}
                    </div>
                    <div className="text-base mt-1">
                      "{token.text}"
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
        
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-2">Instructions:</h3>
                                    <ul className="text-sm text-gray-600 space-y-1">
                 <li>• Click "Start Recording" to begin speech recognition</li>
                 <li>• Speak clearly into your microphone</li>
              <li>• The app supports real-time translation (configure languages above)</li>
                 <li>• Speaker diarization will identify different speakers</li>
              <li>• Enable TTS to hear translated text spoken back; mic pauses during playback</li>
                 <li>• Real-time latency monitoring shows STT performance</li>
                 <li>• Click "Stop Recording" when finished</li>
               </ul>
        </div>
      </div>
    </main>
  )
} 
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
  const [isTTSEnabled, setIsTTSEnabled] = useState(true)
  const [isPlayingTTS, setIsPlayingTTS] = useState(false)
  const [ttsQueue, setTtsQueue] = useState<string[]>([])
  const [isPausedForTTS, setIsPausedForTTS] = useState(false)
  const [endDelayMs, setEndDelayMs] = useState<number>(3000)
  const [sessionAudioUrl, setSessionAudioUrl] = useState<string | null>(null)
  const [sessionSavedPath, setSessionSavedPath] = useState<string | null>(null)
  const [sessionId, setSessionId] = useState<string | null>(null)
  const [sessionHasMp3, setSessionHasMp3] = useState<boolean>(false)
  const [languageA, setLanguageA] = useState<string>('en')
  const [languageB, setLanguageB] = useState<string>('hi')
  const [lastTokenTime, setLastTokenTime] = useState<number>(0)
  
  // State to accumulate complete translations by speaker and language
  const [translationBuffer, setTranslationBuffer] = useState<{[key: string]: string}>({})
  
  // State for latency tracking
  const [latency, setLatency] = useState<number>(0)
  const [latencyHistory, setLatencyHistory] = useState<number[]>([])
  
  // Add state to track which language should trigger TTS (to prevent duplication)
  const [lastProcessedLanguage, setLastProcessedLanguage] = useState<string | null>(null)
  const [languageProcessingTimeout, setLanguageProcessingTimeout] = useState<number | null>(null)
  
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
  const silenceTimeoutRef = useRef<number | null>(null)
  
  // Ref to track when audio was sent
  const lastAudioSentTime = useRef<number>(0)
  const API_KEY = config.SONIOX_API_KEY
  const WEBSOCKET_URL = config.SONIOX_WEBSOCKET_URL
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
      
      // Reset prior download URL
      if (sessionAudioUrl) {
        try { URL.revokeObjectURL(sessionAudioUrl) } catch {}
        setSessionAudioUrl(null)
      }
      
      // Start session media recorder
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
        // Send start request with two-way translation
        ws.send(JSON.stringify({
          api_key: API_KEY,
          audio_format: "pcm_s16le",
          sample_rate: 16000,
          num_channels: 1,
          model: "stt-rt-preview",
          language_hints: [languageA, languageB],
          enable_speaker_diarization: true,
          enable_endpoint_detection: true,
          translation: {
            type: 'two_way',
            language_a: languageA,
            language_b: languageB,
          }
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
          
          for (const token of response.tokens || []) {
            if (token.text) {
              messageHasText = true
              // Calculate latency when we receive any token
              const currentTime = Date.now()
              setLastTokenTime(currentTime)
              const audioLatency = currentTime - lastAudioSentTime.current
              
              // Update latency (average of last few measurements)
              if (audioLatency > 0 && audioLatency < 10000) { // Sanity check: less than 10 seconds
                setLatency(prev => {
                  const newLatency = Math.round((prev + audioLatency) / 2)
                  return newLatency
                })
                
                // Add to latency history (keep last 20 measurements)
                setLatencyHistory(prev => {
                  const newHistory = [...prev, audioLatency]
                  return newHistory.slice(-20)
                })
              }
              
              // Special handling for endpoint token
              if (token.text === '<end>' && token.is_final) {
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
                
                // Simple anti-duplication logic: only process first language seen in a batch
                const tokenLang = token.language
                
                if (tokenLang === languageA || tokenLang === languageB) {
                  const now = Date.now()
                  
                  // Clear processing timeout if it exists
                  if (languageProcessingTimeout) {
                    clearTimeout(languageProcessingTimeout)
                  }
                  
                  // Only process if we haven't processed this language recently
                  let shouldProcess = false
                  
                  if (!lastProcessedLanguage) {
                    // First token in this batch - process it
                    shouldProcess = true
                    setLastProcessedLanguage(tokenLang)
                  } else if (lastProcessedLanguage !== tokenLang) {
                    // Different language from last processed - skip to prevent duplication
                    shouldProcess = false
                  } else {
                    // Same language as last processed - continue processing
                    shouldProcess = true
                  }
                  
                  if (shouldProcess) {
                    const bufferKey = `${token.speaker || 'unknown'}_${tokenLang}`
                    accumulateTranslation(bufferKey, token.text, tokenLang)
                  }
                  
                  // Set timeout to reset language processing after 3 seconds of no tokens
                  const newTimeout = window.setTimeout(() => {
                    setLastProcessedLanguage(null)
                    setLanguageProcessingTimeout(null)
                  }, 3000)
                  setLanguageProcessingTimeout(newTimeout)
                }
              } else {
                newNonFinalTokens.push(processedToken)
              }
            }
          }
          
          setNonFinalTokens(newNonFinalTokens)
          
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
      // Cancel timers
      if (endDelayTimerRef.current !== null) {
        clearTimeout(endDelayTimerRef.current)
        endDelayTimerRef.current = null
      }
      if (silenceTimeoutRef.current !== null) {
        clearTimeout(silenceTimeoutRef.current)
        silenceTimeoutRef.current = null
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
      
      // Stop media recorder and finalize blob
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
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data)
        }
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
            
            // Upload to server to persist and convert to mp3 if available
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
            } catch (uploadError) {
              console.error('Error during upload:', uploadError)
            }
          }
        } catch (error) {
          console.error('Error in MediaRecorder onstop handler:', error)
        }
      }
      
      mr.start(1000) // collect chunks every second
    } catch (e) {
      console.error('Error starting MediaRecorder:', e)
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
    if (silenceTimeoutRef.current !== null) {
      clearTimeout(silenceTimeoutRef.current)
      silenceTimeoutRef.current = null
    }
    
    // Process any remaining translations in buffer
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
    setLatency(0)
    setLatencyHistory([])
    setLastProcessedLanguage(null) // Clear language processing state
    if (languageProcessingTimeout) {
      clearTimeout(languageProcessingTimeout)
      setLanguageProcessingTimeout(null)
    }
  }
  
  // Accumulate translations per speaker-language (flush happens on silence timer)
  const accumulateTranslation = (bufferKey: string, text: string, language: string) => {
  if (!isTTSEnabled) return
  // 🚫 Skip original language
  if (language === languageA) {
    // enqueue only translated B
    setTranslationBuffer(prev => ({
      ...prev,
      [`${bufferKey}_to_${languageB}`]: (prev[`${bufferKey}_to_${languageB}`] || '') + text
    }))
  } else if (language === languageB) {
    // enqueue only translated A
    setTranslationBuffer(prev => ({
      ...prev,
      [`${bufferKey}_to_${languageA}`]: (prev[`${bufferKey}_to_${languageA}`] || '') + text
    }))
  }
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
    } catch (error) {
      console.error('TTS: Error in pauseMicrophone:', error)
    }
  }
  const resumeMicrophone = async () => {
    try {
      if (mediaStreamRef.current) {
        mediaStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = true))
      }
      if (audioContextRef.current && sourceNodeRef.current && processorRef.current) {
        try {
          sourceNodeRef.current.connect(processorRef.current)
          processorRef.current.connect(audioContextRef.current.destination)
        } catch (error) {
          console.error('TTS: Error reconnecting audio graph:', error)
        }
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
        try { mediaRecorderRef.current.resume() } catch {}
      }
      setIsPausedForTTS(false)
      setStatus('Recording... Speak now!')
    } catch (error) {
      console.error('TTS: Error in resumeMicrophone:', error)
    }
  }
  const speakText = async (text: string, language: string = 'en') => {
    if (!isTTSEnabled || !text.trim()) {
      return
    }
    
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
          throw new Error(`TTS API error: ${response.status}`)
        }
        
        // Stream into a blob for playback
        const reader = response.body.getReader()
        const chunks: Uint8Array[] = []
        
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (value) {
            chunks.push(value)
          }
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
          setIsPlayingTTS(false)
          URL.revokeObjectURL(audioUrl)
          if (currentAudioRef.current === audio) currentAudioRef.current = null
          resolve()
        }
        
        audio.onerror = (e) => {
          console.error('TTS: Audio playback error:', e)
          setIsPlayingTTS(false)
          URL.revokeObjectURL(audioUrl)
          if (currentAudioRef.current === audio) currentAudioRef.current = null
          reject(new Error('Audio playback failed'))
        }
        
        await audio.play()
      } catch (err) {
        console.error('TTS Error in speakText:', err)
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
  const currentBuffer = { ...translationBufferRef.current }
  translationBufferRef.current = {}
  let isFirst = true
  Object.entries(currentBuffer).forEach(([key, text]) => {
    if (!text.trim()) return
    if (isFirst) {
      isFirst = false
      return
    }
    const language = key.split('_')[1] || 'en'
    addToTTSQueue(text, language)
  })
  setTranslationBuffer({})
}
  const processTTSQueue = async () => {
    if (ttsQueue.length > 0 && !isPlayingTTS) {
      const nextItem = ttsQueue[0]
      const [language, text] = nextItem.split(':', 2)
      
      setTtsQueue(prev => prev.slice(1))
      
      if (!isPausedForTTS) {
        pauseMicrophone()
      }
      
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
  // Monitor for silence and flush translations after no tokens for a while
  useEffect(() => {
    if (!isTTSEnabled || !isRecording || lastTokenTime === 0) {
      return
    }
    
    // Clear any existing timeout
    if (silenceTimeoutRef.current) {
      clearTimeout(silenceTimeoutRef.current)
    }
    
    // Set a new timeout to check for silence
    silenceTimeoutRef.current = window.setTimeout(() => {
      if (Object.keys(translationBufferRef.current).length > 0) {
        flushAllTranslationsToQueue()
      }
    }, 2000) // 2 seconds of silence
    
    // Cleanup on unmount
    return () => {
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current)
        silenceTimeoutRef.current = null
      }
    }
  }, [lastTokenTime, isTTSEnabled, isRecording])
  
  // Render transcript with improved formatting - speaker turns separated by dashes
  useEffect(() => {
    console.log('=== TRANSCRIPT BUILDING START ===')
    console.log('Final tokens count:', finalTokens.length)
    console.log('Non-final tokens count:', nonFinalTokens.length)
    console.log('Language A:', languageA, 'Language B:', languageB)
    
    let text = ''
    const allTokens = [...finalTokens, ...nonFinalTokens]
      .filter(t => t.text)
      .sort((a, b) => (a.start_ms || 0) - (b.start_ms || 0))
    
    console.log('All tokens after filtering and sorting:', allTokens.length)
    allTokens.forEach((token, index) => {
      console.log(`Token ${index}:`, {
        text: token.text,
        speaker: token.speaker,
        language: token.language,
        is_final: token.is_final,
        start_ms: token.start_ms,
        end_ms: token.end_ms
      })
    })
    
    // Separate original speech (with timestamps) from translations (without timestamps)
    const originalTokens = allTokens.filter(t => t.start_ms !== undefined)
    const translationTokens = allTokens.filter(t => t.start_ms === undefined)
    
    console.log('Original tokens (with timestamps):', originalTokens.length)
    console.log('Translation tokens (without timestamps):', translationTokens.length)
    
    // Group original tokens by speaker and time windows to create speaker turns
    type SpeakerTurn = {
      speaker: string
      originalLanguage: string
      originalText: string
      translationLanguage: string | null
      translationText: string | null
      startTime: number
      endTime: number
    }
    
    const turns: SpeakerTurn[] = []
    let currentTurn: SpeakerTurn | null = null
    
    console.log('Processing original tokens to create turns...')
    
    for (const token of originalTokens) {
      const sp = token.speaker || 'unknown'
      const lg = token.language || 'unknown'
      const startTime = token.start_ms!
      const endTime = token.end_ms || startTime
      
      console.log(`Processing original token: "${token.text}" speaker=${sp} lang=${lg} time=${startTime}`)
      
      // If this is a new speaker or significant time gap, start a new turn
      if (!currentTurn || currentTurn.speaker !== sp || 
          (startTime - currentTurn.endTime > 2000)) { // 2 second gap
        
        if (currentTurn) {
          console.log('Finalizing turn:', currentTurn)
          turns.push(currentTurn)
        }
        
        currentTurn = {
          speaker: sp,
          originalLanguage: lg,
          originalText: token.text,
          translationLanguage: null,
          translationText: null,
          startTime: startTime,
          endTime: endTime
        }
        console.log('Started new turn for speaker:', sp)
      } else {
        // Continue current turn
        currentTurn.originalText += token.text
        currentTurn.endTime = Math.max(currentTurn.endTime, endTime)
        console.log(`Appended to current turn: "${token.text}"`)
      }
    }
    
    // Add the last turn
    if (currentTurn) {
      console.log('Finalizing last turn:', currentTurn)
      turns.push(currentTurn)
    }
    
    console.log('Created turns from original tokens:', turns)
    
    // Now match translation tokens to turns based on speaker and content similarity
    console.log('Matching translation tokens to turns...')
    
    // Group translation tokens by speaker
    const translationsBySpeker = new Map<string, Token[]>()
    for (const token of translationTokens) {
      const speaker = token.speaker || 'unknown'
      if (!translationsBySpeker.has(speaker)) {
        translationsBySpeker.set(speaker, [])
      }
      translationsBySpeker.get(speaker)!.push(token)
    }
    
    console.log('Translation tokens by speaker:', Array.from(translationsBySpeker.entries()).map(([speaker, tokens]) => ({speaker, count: tokens.length})))
    
    // Match translations to turns by finding sentence boundaries
    // Translation tokens come in a specific order that corresponds to the original turns
    translationsBySpeker.forEach((tokens, speaker) => {
      const speakerTurns = turns.filter(t => t.speaker === speaker).sort((a, b) => a.startTime - b.startTime)
      console.log(`Matching ${tokens.length} translation tokens to ${speakerTurns.length} turns for speaker ${speaker}`)
      
      // Group translation tokens by language first
      const translationsByLang = new Map<string, Token[]>()
      tokens.forEach(token => {
        const lang = token.language || 'unknown'
        if (!translationsByLang.has(lang)) {
          translationsByLang.set(lang, [])
        }
        translationsByLang.get(lang)!.push(token)
      })
      
      console.log(`Translation languages for speaker ${speaker}:`, Array.from(translationsByLang.keys()))
      
      // For each language, find sentence boundaries and match to turns
      translationsByLang.forEach((langTokens, lang) => {
        console.log(`Processing ${langTokens.length} tokens in language ${lang}`)
        
        // Build full text and find sentence boundaries
        const fullText = langTokens.map(t => t.text).join('')
        console.log(`Full translation text: "${fullText}"`)
        
        // Split by sentence boundaries (., ?, !, ।)
        const sentences = fullText.split(/([.?!।])/g).filter(s => s.trim())
        console.log(`Found sentences:`, sentences)
        
        // Group sentences back together with their punctuation
        const completeSentences: string[] = []
        for (let i = 0; i < sentences.length; i += 2) {
          const sentence = sentences[i] || ''
          const punctuation = sentences[i + 1] || ''
          if (sentence.trim()) {
            completeSentences.push((sentence + punctuation).trim())
          }
        }
        
        console.log(`Complete sentences:`, completeSentences)
        
        // Match sentences to turns that need this language as translation
        const relevantTurns = speakerTurns.filter(t => {
          const targetLang = t.originalLanguage === languageA ? languageB : languageA
          return targetLang === lang
        })
        
        console.log(`Found ${relevantTurns.length} turns that need ${lang} translation`)
        
        // Assign sentences to turns
        relevantTurns.forEach((turn, turnIndex) => {
          if (turnIndex < completeSentences.length) {
            turn.translationLanguage = lang
            turn.translationText = completeSentences[turnIndex]
            console.log(`Matched sentence ${turnIndex} to turn: "${completeSentences[turnIndex]}"`)
          }
        })
      })
    })
    
    console.log('Final turns with translations:', turns)
    
    // Build transcript from turns
    turns.forEach((turn, index) => {
      if (index > 0) {
        text += '\n--------------\n'
        console.log('Added separator')
      }
      
      const speakerDisplay = getSpeakerDisplay(turn.speaker).toLowerCase()
      
      // Always show original first, then translation
      const originalLine = `${speakerDisplay}[${turn.originalLanguage}]: ${turn.originalText}\n`
      text += originalLine
      console.log('Added original line:', originalLine.trim())
      
      if (turn.translationText && turn.translationLanguage) {
        const translationLine = `${speakerDisplay}[${turn.translationLanguage}]: ${turn.translationText}\n`
        text += translationLine
        console.log('Added translation line:', translationLine.trim())
      }
    })
    
    console.log('Final transcript length:', text.length)
    console.log('Final transcript preview (first 400 chars):', text.substring(0, 400))
    console.log('=== TRANSCRIPT BUILDING END ===')
    setTranscript(text)
  }, [finalTokens, nonFinalTokens, languageA, languageB])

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
              
              <button
                onClick={clearTranscript}
                className="px-4 py-3 bg-red-500 hover:bg-red-600 text-white rounded-lg font-semibold transition-colors"
              >
                Clear Transcript
              </button>
              
              <div className="flex items-center space-x-2">
                <label className="flex items-center space-x-2">
                  <input
                    type="checkbox"
                    checked={isTTSEnabled}
                    onChange={(e) => setIsTTSEnabled(e.target.checked)}
                    className="rounded"
                  />
                  <span className="text-sm">Enable TTS</span>
                </label>
              </div>
               
              <div className="flex items-center space-x-2">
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
          
          {/* Language configuration for two-way translation */}
          <div className="mb-4 p-4 bg-gray-50 rounded-lg">
            <h3 className="text-sm font-medium text-gray-700 mb-3">Two-way Translation Configuration</h3>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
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
            </div>
          </div>
          
          <div className="transcript-container">
            <div className="transcript-text whitespace-pre-line">
              {transcript || 'Transcript will appear here...'}
            </div>
          </div>
        </div>
        
        <div className="bg-gray-50 rounded-lg p-4">
          <h3 className="text-lg font-semibold mb-2">Instructions:</h3>
          <ul className="text-sm text-gray-600 space-y-1">
            <li>• Click "Start Session" to begin speech recognition</li>
            <li>• Speak clearly into your microphone</li>
            <li>• The app supports real-time two-way translation between the configured languages</li>
            <li>• Speaker diarization will identify different speakers as Doctor/Patient</li>
            <li>• Enable TTS to hear translated text spoken back; mic pauses during playback</li>
            <li>• Real-time latency monitoring shows STT performance</li>
            <li>• Click "Reset Session" when finished</li>
          </ul>
        </div>
      </div>
    </main>
  )
}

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
  const [translationMode, setTranslationMode] = useState<'one_way' | 'two_way'>('two_way')
  const [languageA, setLanguageA] = useState<string>('en')
  const [languageB, setLanguageB] = useState<string>('hi')
  const [sourceLanguages, setSourceLanguages] = useState<string>('en')
  const [targetLanguage, setTargetLanguage] = useState<string>('es')
  const [lastTokenTime, setLastTokenTime] = useState<number>(0)
  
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
  const silenceTimeoutRef = useRef<number | null>(null)
  
  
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
      console.log(`Starting new recording session: ${newId}`)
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
          console.log(`WS_MSG: ${response.tokens?.length || 0} tokens`)
          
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
               setLastTokenTime(currentTime)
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
                console.log(`TTS: ENDPOINT TOKEN DETECTED - speaker: ${token.speaker}`)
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
                  let shouldQueue = false
                  let ttsLanguage = tokenLang
                  
                  if (translationMode === 'two_way') {
                    // New approach: Track what we've seen in this message batch
                    // If we see both languages in the same batch, only queue the "other" language
                    
                    // Count tokens by language in this batch to determine what was originally spoken
                    const tokensInBatch = (response.tokens || []).filter(t => t.is_final && t.text)
                    const langCounts = tokensInBatch.reduce((acc: Record<string, number>, t: any) => {
                      acc[t.language || 'unknown'] = (acc[t.language || 'unknown'] || 0) + 1
                      return acc
                    }, {})
                    
                    const hasLanguageA = (langCounts[languageA] || 0) > 0
                    const hasLanguageB = (langCounts[languageB] || 0) > 0
                    
                    // If we have both languages, determine which one has more tokens (likely original speech)
                    // and only queue the other language (translation)
                    if (hasLanguageA && hasLanguageB) {
                      const languageACount = langCounts[languageA] || 0
                      const languageBCount = langCounts[languageB] || 0
                      
                      if (languageACount > languageBCount) {
                        // More Language A tokens = Language A was spoken, queue Language B TTS
                        shouldQueue = tokenLang === languageB
                        ttsLanguage = languageB
                      } else {
                        // More Language B tokens = Language B was spoken, queue Language A TTS  
                        shouldQueue = tokenLang === languageA
                        ttsLanguage = languageA
                      }
                    } else {
                      // Only one language present, use original logic
                      shouldQueue = tokenLang && tokenLang !== languageA
                      ttsLanguage = tokenLang
                    }
                    
                    console.log(`TTS DECISION: tokenLang="${tokenLang}", langCounts=${JSON.stringify(langCounts)}, shouldQueue=${shouldQueue}, ttsLanguage=${ttsLanguage}`)
                  } else {
                    // In one-way mode, only queue if the detected language matches target language  
                    shouldQueue = tokenLang && tokenLang === targetLanguage
                    ttsLanguage = tokenLang
                  }
                  
                  if (shouldQueue && tokenLang) {
                    const bufferKey = `${token.speaker || 'unknown'}_${ttsLanguage}`
                    console.log(`FINAL_TOKEN: "${token.text}" (${tokenLang}) -> TTS in ${ttsLanguage} -> ${bufferKey}`)
                    accumulateTranslation(bufferKey, token.text, ttsLanguage)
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
      console.log(`MediaRecorder mime type: ${mimeType || 'default'}`)
      const mr = new MediaRecorder(stream, mimeType ? { mimeType } : undefined)
      mediaRecorderRef.current = mr
      console.log('MediaRecorder created and starting...')
      mr.ondataavailable = (e: BlobEvent) => {
        if (e.data && e.data.size > 0) {
          recordedChunksRef.current.push(e.data)
          console.log(`Recorded chunk: ${e.data.size} bytes (total chunks: ${recordedChunksRef.current.length})`)
        }
      }
      mr.onstop = async () => {
        console.log('MediaRecorder stopped - processing recorded audio')
        try {
          if (recordedChunksRef.current.length > 0) {
            console.log(`Processing ${recordedChunksRef.current.length} recorded chunks`)
            const blob = new Blob(recordedChunksRef.current, { type: mimeType || 'audio/webm' })
            console.log(`Created blob with size: ${blob.size} bytes, type: ${blob.type}`)
            const url = URL.createObjectURL(blob)
            setSessionAudioUrl((prev) => {
              if (prev) try { URL.revokeObjectURL(prev) } catch {}
              return url
            })
            // push to server to persist and convert to mp3 if available
            try {
              const ab = await blob.arrayBuffer()
              const id = sessionId || `${Date.now()}`
              console.log(`Uploading audio to session: ${id}, size: ${ab.byteLength} bytes`)
              const resp = await fetch(`/api/session/upload?sessionId=${id}&format=mp3`, {
                method: 'POST',
                headers: { 'Content-Type': 'application/octet-stream' },
                body: ab
              })
              if (resp.ok) {
                const data = await resp.json()
                console.log('Upload successful:', data)
                setSessionSavedPath(data.mp3Path || data.webmPath || null)
                setSessionHasMp3(Boolean(data.mp3Path))
                console.log(`Session has MP3: ${Boolean(data.mp3Path)}`)
              } else {
                console.error(`Upload failed with status: ${resp.status}`)
                const errorText = await resp.text()
                console.error(`Upload error response: ${errorText}`)
              }
            } catch (uploadError) {
              console.error('Error during upload:', uploadError)
            }
          } else {
            console.log('No recorded chunks to process')
          }
        } catch (error) {
          console.error('Error in MediaRecorder onstop handler:', error)
        }
      }
      mr.start(1000) // collect chunks every second
      console.log('MediaRecorder started with 1000ms chunk interval')
    } catch (e) {
      console.error('Error starting MediaRecorder:', e)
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
    if (silenceTimeoutRef.current !== null) {
      clearTimeout(silenceTimeoutRef.current)
      silenceTimeoutRef.current = null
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
  const accumulateTranslation = (bufferKey: string, text: string, language: string) => {
    console.log(`ACCUMULATE: text="${text}" bufferKey=${bufferKey}`)
    if (!isTTSEnabled) {
      return
    }
    setTranslationBuffer(prev => {
      const currentBuffer = prev[bufferKey] || ''
      const newBuffer = {
        ...prev,
        [bufferKey]: currentBuffer + text
      }
      console.log(`BUFFER: "${currentBuffer}" + "${text}" = "${newBuffer[bufferKey]}"`)
      // Keep the ref in sync
      translationBufferRef.current = newBuffer
      return newBuffer
    })
  }

  // TTS Functions
  const pauseMicrophone = () => {
    console.log('TTS: pauseMicrophone called')
    try {
      if (endDelayTimerRef.current !== null) {
        console.log('TTS: Clearing end delay timer')
        clearTimeout(endDelayTimerRef.current)
        endDelayTimerRef.current = null
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'recording') {
        console.log(`TTS: Pausing MediaRecorder (state: ${mediaRecorderRef.current.state})`)
        try { mediaRecorderRef.current.pause() } catch {}
      } else {
        console.log(`TTS: MediaRecorder not paused - ref: ${!!mediaRecorderRef.current}, state: ${mediaRecorderRef.current?.state}`)
      }
      if (processorRef.current) {
        console.log('TTS: Disconnecting audio processor')
        processorRef.current.disconnect()
      } else {
        console.log('TTS: No audio processor to disconnect')
      }
      if (mediaStreamRef.current) {
        console.log('TTS: Disabling audio tracks')
        mediaStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = false))
      } else {
        console.log('TTS: No media stream to disable')
      }
      console.log('TTS: Setting isPausedForTTS to true')
      setIsPausedForTTS(true)
      setStatus('Paused for TTS playback')
      console.log('TTS: Microphone paused successfully')
    } catch (error) {
      console.error('TTS: Error in pauseMicrophone:', error)
    }
  }

  const resumeMicrophone = async () => {
    console.log('TTS: resumeMicrophone called')
    try {
      if (mediaStreamRef.current) {
        console.log('TTS: Re-enabling audio tracks')
        mediaStreamRef.current.getAudioTracks().forEach((t) => (t.enabled = true))
      } else {
        console.log('TTS: No media stream to re-enable')
      }
      if (audioContextRef.current && sourceNodeRef.current && processorRef.current) {
        console.log('TTS: Reconnecting audio processing graph')
        // Reconnect the graph if needed
        try {
          sourceNodeRef.current.connect(processorRef.current)
          processorRef.current.connect(audioContextRef.current.destination)
          console.log('TTS: Audio processing graph reconnected')
        } catch (error) {
          console.error('TTS: Error reconnecting audio graph:', error)
        }
      } else {
        console.log(`TTS: Audio processing not reconnected - audioContext: ${!!audioContextRef.current}, sourceNode: ${!!sourceNodeRef.current}, processor: ${!!processorRef.current}`)
      }
      if (mediaRecorderRef.current && mediaRecorderRef.current.state === 'paused') {
        console.log(`TTS: Resuming MediaRecorder (state: ${mediaRecorderRef.current.state})`)
        try { mediaRecorderRef.current.resume() } catch {}
      } else {
        console.log(`TTS: MediaRecorder not resumed - ref: ${!!mediaRecorderRef.current}, state: ${mediaRecorderRef.current?.state}`)
      }
      console.log('TTS: Setting isPausedForTTS to false')
      setIsPausedForTTS(false)
      setStatus('Recording... Speak now!')
      console.log('TTS: Microphone resumed successfully')
    } catch (error) {
      console.error('TTS: Error in resumeMicrophone:', error)
    }
  }

  const speakText = async (text: string, language: string = 'en') => {
    console.log(`TTS: speakText called with text: "${text}", language: ${language}, isTTSEnabled: ${isTTSEnabled}`)
    if (!isTTSEnabled || !text.trim()) {
      console.log(`TTS: speakText early return - isTTSEnabled: ${isTTSEnabled}, text.trim(): "${text.trim()}"`)
      return
    }
    return new Promise<void>(async (resolve, reject) => {
      try {
        console.log('TTS: Setting isPlayingTTS to true')
        setIsPlayingTTS(true)
        const voice = language.toLowerCase().startsWith('es') ? 'verse' : 'alloy'
        console.log(`TTS: Selected voice: ${voice} for language: ${language}`)
        console.log('TTS: Making API request to /api/tts')
        const response = await fetch('/api/tts', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ text, voice, format: 'mp3' })
        })
        console.log(`TTS: API response status: ${response.status}, ok: ${response.ok}`)
        if (!response.ok || !response.body) {
          const errorText = await response.text().catch(() => '')
          console.error(`TTS: API error - status: ${response.status}, response: ${errorText}`)
          throw new Error(`TTS API error: ${response.status}${errorText ? ' - ' + errorText : ''}`)
        }
        // Stream into a blob for playback
        console.log('TTS: Reading response stream')
        const reader = response.body.getReader()
        const chunks: Uint8Array[] = []
        let chunkCount = 0
        // eslint-disable-next-line no-constant-condition
        while (true) {
          const { done, value } = await reader.read()
          if (done) break
          if (value) {
            chunks.push(value)
            chunkCount++
            console.log(`TTS: Received chunk ${chunkCount}, size: ${value.length} bytes`)
          }
        }
        console.log(`TTS: Finished reading stream, total chunks: ${chunkCount}`)
        const audioBlob = new Blob(chunks, { type: 'audio/mpeg' })
        console.log(`TTS: Created audio blob, size: ${audioBlob.size} bytes`)
        const audioUrl = URL.createObjectURL(audioBlob)
        console.log(`TTS: Created audio URL: ${audioUrl}`)
        const audio = new Audio(audioUrl)
        currentAudioRef.current = audio
        console.log('TTS: Audio element created, setting up event handlers')
        audio.onended = () => {
          console.log('TTS: Audio playback ended')
          setIsPlayingTTS(false)
          URL.revokeObjectURL(audioUrl)
          if (currentAudioRef.current === audio) currentAudioRef.current = null
          resolve()
        }
        audio.onpause = () => {
          console.log('TTS: Audio playback paused')
          // Ensure we don't leave paused mic state if the user pauses the audio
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
        console.log('TTS: Starting audio playback')
        await audio.play()
        console.log('TTS: Audio.play() completed (started playing)')
      } catch (err) {
        console.error('TTS Error in speakText:', err)
        setIsPlayingTTS(false)
        reject(err)
      }
    })
  }

  const addToTTSQueue = (text: string, language: string = 'en') => {
    const addId = Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    console.log(`TTS: [${addId}] addToTTSQueue called with text: "${text}", language: ${language}, isTTSEnabled: ${isTTSEnabled}`)
    console.log(`TTS: [${addId}] Stack trace:`, new Error().stack)
    if (isTTSEnabled && text.trim()) {
      console.log(`TTS: [${addId}] Adding to queue: "${text}" (${language})`)
      setTtsQueue(prev => {
        const newQueue = [...prev, `${language}:${text}`]
        console.log(`TTS: [${addId}] Queue updated, length: ${newQueue.length}`)
        return newQueue
      })
    } else {
      console.log(`TTS: [${addId}] NOT adding to queue - isTTSEnabled: ${isTTSEnabled}, text.trim(): "${text.trim()}"`)
    }
  }

  const flushAllTranslationsToQueue = () => {
    const callId = Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    console.log(`TTS: flushAllTranslationsToQueue called - ID: ${callId}`)
    console.log(`TTS: Stack trace:`, new Error().stack)
    
    // Get current buffer and clear it immediately to prevent double-flushing
    const currentBuffer = { ...translationBufferRef.current }
    console.log(`TTS: [${callId}] Current buffer before clear:`, currentBuffer)
    translationBufferRef.current = {}
    console.log(`TTS: [${callId}] Ref cleared, now:`, translationBufferRef.current)
    
    // Process the captured buffer outside of setState to avoid race conditions
    Object.entries(currentBuffer).forEach(([key, text]) => {
      if (!text.trim()) {
        console.log(`TTS: [${callId}] Skipping empty text for key: ${key}`)
        return
      }
      const language = key.split('_')[1] || 'en'
      console.log(`TTS: [${callId}] Flushing to queue - key: ${key}, text: "${text}", language: ${language}`)
      addToTTSQueue(text, language)
    })
    
    // Clear the state buffer
    setTranslationBuffer({})
    setLastSentenceEndTime({})
    console.log(`TTS: [${callId}] flushAllTranslationsToQueue completed`)
  }

  const flushSpeakerTranslationsToQueue = (speakerId?: string) => {
    console.log(`TTS: flushSpeakerTranslationsToQueue called for speakerId: ${speakerId}`)
    setTranslationBuffer(prev => {
      console.log('TTS: Current translation buffer:', prev)
      const newBuffer: { [key: string]: string } = { ...prev }
      const entries = Object.entries(prev)
      console.log(`TTS: Processing ${entries.length} buffer entries`)
      for (const [key, text] of entries) {
        if (!text.trim()) {
          console.log(`TTS: Skipping empty text for key: ${key}`)
          continue
        }
        const [keySpeaker, lang] = key.split('_')
        console.log(`TTS: Checking key: ${key}, keySpeaker: ${keySpeaker}, targetSpeaker: ${speakerId}`)
        if (!speakerId || keySpeaker === (speakerId || 'unknown')) {
          console.log(`TTS: Flushing speaker translation - key: ${key}, text: "${text}", language: ${lang || 'en'}`)
          addToTTSQueue(text, lang || 'en')
          delete newBuffer[key]
        } else {
          console.log(`TTS: Keeping key ${key} (speaker mismatch)`)
        }
      }
      translationBufferRef.current = newBuffer
      console.log('TTS: Updated buffer:', newBuffer)
      return newBuffer
    })
    setLastSentenceEndTime(prev => {
      const next: { [key: string]: number } = { ...prev }
      if (speakerId) {
        Object.keys(next).forEach(k => {
          if (k.startsWith(`${speakerId}_`)) {
            console.log(`TTS: Clearing sentence end time for key: ${k}`)
            delete next[k]
          }
        })
      } else {
        console.log('TTS: Clearing all sentence end times')
        return {}
      }
      return next
    })
    console.log('TTS: flushSpeakerTranslationsToQueue completed')
  }

  const processTTSQueue = async () => {
    const processId = Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    console.log(`TTS: [${processId}] processTTSQueue called - queue length: ${ttsQueue.length}, isPlayingTTS: ${isPlayingTTS}`)
    if (ttsQueue.length > 0 && !isPlayingTTS) {
      const nextItem = ttsQueue[0]
      console.log(`TTS: [${processId}] Processing next item: "${nextItem}"`)
      const [language, text] = nextItem.split(':', 2)
      console.log(`TTS: Extracted language: ${language}, text: "${text}"`)
      
      setTtsQueue(prev => {
        const newQueue = prev.slice(1)
        console.log(`TTS: Queue after removal, length: ${newQueue.length}`)
        return newQueue
      })
      if (!isPausedForTTS) {
        console.log('TTS: Pausing microphone for TTS playback')
        pauseMicrophone()
      } else {
        console.log('TTS: Microphone already paused')
      }
      // Prevent any pending end-delay from also triggering a flush during stop
      if (endDelayTimerRef.current !== null) {
        console.log('TTS: Clearing end delay timer')
        clearTimeout(endDelayTimerRef.current)
        endDelayTimerRef.current = null
      }
      try {
        console.log(`TTS: About to speak text: "${text}" in language: ${language}`)
        await speakText(text, language)
        console.log('TTS: speakText completed successfully')
      } finally {
        console.log('TTS: Resuming microphone after TTS playback')
        await resumeMicrophone()
      }
    } else {
    }
  }

  // Process TTS queue when it changes
  useEffect(() => {
    const effectId = Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    console.log(`TTS: [${effectId}] processTTSQueue useEffect triggered - queue length: ${ttsQueue.length}, isPlayingTTS: ${isPlayingTTS}`)
    processTTSQueue()
  }, [ttsQueue, isPlayingTTS])

  // Keep a ref to translationBuffer for timers
  useEffect(() => {
    translationBufferRef.current = translationBuffer
  }, [translationBuffer])

  // Monitor for silence and flush translations after no tokens for a while
  useEffect(() => {
    const effectId = Date.now() + '_' + Math.random().toString(36).substr(2, 9)
    console.log(`TTS: [${effectId}] Silence timeout useEffect - isTTSEnabled: ${isTTSEnabled}, isRecording: ${isRecording}, lastTokenTime: ${lastTokenTime}`)
    if (!isTTSEnabled || !isRecording || lastTokenTime === 0) {
      console.log(`TTS: [${effectId}] Silence timeout useEffect - early return`)
      return
    }
    
    // Clear any existing timeout
    if (silenceTimeoutRef.current) {
      console.log(`TTS: [${effectId}] Clearing existing silence timeout`)
      clearTimeout(silenceTimeoutRef.current)
    }
    
    console.log(`TTS: [${effectId}] Setting new silence timeout (2000ms)`)
    // Set a new timeout to check for silence
    silenceTimeoutRef.current = window.setTimeout(() => {
      const timeoutId = Date.now() + '_' + Math.random().toString(36).substr(2, 9)
      console.log(`TTS: [${timeoutId}] Silence timeout triggered from effect [${effectId}] - checking for accumulated translations`)
      console.log(`TTS: [${timeoutId}] Translation buffer contents:`, translationBufferRef.current)
      if (Object.keys(translationBufferRef.current).length > 0) {
        console.log(`TTS: [${timeoutId}] Found accumulated translations, flushing to queue`)
        flushAllTranslationsToQueue()
      } else {
        console.log(`TTS: [${timeoutId}] No accumulated translations to flush`)
      }
    }, 2000) // 2 seconds of silence
    
    // Cleanup on unmount
    return () => {
      console.log(`TTS: [${effectId}] Cleanup - clearing timeout`)
      if (silenceTimeoutRef.current) {
        clearTimeout(silenceTimeoutRef.current)
        silenceTimeoutRef.current = null
      }
    }
  }, [lastTokenTime, isTTSEnabled, isRecording])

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
                         onLoadStart={() => console.log(`Audio loading started for session: ${sessionId}`)}
                         onCanPlay={() => console.log(`Audio can play for session: ${sessionId}`)}
                         onError={(e) => console.error(`Audio playback error for session ${sessionId}:`, e)}
                       />
                       <a
                         href={`/api/session/download?sessionId=${sessionId}&format=mp3`}
                         download={`session_${sessionId}.mp3`}
                         className="ml-2 text-xs text-indigo-600 underline"
                         onClick={() => console.log(`Download link clicked for session: ${sessionId}`)}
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
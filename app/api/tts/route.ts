import { config } from '@/app/config'
import { NextRequest } from 'next/server'

export const runtime = 'edge'

export async function POST(req: NextRequest) {
  try {
    const body = await req.json()
    const text: string = body?.text || ''
    const voice: string = body?.voice || 'alloy'
    const model: string = body?.model || 'tts-1'
    const format: 'mp3' | 'wav' = (body?.format === 'wav' ? 'wav' : 'mp3')

    if (!text.trim()) {
      return new Response('Missing text', { status: 400 })
    }

    const apiKey =config.OPENAI_API_KEY
    if (!apiKey) {
      return new Response('Missing OPENAI_API_KEY', { status: 500 })
    }

    const callOpenAITTS = async (requestModel: string) => {
      return fetch('https://api.openai.com/v1/audio/speech', {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${apiKey}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({
          model: requestModel,
          voice,
          input: text,
          format
        })
      })
    }

    let resp = await callOpenAITTS(model)
    if (!resp.ok) {
      const firstErr = await resp.text().catch(() => '')
      console.error(`TTS API error - Model: ${model}, Status: ${resp.status}, Error: ${firstErr}`)
      // Fallback to gpt-4o-mini-tts if tts-1 fails
      if (model !== 'gpt-4o-mini-tts') {
        console.error(`Trying fallback model: gpt-4o-mini-tts`)
        const fallbackResp = await callOpenAITTS('gpt-4o-mini-tts')
        if (!fallbackResp.ok) {
          const fbText = await fallbackResp.text().catch(() => '')
          console.error(`Fallback TTS API error - Status: ${fallbackResp.status}, Error: ${fbText}`)
          return new Response(`TTS upstream error: ${fallbackResp.status} ${fbText || firstErr}`, { status: 502 })
        }
        resp = fallbackResp
      } else {
        console.error(`TTS API final error - Status: ${resp.status}, Error: ${firstErr}`)
        return new Response(`TTS upstream error: ${resp.status} ${firstErr}`, { status: 502 })
      }
    }

    const contentType = format === 'wav' ? 'audio/wav' : 'audio/mpeg'
    return new Response(resp.body, {
      status: 200,
      headers: { 'Content-Type': contentType }
    })
  } catch (e: any) {
    console.error(`TTS catch block error:`, e)
    return new Response(`TTS error: ${e?.message || 'unknown'}`, { status: 500 })
  }
}



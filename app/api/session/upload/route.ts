import { NextRequest } from 'next/server'
import { promises as fs } from 'fs'
import path from 'path'
import { spawn } from 'child_process'

export const runtime = 'nodejs'

async function ensureDir(dir: string) {
  await fs.mkdir(dir, { recursive: true })
}

function hasFfmpeg(): Promise<boolean> {
  return new Promise((resolve) => {
    const p = spawn('ffmpeg', ['-version'])
    p.on('error', () => resolve(false))
    p.on('close', (code) => resolve(code === 0))
  })
}

export async function POST(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const sessionId = searchParams.get('sessionId') || `${Date.now()}`
    const preferMp3 = (searchParams.get('format') || 'mp3').toLowerCase() === 'mp3'

    const arrayBuffer = await req.arrayBuffer()
    const buffer = Buffer.from(arrayBuffer)

    const baseDir = path.join(process.cwd(), 'recordings', sessionId)
    await ensureDir(baseDir)

    const webmPath = path.join(baseDir, 'session.webm')
    await fs.writeFile(webmPath, buffer)

    let mp3Path: string | null = null
    if (preferMp3 && (await hasFfmpeg())) {
      mp3Path = path.join(baseDir, 'session.mp3')
      await new Promise<void>((resolve, reject) => {
        const args = ['-y', '-i', webmPath, '-codec:a', 'libmp3lame', '-b:a', '128k', mp3Path]
        const p = spawn('ffmpeg', args)
        p.on('error', reject)
        p.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exit ${code}`))))
      })
    }

    return new Response(
      JSON.stringify({ ok: true, sessionId, webmPath, mp3Path }),
      { status: 200, headers: { 'Content-Type': 'application/json' } }
    )
  } catch (e: any) {
    return new Response(`upload error: ${e?.message || 'unknown'}`, { status: 500 })
  }
}



import { NextRequest } from 'next/server'
import { promises as fs } from 'fs'
import fsc from 'fs'
import path from 'path'

export const runtime = 'nodejs'

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url)
    const sessionId = (searchParams.get('sessionId') || '').trim()
    let format = (searchParams.get('format') || 'mp3').toLowerCase()

    if (!sessionId) {
      return new Response('Missing sessionId', { status: 400 })
    }
    // Basic sanitization: numeric session IDs (matches how they are generated)
    if (!/^\d+$/.test(sessionId)) {
      return new Response('Invalid sessionId', { status: 400 })
    }
    if (format !== 'mp3' && format !== 'webm') {
      format = 'mp3'
    }

    const baseDir = path.join(process.cwd(), 'recordings', sessionId)
    const fileName = format === 'mp3' ? 'session.mp3' : 'session.webm'
    const filePath = path.join(baseDir, fileName)

    const stat = await fs.stat(filePath).catch(() => null)
    if (!stat) {
      return new Response('Not found', { status: 404 })
    }

    const fileSize = stat.size
    const contentType = format === 'mp3' ? 'audio/mpeg' : 'audio/webm'
    const rangeHeader = req.headers.get('range') || req.headers.get('Range')

    if (rangeHeader) {
      const match = /^bytes=(\d*)-(\d*)$/.exec(rangeHeader)
      if (!match) {
        return new Response('Malformed Range header', { status: 416 })
      }
      let start = match[1] ? parseInt(match[1], 10) : 0
      let end = match[2] ? parseInt(match[2], 10) : fileSize - 1

      if (Number.isNaN(start) || Number.isNaN(end) || start > end || start >= fileSize) {
        return new Response('Range Not Satisfiable', { status: 416 })
      }
      end = Math.min(end, fileSize - 1)
      const chunkSize = end - start + 1

      const stream = fsc.createReadStream(filePath, { start, end })
      return new Response(stream as any, {
        status: 206,
        headers: {
          'Content-Type': contentType,
          'Content-Length': `${chunkSize}`,
          'Content-Range': `bytes ${start}-${end}/${fileSize}`,
          'Accept-Ranges': 'bytes',
          'Cache-Control': 'no-store',
          'Content-Disposition': `inline; filename="${fileName}"`,
        },
      })
    }

    const stream = fsc.createReadStream(filePath)
    return new Response(stream as any, {
      status: 200,
      headers: {
        'Content-Type': contentType,
        'Content-Length': `${fileSize}`,
        'Accept-Ranges': 'bytes',
        'Cache-Control': 'no-store',
        'Content-Disposition': `inline; filename="${fileName}"`,
      },
    })
  } catch (e: any) {
    return new Response(`download error: ${e?.message || 'unknown'}`, { status: 500 })
  }
}



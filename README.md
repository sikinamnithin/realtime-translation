### Real‑time Speech Recognition, Translation, and TTS

A Next.js 14 + TypeScript web app for real‑time speech‑to‑text using the Soniox real‑time WebSocket API, optional two‑way translation, speaker diarization, and optional text‑to‑speech (TTS) playback using OpenAI’s TTS API.

## Features

- **Real‑time STT (Soniox WebSocket)**: low‑latency streaming transcription
- **Translation**: one‑way or two‑way, configurable language pairs
- **Speaker diarization**: labels speakers (e.g., Doctor/Patient)
- **Optional TTS playback (OpenAI)**: speaks translated sentences back
- **Session recording**: saves browser recording to `recordings/`; converts to MP3 if FFmpeg is available

## Quick start

1) Install dependencies
```bash
npm install
```

2) Create `.env.local` in the project root and set your keys
```bash
# Required: Soniox key (used in the browser to connect directly to Soniox)
NEXT_PUBLIC_SONIOX_API_KEY=your-soniox-api-key

# Required if you enable TTS in the UI
OPENAI_API_KEY=your-openai-api-key

# Optional override (defaults to Soniox RT URL below)
# NEXT_PUBLIC_SONIOX_WEBSOCKET_URL=wss://stt-rt.soniox.com/transcribe-websocket

# Optional: reserved for future ElevenLabs usage (not used by current code)
# NEXT_PUBLIC_ELEVENLABS_API_KEY=your-elevenlabs-api-key
```

3) Run the dev server
```bash
npm run dev
```

4) Open `http://localhost:3000` and click “Start Session”. Allow microphone access.

## What keys do I need to set?

- **NEXT_PUBLIC_SONIOX_API_KEY**: Required for Soniox real‑time STT. The current architecture connects directly from the browser to Soniox and therefore exposes this key to the client. For production, consider proxying the WebSocket through your server to keep the key secret.
- **OPENAI_API_KEY**: Required to use the app’s TTS playback (toggle “TTS” in the UI). Without this, the app still transcribes and translates but won’t speak the results.
- **NEXT_PUBLIC_ELEVENLABS_API_KEY** (optional): Present for future/alternate TTS usage; not used by the current code path.

Where they’re used:
- `app/page.tsx` reads `config.SONIOX_API_KEY` to authenticate to Soniox over WebSocket.
- `app/api/tts/route.ts` reads `process.env.OPENAI_API_KEY` to call OpenAI TTS and stream back audio.
- `app/config.ts` reads the `NEXT_PUBLIC_*` env vars used on the client.

## Recording and downloads

- While recording, your browser audio is captured. When you stop/reset, the app uploads the WebM to `api/session/upload` and, if FFmpeg is available, converts it to MP3.
- Files are saved to `recordings/<sessionId>/session.webm` and, if conversion succeeded, `recordings/<sessionId>/session.mp3`.
- Use the in‑app audio player and “Download MP3/WEBM” links to retrieve your session.

### FFmpeg (optional but recommended)
FFmpeg enables automatic MP3 conversion.
- Windows (PowerShell): `choco install ffmpeg` (via Chocolatey), or install from the official FFmpeg site and add it to PATH. Test with `ffmpeg -version`.
- macOS: `brew install ffmpeg`

If FFmpeg is not present, uploads are still saved as `.webm` and remain downloadable.

## API endpoints (local dev)

- `POST /api/tts`
  - Body: `{ "text": string, "voice"?: string = "alloy", "model"?: "tts-1" | "gpt-4o-mini-tts", "format"?: "mp3" | "wav" = "mp3" }`
  - Returns: audio stream (`audio/mpeg` or `audio/wav`). If `tts-1` fails, it falls back to `gpt-4o-mini-tts`.
  - Example:
    ```bash
    curl -sS -X POST http://localhost:3000/api/tts \
      -H "Content-Type: application/json" \
      -d '{"text":"Hello from BRDS AI","voice":"alloy","format":"mp3"}' \
      --output out.mp3
    ```

- `POST /api/session/upload?sessionId=<id>&format=mp3`
  - Body: raw audio bytes (e.g., WebM from the browser).
  - Returns JSON with `webmPath` and optionally `mp3Path` if FFmpeg was available.

- `GET /api/session/download?sessionId=<id>&format=mp3|webm`
  - Streams the audio file with range support for media playback.

## Development

```bash
# Run in development mode
npm run dev

# Build for production
npm run build

# Start production server
npm start

# Run linting
npm run lint
```

## Notes on security and deployment

- The Soniox WebSocket key is exposed to the browser in this implementation by necessity (direct client → Soniox connection). For production, consider routing through your own server (WebSocket proxy) and moving the key server‑side.
- The upload/download routes (`nodejs` runtime) write to the local filesystem. In serverless environments (e.g., Vercel), local disk is ephemeral. Use object storage (S3, GCS, etc.) for persistence in production.
- The TTS route runs in the Edge runtime and reads `OPENAI_API_KEY` from env. Ensure you set it in your host’s environment configuration.

## Optional Python demos (Not in use)

- `tts.py`: Streams TTS audio from OpenAI. Requires `OPENAI_API_KEY` in the environment and Python packages from the `openai` SDK.


## Known issues / TODO

- 3-second end-of-turn delay (pause mic → auto-activate OpenAI TTS): Frontend UI is present, but the behavior is not functioning reliably. Intended flow: after an endpoint is detected or ~3 seconds of silence, pause the microphone and Soniox stream, flush the queued translation, call `POST /api/tts`, play the audio, then resume the mic. Needs robust silence/endpoint detection, debouncing, and pause/resume state handling in `app/page.tsx`.

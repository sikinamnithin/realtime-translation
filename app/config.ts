// API Configuration
export const config = {
  // Soniox API for speech recognition (exposed to client)
  SONIOX_API_KEY: process.env.NEXT_PUBLIC_SONIOX_API_KEY || "",
  SONIOX_WEBSOCKET_URL:
    "wss://stt-rt.soniox.com/transcribe-websocket",

  // OpenAI API for text-to-speech
  OPENAI_API_KEY: process.env.OPENAI_API_KEY || "",


  // Voice IDs for different languages (multilingual support)
  VOICES: {
    english: "pNInz6obpgDQGcFmaJgB",
    spanish: "21m00Tcm4TlvDq8ikWAM",
  },
}
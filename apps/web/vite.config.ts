import https from 'node:https'
import { defineConfig, type Plugin } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

const decisionApiTarget = process.env.DECISION_API_URL || 'http://localhost:5002'
const authApiTarget = process.env.AUTH_API_URL || 'http://localhost:5000'

/**
 * Built-in Vite dev middleware for `/api/sinhala-tts` so live on-the-fly Sinhala TTS
 * works immediately during `npm run dev` even if the Port 5002 Decision API is not running.
 */
function liveSinhalaTtsDevPlugin(): Plugin {
  const memCache = new Map<string, Buffer>()
  return {
    name: 'live-sinhala-tts-dev',
    configureServer(server) {
      server.middlewares.use('/api/sinhala-tts', (req, res) => {
        try {
          const urlObj = new URL(req.url || '', 'http://localhost')
          const rawText = (urlObj.searchParams.get('text') || '').trim().slice(0, 240)
          // Replace sentence-splitting punctuation (. ! ? ...) with comma pauses so upstream TTS
          // emits 1 unbroken MP3 stream instead of multi-LAME concatenated streams that WebAudio truncates
          const text = rawText
            .replace(/[.!?…;:—–]+/g, ', ')
            .replace(/(?:,\s*){2,}/g, ', ')
            .replace(/^[,\s]+|[,\s]+$/g, '')
          if (!text) {
            res.statusCode = 400
            res.end('Missing text')
            return
          }

          if (memCache.has(text)) {
            res.setHeader('Content-Type', 'audio/mpeg')
            res.setHeader('Cache-Control', 'public, max-age=86400')
            res.end(memCache.get(text))
            return
          }

          const ttsUrl =
            'https://translate.google.com/translate_tts?ie=UTF-8&tl=si&client=tw-ob&q=' +
            encodeURIComponent(text)

          https
            .get(
              ttsUrl,
              {
                headers: {
                  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
                },
              },
              (upstream) => {
                if (upstream.statusCode !== 200) {
                  upstream.resume()
                  res.statusCode = 502
                  res.end('TTS upstream error')
                  return
                }
                const chunks: Buffer[] = []
                upstream.on('data', (c: Buffer) => chunks.push(c))
                upstream.on('end', () => {
                  const buf = Buffer.concat(chunks)
                  if (memCache.size > 160) {
                    const first = memCache.keys().next().value
                    if (first) memCache.delete(first)
                  }
                  memCache.set(text, buf)
                  res.setHeader('Content-Type', 'audio/mpeg')
                  res.setHeader('Cache-Control', 'public, max-age=86400')
                  res.end(buf)
                })
              }
            )
            .on('error', () => {
              res.statusCode = 502
              res.end('TTS network error')
            })
        } catch {
          res.statusCode = 500
          res.end('TTS internal error')
        }
      })
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), liveSinhalaTtsDevPlugin()],
  server: {
    host: true,
    port: 5173,
    watch: {
      usePolling: process.env.CHOKIDAR_USEPOLLING === 'true',
    },
    proxy: {
      '/api/telemetry': {
        target: decisionApiTarget,
        changeOrigin: true,
      },
      '/api': {
        target: authApiTarget,
        changeOrigin: true,
      },
    },
  },
})

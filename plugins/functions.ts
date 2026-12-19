import type { IncomingMessage, ServerResponse } from 'node:http'
import { loadEnv, type Connect, type Plugin } from 'vite'
import chat from '../netlify/functions/chat.js'
import contact from '../netlify/functions/contact.js'
import mcp from '../netlify/functions/mcp.js'

type Handler = (req: Request, context: { ip?: string }) => Promise<Response>

/** the functions' settings (see .env.example) */
const FUNCTION_ENV = ['ANTHROPIC_API_KEY', 'CHAT_MODEL', 'MCP_TOKEN', 'RESEND_API_KEY', 'CONTACT_TO_EMAIL', 'CONTACT_FROM_EMAIL']

/**
 * The site's functions (netlify/functions: the cube's chat, the contact form and the MCP endpoint) on `npm run dev` and
 * `npm run preview`, at the same /api paths as on Netlify. They take a web Request and return a Response
 * (streamed, for the chat), so this only translates to and from Node's. Their keys come from .env.local
 * (or the shell, which wins); Vite restarts when an .env file changes, which reloads them.
 */
export function functions(): Plugin {
  const routes: Record<string, Handler> = { '/api/chat': chat, '/api/contact': contact, '/mcp': mcp }
  const mount = (middlewares: Connect.Server) =>
    middlewares.use(async (req, res, next) => {
      const handler = routes[(req.url ?? '').split('?')[0]]
      if (!handler) return next()
      try {
        await send(await handler(await toRequest(req), { ip: req.socket.remoteAddress }), res)
      } catch (err) {
        next(err)
      }
    })
  return {
    name: 'site-functions',
    config(_, { mode }) {
      // what the shell set, once (process.env outlives restarts); the files are re-read every time
      const g = globalThis as { __shellEnv?: Record<string, string | undefined> }
      const shell = (g.__shellEnv ??= Object.fromEntries(FUNCTION_ENV.map((k) => [k, process.env[k]])))
      for (const key of FUNCTION_ENV) if (shell[key] === undefined) delete process.env[key]
      const files = loadEnv(mode, process.cwd(), '')
      for (const key of FUNCTION_ENV) {
        const value = shell[key] ?? files[key]
        if (value) process.env[key] = value
      }
    },
    configureServer: (server) => void mount(server.middlewares),
    configurePreviewServer: (server) => void mount(server.middlewares),
  }
}

async function toRequest(req: IncomingMessage) {
  const headers = new Headers()
  for (const [key, value] of Object.entries(req.headers)) {
    if (value === undefined || key.startsWith(':') || ['host', 'connection', 'content-length', 'transfer-encoding'].includes(key)) continue
    for (const v of Array.isArray(value) ? value : [value]) headers.append(key, v)
  }
  const chunks: Buffer[] = []
  for await (const chunk of req) chunks.push(chunk as Buffer)
  return new Request(`http://${req.headers.host ?? 'localhost'}${req.url}`, {
    method: req.method,
    headers,
    body: chunks.length && req.method !== 'GET' && req.method !== 'HEAD' ? Buffer.concat(chunks) : undefined,
  })
}

async function send(response: Response, res: ServerResponse) {
  res.statusCode = response.status
  response.headers.forEach((value, key) => res.setHeader(key, value))
  if (!response.body) return void res.end()
  res.flushHeaders()
  const reader = response.body.getReader()
  // the visitor closed the panel or the page mid-reply: stop reading upstream
  res.on('close', () => {
    if (!res.writableFinished) reader.cancel().catch(() => {})
  })
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      res.write(value)
    }
  } catch {
    // the stream was cut short; end what we have
  }
  res.end()
}

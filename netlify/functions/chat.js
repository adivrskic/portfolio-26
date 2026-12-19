// The cube's live chat: streams Claude's replies (server-sent events) to the chat panel.
// Required env: ANTHROPIC_API_KEY. Optional: CHAT_MODEL.
import { createHmac, timingSafeEqual } from 'node:crypto'
import { allowedOrigin, clientIp, cors, env, json, preflight, rateLimit } from '../lib/http.js'
import { CHAT_PROMPT, MODEL } from '../lib/qb.js'

// What Qb knows, and its model, are in ../lib/qb.js (shared with the MCP endpoint). The token budget and
// history caps are pinned server-side: the client only supplies the conversation and its local time.
const MAX_TOKENS = 1000
const MAX_MESSAGES = 40
/** a visitor's message (the chat's input takes 1000), and a reply of Qb's sent back with the conversation */
const MAX_QUESTION_CHARS = 1000
const MAX_REPLY_CHARS = 8000
/** the whole conversation sent along at most: the oldest messages go first (bounds the cost of a call) */
const MAX_TOTAL_CHARS = 24000
/** a request any bigger than a full conversation isn't one */
const MAX_BODY_BYTES = 200_000

// best effort, per instance of the function (Netlify's own limit, per visitor across every instance, is in
// the config at the end)
const limited = rateLimit(20, 10 * 60 * 1000)

// ── Qb's replies are signed. The browser sends the whole conversation each turn, so without this anyone
// could put words in Qb's mouth (a made-up earlier reply that "agreed" to something). Each reply's
// signature covers it and the question it answered, keyed by a secret only this function has (derived from
// the API key, so there is nothing more to set up); a reply sent back that doesn't check out is left out. ──
const signingKey = () => createHmac('sha256', env('ANTHROPIC_API_KEY')).update('qb/replies/v1').digest()
const sign = (question, reply) =>
  createHmac('sha256', signingKey()).update(question).update('\u0000').update(reply).digest('base64url')

function signed(question, reply, sig) {
  if (typeof sig !== 'string' || sig.length > 64) return false
  const want = Buffer.from(sign(question, reply))
  const got = Buffer.from(sig)
  return want.length === got.length && timingSafeEqual(want, got)
}

/** the reply streamed on as it arrives and, once it is whole, its signature (an event of our own) */
function withSignature(stream, question) {
  const decoder = new TextDecoder()
  const encoder = new TextEncoder()
  let buffer = ''
  let text = ''
  let whole = false
  const read = (line) => {
    if (!line.startsWith('data:')) return
    try {
      const e = JSON.parse(line.slice(5))
      if (e.type === 'content_block_delta' && e.delta?.type === 'text_delta') text += e.delta.text
      else if (e.type === 'message_stop') whole = true
    } catch {
      // not an event of the reply's
    }
  }
  return stream.pipeThrough(
    new TransformStream({
      transform(chunk, controller) {
        controller.enqueue(chunk)
        buffer += decoder.decode(chunk, { stream: true })
        const lines = buffer.split('\n')
        buffer = lines.pop() ?? ''
        lines.forEach(read)
      },
      flush(controller) {
        read(buffer + decoder.decode())
        if (!whole || !text) return
        const sig = sign(question, text)
        controller.enqueue(encoder.encode(`event: qb_signature\ndata: ${JSON.stringify({ type: 'qb_signature', sig })}\n\n`))
      },
    }),
  )
}

export default async (req, context) => {
  if (req.method === 'OPTIONS') return preflight(req)
  if (req.method !== 'POST') return json(405, { error: 'Method not allowed' }, req)
  if (!allowedOrigin(req)) return json(403, { error: 'Forbidden' }, req)
  if (limited(clientIp(req, context))) return json(429, { error: 'Too many requests — slow down a little.' }, req)
  if (Number(req.headers.get('content-length') ?? 0) > MAX_BODY_BYTES) return json(413, { error: 'Too large' }, req)

  const apiKey = env('ANTHROPIC_API_KEY')
  if (!apiKey) return json(500, { error: 'API key not configured', code: 'no-key' }, req)

  let body
  try {
    body = await req.json()
  } catch {
    return json(400, { error: 'Invalid JSON' }, req)
  }

  // The conversation: the visitor's messages, and only those replies of Qb's it really sent (signed, to
  // the question before them). It has to end with the question being asked now.
  const raw = Array.isArray(body?.messages) ? body.messages : []
  if (raw.length === 0 || raw.length > MAX_MESSAGES) return json(400, { error: 'Invalid messages' }, req)
  if (raw[raw.length - 1]?.role !== 'user') return json(400, { error: 'Nothing was asked' }, req)
  const messages = []
  // (consecutive messages of one side, e.g. a question whose answer never came and the next one, go as one)
  const add = (role, content) => {
    const prev = messages[messages.length - 1]
    if (prev?.role === role) prev.content += `\n\n${content}`
    else messages.push({ role, content })
  }
  let question = null
  for (const m of raw) {
    if (!m || typeof m.content !== 'string') return json(400, { error: 'Invalid message content' }, req)
    if (m.role === 'user') {
      const content = m.content.trim().slice(0, MAX_QUESTION_CHARS)
      if (!content) return json(400, { error: 'Invalid message content' }, req)
      question = content
      add('user', content)
    } else if (m.role === 'assistant') {
      if (question !== null && m.content.length <= MAX_REPLY_CHARS && signed(question, m.content, m.sig)) add('assistant', m.content)
    } else {
      return json(400, { error: 'Invalid message role' }, req)
    }
  }
  let total = messages.reduce((n, m) => n + m.content.length, 0)
  while (total > MAX_TOTAL_CHARS && messages.length > 1) total -= messages.shift().content.length
  while (messages.length && messages[0].role !== 'user') messages.shift()
  if (!messages.length) return json(400, { error: 'The conversation must start with the visitor' }, req)

  // the visitor's clock, as the chat sends it ("9:41 PM"); anything else is ignored
  const time = typeof body.localTime === 'string' ? body.localTime.trim() : ''
  const localTime = /^\d{1,2}:\d{2}\s?[AP]M$/i.test(time) ? time : 'unknown'

  let upstream
  try {
    upstream = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-api-key': apiKey, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({
        model: env('CHAT_MODEL') || MODEL,
        max_tokens: MAX_TOKENS,
        // the long prompt is cached between turns; the visitor's time comes after the cache point
        system: [
          { type: 'text', text: CHAT_PROMPT, cache_control: { type: 'ephemeral' } },
          { type: 'text', text: `LOCAL_TIME: ${localTime}` },
        ],
        messages,
        stream: true,
      }),
      // the visitor gone (the tab closed), the reply stops too
      signal: req.signal,
    })
  } catch {
    return json(502, { error: 'Failed to reach the Anthropic API' }, req)
  }

  if (!upstream.ok || !upstream.body) {
    const detail = await upstream.text().catch(() => '')
    console.error('Anthropic error:', upstream.status, detail.slice(0, 500))
    return json(502, { error: 'The model is unavailable right now' }, req)
  }

  // the event stream straight through, signed at the end
  return new Response(withSignature(upstream.body, question), {
    status: 200,
    headers: { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', ...cors(req) },
  })
}

export const config = {
  path: '/api/chat',
  // Netlify's own limit, per visitor across every instance (blocked with a 429)
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ['ip', 'domain'] },
}

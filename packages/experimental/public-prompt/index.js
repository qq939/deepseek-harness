// @deepseek-ai/dsh-public-prompt — Host half
// One user-editable public prompt shared by every Session. The text lives in
// $DSH_HOME/PERSONA.md and is registered as a global systemPrompt section.
import fs from 'node:fs'

export const name = 'public-prompt'
export const inject = ['webServer', 'systemPrompt']

const DEFAULT_TEXT = `KVM Live is built in. The GLKVM is physically wired to the computer the user calls "GPU" (the user may change the wiring target at any time — always trust the current KVM Live screen, not the name). Whenever a task concerns that computer, its screen, "KVM Live", or "GPU", use the kvm_live tool first: action="status" for connection state, action="look" for a fresh screenshot (view the returned path with read_image), and action="goal" to delegate a concrete instruction to the KVM Live planner. Do not claim anything about that computer without calling kvm_live.`

/**
 * Register the person file, its settings API and the shared prompt section.
 * @param ctx - host context carrying webServer and systemPrompt.
 */
export function apply(ctx) {
  const dshHome = process.env.DSH_HOME || (process.env.HOME || '') + '/.dsh'
  const file = dshHome + '/PERSONA.md'

  const readText = () => {
    try { return fs.readFileSync(file, 'utf8') } catch { return '' }
  }

  try {
    if (!fs.existsSync(file)) {
      fs.mkdirSync(dshHome, { recursive: true })
      fs.writeFileSync(file, DEFAULT_TEXT + '\n', { mode: 0o600 })
      try { fs.chmodSync(file, 0o600) } catch {}
    }
  } catch (e) {
    try { console.error('[public-prompt] could not create PERSONA.md:', String(e.message || e)) } catch {}
  }

  // A global section (not a preset persona). Every Session — standard,
  // creator, QQ/IM or KVM Live — gets the same text. The callback is read at
  // each assembly, so saving in Settings affects the next turn.
  ctx.systemPrompt.section({
    name: 'public-prompt',
    order: 9000,
    text: () => readText().trim(),
    interpolate: false,
    retirement: 'The public prompt no longer applies.',
  })

  function json(res, code, obj) {
    res.writeHead(code, { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' })
    res.end(JSON.stringify(obj))
  }

  function readBody(req) {
    return new Promise((resolve, reject) => {
      const chunks = []
      let size = 0
      req.on('data', (chunk) => {
        size += chunk.length
        if (size > 262144) { reject(new Error('body too large')); req.destroy(); return }
        chunks.push(chunk)
      })
      req.on('end', () => {
        try { resolve(JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}')) } catch (error) { reject(error) }
      })
      req.on('error', reject)
    })
  }

  async function handle(req, res) {
    try {
      const url = new URL(req.url, 'http://localhost')
      if (url.pathname === '/api/public-prompt' && req.method === 'GET') {
        return json(res, 200, { ok: true, text: readText(), path: file, defaultValue: DEFAULT_TEXT })
      }
      if (url.pathname === '/api/public-prompt' && req.method === 'POST') {
        let body
        try { body = await readBody(req) } catch (error) { return json(res, 400, { ok: false, error: 'bad JSON' }) }
        if (typeof body.text !== 'string') return json(res, 400, { ok: false, error: 'text must be a string' })
        try {
          fs.mkdirSync(dshHome, { recursive: true })
          fs.writeFileSync(file, body.text)
          try { fs.chmodSync(file, 0o600) } catch {}
        } catch (error) {
          return json(res, 500, { ok: false, error: String(error.message || error) })
        }
        return json(res, 200, { ok: true, text: readText(), path: file })
      }
      res.writeHead(404, { 'content-type': 'text/plain' })
      res.end('not found')
    } catch (error) {
      try { json(res, 500, { ok: false, error: String(error.message || error) }) } catch {}
    }
  }

  ctx.effect(() => ctx.webServer.register({ kind: 'prefix', path: '/api/public-prompt', auth: 'required', handler: handle }), 'public-prompt routes')
}

import { mail } from './email.js'

const challenge = '__Host-tic-code'
const session = '__Host-tic-beheer'
const lifetime = 8 * 60 * 60

function cookie(name, value, seconds) {
  return name + '=' + value + '; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age=' + seconds
}

function token(request, name) {
  const part = request.headers.get('Cookie')?.split(/;\s*/).find(item => item.startsWith(name + '='))
  const value = part?.slice(name.length + 1)
  return /^[a-f0-9]{64}$/.test(value) ? value : null
}

function hex(bytes) {
  return Array.from(bytes, byte => byte.toString(16).padStart(2, '0')).join('')
}

function randomToken() {
  return hex(crypto.getRandomValues(new Uint8Array(32)))
}

async function hash(value) {
  return hex(new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))))
}

function reply(data, status = 200, cookies = []) {
  const headers = new Headers({ 'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff' })
  for (const item of cookies) headers.append('Set-Cookie', item)
  return Response.json(data, { headers, status })
}

const denied = () => reply({ message: 'Log opnieuw in om de wachtrij te bekijken.' }, 401)

async function issueCode(env, email) {
  const browser = randomToken()
  // Use the same response and cookie shape for unknown addresses.
  const response = reply({ sent: true }, 202, [cookie(challenge, browser, 600)])
  if (typeof email !== 'string' || email.trim().toLowerCase() !== env.MODERATOR_EMAIL) return response
  if (!(await env.LOGIN_CODES.limit({ key: 'moderator' })).success) {
    return reply({ message: 'Wacht een minuut voordat je een nieuwe code aanvraagt.' }, 429)
  }
  const code = String(crypto.getRandomValues(new Uint32Array(1))[0] % 100000000).padStart(8, '0')
  await env.DB.prepare(`
    INSERT INTO moderator_codes(browser_hash, code_hash, expires) VALUES(?, ?, unixepoch() + 600)
  `).bind(await hash(browser), await hash(browser + code)).run()
  await mail(env, 'Je inlogcode voor Mijn tic & ik',
    'Je eenmalige inlogcode is ' + code + '.\n\nVul de code binnen 10 minuten in in de browser waarin je hem hebt aangevraagd. Deel de code met niemand.\n\nGeen code aangevraagd? Negeer deze e-mail.')
  return response
}

async function verifyCode(env, browser, code) {
  const invalid = () => reply({ message: 'Deze code klopt niet of is verlopen. Probeer het opnieuw of vraag een nieuwe code aan.' }, 400)
  if (!browser || typeof code !== 'string' || !/^\d{8}$/.test(code)) return invalid()
  const browserHash = await hash(browser)
  // Consume the correct code atomically. Only one concurrent request can win.
  const match = await env.DB.prepare(`
    DELETE FROM moderator_codes WHERE browser_hash = ? AND code_hash = ?
    AND expires > unixepoch() AND attempts > 0 RETURNING browser_hash
  `).bind(browserHash, await hash(browser + code)).first()
  if (!match) {
    await env.DB.prepare('UPDATE moderator_codes SET attempts = attempts - 1 WHERE browser_hash = ? AND attempts > 0')
      .bind(browserHash).run()
    return invalid()
  }
  const value = randomToken()
  await env.DB.prepare('INSERT INTO moderator_sessions VALUES(?, unixepoch() + ?)')
    .bind(await hash(value), lifetime).run()
  return reply({ signedIn: true }, 200, [cookie(challenge, '', 0), cookie(session, value, lifetime)])
}

export async function moderate(request, env) {
  const url = new URL(request.url)
  const path = url.pathname.slice('/api/beheer'.length)
  const post = request.method === 'POST'
  if (post) {
    if (request.headers.get('origin') !== url.origin
      || request.headers.get('content-type')?.split(';')[0] !== 'application/json'
      || Number(request.headers.get('content-length')) > 1024) {
      return reply({ message: 'Ongeldig verzoek.' }, 403)
    }
    if (path === '/code' || path === '/inloggen') {
      const data = await request.json().catch(() => null)
      if (path === '/code') return issueCode(env, data?.email)
      return verifyCode(env, token(request, challenge), data?.code)
    }
  }
  const value = token(request, session)
  if (!value) return denied()
  const key = await hash(value)
  if (post && path === '/uitloggen') {
    await env.DB.prepare('DELETE FROM moderator_sessions WHERE token_hash = ?').bind(key).run()
    return reply({ signedIn: false }, 200, [cookie(session, '', 0)])
  }
  const valid = await env.DB.prepare('SELECT 1 FROM moderator_sessions WHERE token_hash = ? AND expires > unixepoch()')
    .bind(key).first()
  if (!valid) return denied()
  if (!path && request.method === 'GET') {
    const { results } = await env.DB.prepare('SELECT id, title FROM tics WHERE published = 0 ORDER BY id').all()
    return reply(results)
  }
  const action = path.match(/^\/(\d{1,15})\/(goedkeuren|afwijzen)$/)
  if (post && action) {
    const query = action[2] === 'goedkeuren'
      ? 'UPDATE tics SET published = 1 WHERE id = ? AND published = 0 RETURNING id'
      : 'DELETE FROM tics WHERE id = ? AND published = 0 RETURNING id'
    const result = await env.DB.prepare(query).bind(Number(action[1])).first()
    return result ? reply(result) : reply({ message: 'Deze tic staat niet meer in de wachtrij.' }, 409)
  }
  return reply({ message: 'Niet gevonden.' }, 404)
}

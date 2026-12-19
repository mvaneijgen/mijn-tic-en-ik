import { notify, maintain } from './email.js'
import { moderate } from './moderation.js'

const headers = {
  'Cache-Control': 'no-store',
  'X-Content-Type-Options': 'nosniff',
}

function json(data, status = 200) {
  return Response.json(data, { status, headers })
}

function error(message, status) {
  return json({ message }, status)
}

async function submit(request, env, ctx) {
  const size = Number(request.headers.get('content-length'))
  if (!size || size > 4096) return error('Houd je tic kort.', 413)
  const data = await request.json().catch(() => null)
  if (typeof data?.title !== 'string' || Object.keys(data).length !== 1) {
    return error('Vul alleen je tic in.', 400)
  }
  const title = data.title.normalize('NFC').trim().replace(/\s+/gu, ' ')
  if (title.length < 3 || title.length > 400 || /\p{Cc}/u.test(title)) {
    return error('Gebruik 3 tot 400 tekens.', 400)
  }
  if (/@|https?:|www\.|\b[\w-]+\.(nl|com|org|net|be|eu)\b|(?:\d[ ().+-]*){7}/iu.test(title)) {
    return error('Laat contactgegevens, gebruikersnamen en links weg.', 400)
  }
  // No visitor IDs. Apply a shared limit per Cloudflare location.
  if (!(await env.SUBMISSIONS.limit({ key: 'all' })).success) {
    return error('Het is even druk. Probeer het over een minuut opnieuw.', 429)
  }
  const inserted = await env.DB.prepare('INSERT INTO tics (title) VALUES (?) ON CONFLICT(title) DO NOTHING RETURNING id')
    .bind(title).first()
  if (inserted && env.MODERATOR_EMAIL) {
    // The durable queue retries delivery if the mail service is unavailable.
    ctx.waitUntil(notify(env, inserted.id).catch(() => {}))
  }
  // Identical response for duplicates, including unpublished ones.
  return json({ received: true }, 202)
}

async function handle(request, env, ctx) {
  const { hostname, pathname } = new URL(request.url)
  if (hostname === 'mvaneijgen.nl' && /^\/mijn-tic-en-ik(?:\/|$)/.test(pathname)) {
    if (!['GET', 'HEAD'].includes(request.method)) return error('Ongeldig verzoek.', 405)
    // Only carry known public routes across domains, never search terms or query parameters.
    const path = pathname.slice('/mijn-tic-en-ik'.length).replace(/\/$/, '')
    const target = /^\/(alle-tics|mijn-tics|over|contact|submit|tic\/\d+)$/.test(path) ? path : '/'
    return new Response(null, {
      status: 301,
      headers: {
        'Location': 'https://mijn-tic-en-ik.mvaneijgen.nl' + target,
        'Referrer-Policy': 'no-referrer',
      },
    })
  }

  if (pathname === '/api/beheer' || pathname.startsWith('/api/beheer/')) return moderate(request, env)

  const collection = pathname === '/api/tics'
  const reaction = pathname.match(/^\/api\/tics\/([1-9]\d{0,14})\/react$/)
  if (collection && request.method === 'GET') {
    const { results } = await env.DB.prepare(
      'SELECT id, title, reactions FROM tics WHERE published = 1 ORDER BY id DESC',
    ).all()
    return json(results)
  }
  if (request.method !== 'POST' || (!collection && !reaction)) {
    return error('Niet gevonden.', 404)
  }
  // A cross-origin browser cannot send JSON without a successful preflight.
  if (request.headers.get('content-type')?.split(';')[0] !== 'application/json'
    || request.headers.get('sec-fetch-site') === 'cross-site') {
    return error('Ongeldig verzoek.', 403)
  }
  if (collection) return submit(request, env, ctx)

  if (!(await env.REACTIONS.limit({ key: 'all' })).success) {
    return error('Probeer het over een minuut opnieuw.', 429)
  }
  const result = await env.DB.prepare(
    'UPDATE tics SET reactions = reactions + 1 WHERE id = ? AND published = 1 RETURNING reactions',
  ).bind(Number(reaction[1])).first()
  return result ? json(result) : error('Tic niet gevonden.', 404)
}

export default {
  async scheduled(_event, env) {
    if (env.MODERATOR_EMAIL) await maintain(env)
  },

  async fetch(request, env, ctx) {
    try {
      return await handle(request, env, ctx)
    }
    catch {
      return error('Dat lukte even niet. Probeer het straks opnieuw.', 503)
    }
  },
}

import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from '../worker/index.js'

function setup() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/0001_tics.sql', 'utf8'))
  db.exec(readFileSync('migrations/0002_moderation.sql', 'utf8'))
  const allowed = { limit: () => ({ success: true }) }
  const env = {
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql)
        return {
          all: () => ({ results: stmt.all() }),
          run: () => stmt.run(),
          bind: (...params) => ({
            run: () => stmt.run(...params),
            first: () => stmt.get(...params),
          }),
        }
      },
    },
    SUBMISSIONS: allowed,
    REACTIONS: allowed,
    LOGIN_CODES: allowed,
  }
  const tasks = []
  function call(body, path = '', headers = {}) {
    const options = body === undefined ? {} : {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(JSON.stringify(body))), ...headers },
      body: JSON.stringify(body),
    }
    return worker.fetch(new Request('https://example.org/api/tics' + path, options), env, { waitUntil: task => tasks.push(task) })
  }
  const messages = []
  env.EMAIL = { send: async mail => messages.push(mail) }
  function admin(path = '', data, cookie = '', origin = 'https://example.org') {
    return worker.fetch(new Request('https://example.org/api/beheer' + path, {
      method: data ? 'POST' : 'GET',
      headers: { cookie, origin, 'content-type': 'application/json' },
      body: JSON.stringify(data),
    }), env)
  }
  return { db, call, env, messages, tasks, admin }
}

test('moderation, deduplication and aggregate counts without author metadata', async () => {
  const { db, call } = setup()
  const title = 'Ik tel de treden.'
  assert.equal((await call({ title })).status, 202)
  assert.equal((await call({ title: '  Ik tel de  treden. ' })).status, 202)
  const pending = db.prepare('select * from tics where published = 0').all()
  assert.equal(pending.length, 1)
  assert.deepEqual(Object.keys(pending[0]), ['id', 'title', 'reactions', 'published'])
  const path = '/' + pending[0].id + '/react'
  assert.equal((await call({}, path)).status, 404)
  assert.equal((await (await call()).json()).some(tic => tic.title === title), false)
  db.exec('update tics set published = 1')
  assert.deepEqual(await (await call({}, path)).json(), { reactions: 1 })
  const response = await call()
  assert.equal(response.headers.get('set-cookie'), null)
  assert.deepEqual((await response.json())[0], { id: pending[0].id, title, reactions: 1 })
})

test('rejects invalid submissions, contact details and cross-site writes', async () => {
  const { env, call } = setup()
  for (const title of [null, 5, ' ', 'a'.repeat(401), '0612345678', 'www.test.org', 'test@example.org']) {
    assert.equal((await call({ title })).status, 400)
  }
  const data = { title: 'Ik tel.' }
  assert.equal((await call({ ...data, published: 1 })).status, 400)
  assert.equal((await call(data, '', { 'sec-fetch-site': 'cross-site' })).status, 403)
  assert.equal((await call(data, '', { 'content-type': 'text/plain' })).status, 403)
  env.SUBMISSIONS.limit = () => ({ success: false })
  assert.equal((await call(data)).status, 429)
})

test('old site redirects only its own public routes, without sending search terms', async () => {
  const request = path => worker.fetch(new Request('https://mvaneijgen.nl' + path), {})
  for (const [path, destination] of [
    ['', '/'], ['/', '/'], ['/alle-tics/?zoek=privé', '/alle-tics'], ['/submit/', '/submit'],
    ['/tic/29/', '/tic/29'], ['//example.org/', '/'], ['/index.html', '/'],
  ]) {
    const response = await request('/mijn-tic-en-ik' + path)
    assert.equal(response.status, 301)
    assert.equal(response.headers.get('Location'), 'https://mijn-tic-en-ik.mvaneijgen.nl' + destination)
    assert.equal(response.headers.get('Referrer-Policy'), 'no-referrer')
  }
  assert.equal((await request('/mijn-tic-en-ik-extra')).status, 404)
  assert.equal((await request('/contact')).status, 404)
})

test('one generic email for a new tic, retry on failure, no duplicate or personal content', async () => {
  const { db, env, call, messages, tasks } = setup()
  env.MODERATOR_EMAIL = 'test@example.org'
  const title = 'Ik tel altijd mijn boekenkasten.'
  const deliver = env.EMAIL.send
  env.EMAIL.send = async () => { throw new Error('offline') }
  assert.equal((await call({ title })).status, 202)
  await Promise.all(tasks)
  assert.equal(db.prepare('SELECT count(*) FROM notification_queue').get()['count(*)'], 1)
  env.EMAIL.send = deliver
  db.exec('UPDATE notification_queue SET retry_after = 0')
  await worker.scheduled(null, env)
  await call({ title })
  await Promise.all(tasks)
  await worker.scheduled(null, env)
  assert.equal(messages.length, 1)
  assert.equal(messages[0].to, env.MODERATOR_EMAIL)
  assert.match(messages[0].text, /\/beheer/)
  assert.equal(JSON.stringify(messages[0]).includes(title), false)
})

test('login codes expire, are browser-bound, single-use and stop after five misses', async () => {
  const { db, admin, messages, env } = setup()
  env.MODERATOR_EMAIL = 'test@example.org'
  assert.equal((await admin()).status, 401)
  assert.equal((await admin('/1/afwijzen', {})).status, 401)
  assert.equal((await admin('/code', { email: 'other@example.org' })).status, 202)
  assert.equal(messages.length, 0)
  async function issue() {
    const res = await admin('/code', { email: env.MODERATOR_EMAIL })
    const cookie = res.headers.get('set-cookie').split(';')[0]
    const code = messages.at(-1).text.match(/\d{8}/)[0]
    return { cookie, code }
  }
  const first = await issue()
  assert.equal((await admin('/inloggen', { code: first.code })).status, 400)
  const wrong = first.code === '00000000' ? '11111111' : '00000000'
  for (let i = 0; i < 5; i++) await admin('/inloggen', { code: wrong }, first.cookie)
  assert.equal((await admin('/inloggen', { code: first.code }, first.cookie)).status, 400)
  const second = await issue()
  db.exec('UPDATE moderator_codes SET expires = 0')
  assert.equal((await admin('/inloggen', { code: second.code }, second.cookie)).status, 400)
  const { cookie, code } = await issue()
  const login = await admin('/inloggen', { code }, cookie)
  assert.equal(login.status, 200)
  assert.equal((await admin('/inloggen', { code }, cookie)).status, 400)
  const session = login.headers.getSetCookie().find(item => item.startsWith('__Host-tic-beheer='))
  assert.match(session, /Secure; HttpOnly; SameSite=Strict/)
  const key = session.split(';')[0]
  assert.equal((await admin('', undefined, key)).status, 200)
  assert.equal((await admin('/1/afwijzen', {}, key, 'https://elsewhere.test')).status, 403)
  assert.equal((await admin('/1/afwijzen', {}, key)).status, 409)
  assert.equal((await admin('/uitloggen', {}, key)).status, 200)
  assert.equal((await admin('', undefined, key)).status, 401)
})

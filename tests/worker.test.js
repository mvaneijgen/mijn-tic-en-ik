import test from 'node:test'
import assert from 'node:assert/strict'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import worker from '../worker/index.js'

function setup() {
  const db = new DatabaseSync(':memory:')
  db.exec(readFileSync('migrations/0001_tics.sql', 'utf8'))
  const allowed = { limit: () => ({ success: true }) }
  const env = {
    DB: {
      prepare(sql) {
        const stmt = db.prepare(sql)
        return {
          all: () => ({ results: stmt.all() }),
          bind: (...params) => ({
            run: () => stmt.run(...params),
            first: () => stmt.get(...params),
          }),
        }
      },
    },
    SUBMISSIONS: allowed,
    REACTIONS: allowed,
  }
  function call(body, path = '', headers = {}) {
    const options = body === undefined ? {} : {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'content-length': String(Buffer.byteLength(JSON.stringify(body))), ...headers },
      body: JSON.stringify(body),
    }
    return worker.fetch(new Request('https://example.org/api/tics' + path, options), env)
  }
  return { db, call, env }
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

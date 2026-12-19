export const sender = 'beheer@tic-post.mvaneijgen.nl'

export function mail(env, subject, text) {
  return env.EMAIL.send({
    from: { name: 'Mijn tic & ik', email: sender },
    to: env.MODERATOR_EMAIL,
    subject,
    text,
  })
}

export async function notify(env, id) {
  // Claim the job before sending, so a cron run and a submission cannot race.
  const job = await env.DB.prepare(`
    UPDATE notification_queue SET retry_after = unixepoch() + 600
    WHERE tic_id = ? AND retry_after <= unixepoch() RETURNING tic_id
  `).bind(id).first()
  if (!job) return
  await mail(env, 'Nieuwe tic om te beoordelen',
    'Er staat een nieuwe inzending voor je klaar.\n\nBekijk de wachtrij op https://mijn-tic-en-ik.mvaneijgen.nl/beheer\n\nOm de inzender te beschermen staat de tekst alleen in het beheer.')
  await env.DB.prepare('DELETE FROM notification_queue WHERE tic_id = ?').bind(id).run()
}

export async function maintain(env) {
  await env.DB.prepare('DELETE FROM moderator_codes WHERE expires <= unixepoch()').run()
  await env.DB.prepare('DELETE FROM moderator_sessions WHERE expires <= unixepoch()').run()
  const { results } = await env.DB.prepare(
    'SELECT tic_id FROM notification_queue WHERE retry_after <= unixepoch() ORDER BY tic_id LIMIT 10',
  ).all()
  for (const { tic_id } of results) await notify(env, tic_id)
}

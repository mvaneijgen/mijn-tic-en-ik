import { mkdir, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'

// Generate separately. The existing Pages site must work until the Worker is live.
const origin = 'https://mijn-tic-en-ik.mvaneijgen.nl'
const root = '.output/redirects'
await mkdir(root, { recursive: true })
await writeFile(root + '/.nojekyll', '')
for (const path of ['', 'alle-tics', 'mijn-tics', 'over', 'contact', 'submit', '404.html', '200.html']) {
  const fallback = path.endsWith('.html')
  const file = root + '/' + (fallback ? path : (path ? path + '/' : '') + 'index.html')
  const url = origin + '/' + (fallback ? '' : path)
  const detail = fallback
    ? `<script>
const match = location.pathname.match(/^\\/mijn-tic-en-ik\\/tic\\/(\\d+)\\/?$/)
location.replace(match ? '${origin}/tic/' + match[1] : '${url}')
</script>`
    : `<meta http-equiv="refresh" content="0;url=${url}">`
  await mkdir(dirname(file), { recursive: true })
  await writeFile(file, `<!doctype html>
<html lang="nl">
<meta charset="utf-8">
<meta name="referrer" content="no-referrer">
<title>Mijn tic &amp; ik is verhuisd</title>
${detail}
<p><a href="${url}">Ga naar Mijn tic &amp; ik</a></p>
</html>
`)
}

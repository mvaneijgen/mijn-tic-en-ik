<script setup>
useHead({ title: 'Beheer · Mijn tic & ik', meta: [{ name: 'robots', content: 'noindex, nofollow' }] })

const stage = ref('loading')
const email = ref('')
const code = ref('')
const queue = ref([])
const confirmation = ref(null)
const busy = ref(false)
const message = ref('')
const error = ref('')
const codeInput = ref()

function post(action, body = {}) {
  return $fetch('/api/beheer/' + action, { method: 'POST', body })
}

function clear() {
  queue.value = []
  confirmation.value = null
  stage.value = 'email'
  code.value = ''
  email.value = ''
}

async function run(operation) {
  if (busy.value) return
  busy.value = true
  error.value = ''
  message.value = ''
  try {
    await operation()
  }
  catch (err) {
    if (err.status === 401) clear()
    if (stage.value === 'loading') stage.value = 'email'
    error.value = err.data?.message || 'Dat lukte even niet. Probeer het opnieuw.'
  }
  finally {
    busy.value = false
  }
}

async function refresh() {
  confirmation.value = null
  try {
    queue.value = await $fetch('/api/beheer', { cache: 'no-store', retry: 0 })
    stage.value = 'queue'
  }
  catch (err) {
    if (err.status !== 401 || stage.value !== 'loading') throw err
    clear()
  }
}

async function requestCode() {
  await post('code', { email: email.value })
  stage.value = 'code'
  code.value = ''
  await nextTick()
  codeInput.value?.focus()
}

async function login() {
  await post('inloggen', { code: code.value })
  clear()
  await refresh()
}

async function logout() {
  await post('uitloggen')
  clear()
  message.value = 'Je bent uitgelogd.'
}

async function decide() {
  const { id, action } = confirmation.value
  try {
    await post(id + '/' + action)
    queue.value = queue.value.filter(item => item.id !== id)
    message.value = action === 'goedkeuren' ? 'De tic staat nu op de site.' : 'De inzending is verwijderd.'
  }
  catch (err) {
    if (err.status === 409) await refresh()
    throw err
  }
  finally {
    confirmation.value = null
  }
}

function restore(event) {
  if (event.persisted) window.location.reload()
}
onMounted(() => {
  run(refresh)
  window.addEventListener('pageshow', restore)
})
onUnmounted(() => window.removeEventListener('pageshow', restore))
</script>

<template>
  <main class="beheer">
    <header>
      <a href="/">Mijn tic &amp; ik</a>
      <button v-if="stage === 'queue'" :disabled="busy" @click="run(logout)">Uitloggen</button>
    </header>
    <section v-if="stage === 'queue'">
      <div class="heading">
        <h1>Wachtrij ({{ queue.length }})</h1>
        <button :disabled="busy" @click="run(refresh)">Vernieuwen</button>
      </div>
      <p v-if="queue.length">Controleer elke tic op namen, contactgegevens en andere herkenbare details.</p>
      <p v-else>Alles is beoordeeld. Bij een nieuwe tic krijg je een e-mail.</p>
      <article v-for="item in queue" :key="item.id">
        <small>Inzending {{ item.id }}</small>
        <blockquote>{{ item.title }}</blockquote>
        <template v-if="confirmation?.id === item.id">
          <p>{{ confirmation.action === 'goedkeuren' ? 'Deze tic voor iedereen zichtbaar maken?' : 'Deze inzending definitief verwijderen?' }}</p>
          <div class="actions">
            <button class="pill" :disabled="busy" @click="run(decide)">
              {{ confirmation.action === 'goedkeuren' ? 'Ja, publiceren' : 'Ja, verwijderen' }}
            </button>
            <button :disabled="busy" @click="confirmation = null">Annuleren</button>
          </div>
        </template>
        <div v-else class="actions">
          <button class="pill" :disabled="busy" @click="confirmation = { id: item.id, action: 'goedkeuren' }">Goedkeuren</button>
          <button :disabled="busy" @click="confirmation = { id: item.id, action: 'afwijzen' }">Afwijzen</button>
        </div>
      </article>
    </section>
    <p v-else-if="stage === 'loading'">Beheer laden…</p>
    <form v-else-if="stage === 'email'" @submit.prevent="run(requestCode)">
      <h1>Beheer</h1>
      <label for="email">E-mailadres van de beheerder</label>
      <input id="email" v-model.trim="email" type="email" autocomplete="email" required maxlength="254">
      <button class="pill" :disabled="busy">Stuur mij een code</button>
    </form>
    <form v-else @submit.prevent="run(login)">
      <h1>Inloggen</h1>
      <p>Als het adres klopt, ontvang je een code per e-mail. Vul die binnen 10 minuten in deze browser in.</p>
      <label for="code">Inlogcode van 8 cijfers</label>
      <input id="code" ref="codeInput" v-model.trim="code" type="text" inputmode="numeric" pattern="[0-9]{8}" maxlength="8" autocomplete="one-time-code" required>
      <div class="actions">
        <button class="pill" :disabled="busy">Inloggen</button>
        <button type="button" :disabled="busy" @click="stage = 'email'; error = ''">Nieuwe code aanvragen</button>
      </div>
    </form>
    <p v-if="error" role="alert">{{ error }}</p>
    <p role="status">{{ message }}</p>
  </main>
</template>

<style scoped lang="scss">
.beheer {
  max-width: 860px;
  margin: auto;
  padding: clamp(20px, 5vw, 48px);
  font-size: clamp(17px, 2vw, 20px);
}
header, .heading, .actions {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 18px;
}
header { margin-bottom: clamp(64px, 10vh, 130px); }
header a { font-weight: 600; text-decoration: none; }
form { max-width: 520px; text-align: left; }
input {
  display: block;
  width: 100%;
  border-bottom: 3px solid;
  margin: 0 0 28px;
  padding: 8px 0;
  font-size: 1.15em;
}
#code { letter-spacing: 0.22em; font-weight: 600; }
h1 { margin: 0 0 26px; font-size: clamp(34px, 5vw, 52px); }
.heading { margin: 0 0 25px; }
.heading h1 { margin: 0; }
.actions { justify-content: start; gap: 22px; }
button:not(.pill) { text-decoration: underline; text-underline-offset: 4px; padding: 8px 0; }
.pill { font-size: 17px; padding: 12px 24px; }
article { border-top: 2px solid; margin: 36px 0; padding: 26px 0 6px; }
blockquote { margin: 12px 0 24px; font-size: clamp(24px, 4vw, 34px); }
[role="status"]:not(:empty), [role="alert"] {
  position: sticky;
  bottom: 12px;
  padding: 14px 18px;
  margin: 22px 0;
  color: #fff;
  background: #1e1e1e;
}
</style>

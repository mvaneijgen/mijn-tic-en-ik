<script setup>
import { gsap } from 'gsap'

const dialog = ref()
const trigger = ref()
const form = ref()
const back = ref()
const input = ref()
const title = ref('')
const error = ref('')
const sending = ref(false)
const sent = ref(false)
const router = useRouter()
const route = useRoute()
let timeline
let returnFocus

function open() {
  if (dialog.value.open) return
  router.push({ hash: '#delen', query: route.query, state: { fromBubble: true } })
}

function close() {
  if (route.hash !== '#delen') return
  if (history.state.fromBubble) router.back()
  else router.replace({ hash: '', query: route.query })
}

function animate(enter) {
  const panel = dialog.value
  const interrupted = timeline?.isActive()
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  if (enter && !panel.open) {
    returnFocus = document.activeElement
    panel.showModal()
    panel.scrollTop = 0
  }
  if (!panel.open) return

  // Keep the original page mounted. Clip the dialog from the actual bubble
  // bounds so that even a rotated or ultra-wide viewport is fully covered.
  const { x, y, width } = trigger.value.getBoundingClientRect()
  const cx = x + width / 2
  const cy = y + width / 2
  const radius = Math.hypot(Math.max(cx, innerWidth - cx), Math.max(cy, innerHeight - cy))
  const circle = r => 'circle(' + r + 'px at ' + cx + 'px ' + cy + 'px)'
  timeline?.kill()
  if (!interrupted) gsap.set(panel, { clipPath: circle(enter ? width / 2 : radius + 2) })
  timeline = gsap.timeline({
    defaults: { ease: 'power2.inOut' },
    onComplete() {
      if (enter) {
        gsap.set(panel, { clearProps: 'clipPath' })
        if (!sent.value && matchMedia('(pointer: fine)').matches) input.value.focus({ preventScroll: true })
      }
      else {
        panel.close()
        if (!sending.value) {
          title.value = ''
          error.value = ''
          sent.value = false
        }
        const target = returnFocus?.isConnected && !returnFocus.closest('[inert]') && returnFocus !== document.body
          ? returnFocus : trigger.value
        target.focus({ preventScroll: true })
      }
    },
  })
  if (enter) {
    timeline
      .to(panel, { clipPath: circle(radius + 2), duration: 0.6 })
      .fromTo(form.value, { autoAlpha: 0, y: 12 }, { autoAlpha: 1, y: 0, duration: 0.25 }, '-=0.1')
      .fromTo(back.value, { scale: 0, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, ease: 'back.out(1.5)', duration: 0.38 }, '<')
  }
  else {
    timeline
      .to([form.value, back.value], { autoAlpha: 0, duration: 0.15 })
      .to(panel, { clipPath: circle(width / 2), duration: 0.5 })
  }
  if (reduce) timeline.progress(1)
}

onMounted(() => {
  watch(() => route.hash === '#delen', animate, { immediate: true })
})
onBeforeUnmount(() => timeline?.kill())
defineExpose({ open })

async function submit() {
  if (sending.value) return
  sending.value = true
  error.value = ''
  try {
    await $fetch('/api/tics', { method: 'POST', body: { title: title.value } })
    title.value = ''
    if (dialog.value.open) {
      sent.value = true
      back.value.focus({ preventScroll: true })
    }
  }
  catch (err) {
    error.value = err.data?.message || 'Versturen lukt even niet. Probeer het nog eens.'
  }
  finally {
    sending.value = false
    if (!dialog.value.open) {
      title.value = ''
      error.value = ''
    }
  }
}
</script>

<template>
  <button ref="trigger" class="bubble" aria-haspopup="dialog" @click="open">
    <span>Deel jouw tic<br>met de wereld</span>
  </button>
  <dialog ref="dialog" autofocus aria-label="Deel jouw tic met de wereld" @cancel.prevent="close">
    <div ref="form" class="stage">
      <div v-if="sent" role="status" class="message">
        <h1>Dank je wel!</h1>
        <p>Je tic is binnen. We lezen hem eerst even na. Na goedkeuring kan iedereen hem anoniem lezen.</p>
      </div>
      <form v-else autocomplete="off" @submit.prevent="submit">
        <label for="tic">Deel jouw tic met de wereld</label>
        <textarea
          id="tic" ref="input" v-model="title" rows="3" required minlength="3" maxlength="400"
          placeholder="Ik moet altijd…" aria-describedby="privacy" :disabled="sending"
        />
        <div class="hint">
          <p id="privacy">Na controle komt je tic openbaar op de site. Laat namen, plaatsen en andere herkenbare details weg.</p>
          <span>{{ title.length }}/400</span>
        </div>
        <p v-if="error" role="alert">{{ error }}</p>
        <button class="pill" :disabled="sending || title.trim().length < 3">
          {{ sending ? 'Bezig met versturen…' : 'Verstuur anoniem' }}
        </button>
      </form>
    </div>
    <button ref="back" class="bubble back" @click="close"><span>Ga terug!</span></button>
  </dialog>
</template>

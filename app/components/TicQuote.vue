<script setup>
import { gsap } from 'gsap'

const props = defineProps({ item: { type: Object, required: true }, single: Boolean })
const { mine } = useTics()
const busy = ref(false)
const error = ref('')
const recognized = computed(() => mine.value.includes(props.item.id))
const count = ref(props.item.reactions)
let tween
watch(() => props.item.reactions, (value) => {
  tween = gsap.to(count, { value, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 0.4 })
})
onBeforeUnmount(() => tween?.kill())

async function react() {
  if (busy.value || recognized.value) return
  const item = props.item
  busy.value = true
  error.value = ''
  try {
    const data = await $fetch('/api/tics/' + item.id + '/react', { method: 'POST', body: {} })
    item.reactions = data.reactions
    mine.value.push(item.id)
  }
  catch {
    error.value = 'Dat lukte even niet. Probeer het straks opnieuw.'
  }
  finally {
    busy.value = false
  }
}
</script>

<template>
  <article>
    <blockquote>
      <template v-if="single">{{ item.title }}</template>
      <NuxtLink v-else :to="'/tic/' + item.id">{{ item.title }}</NuxtLink>
    </blockquote>
    <div class="meta">
      <slot />
      <div class="recognition">
        <span aria-live="polite">{{ Math.round(count) }}× herkend</span>
        <button class="pill" :disabled="busy || recognized" @click="react">
          {{ recognized ? 'Herkenbaar!' : 'Dit doe ik ook!' }}
        </button>
      </div>
    </div>
    <p v-if="error" role="alert">{{ error }}</p>
  </article>
</template>

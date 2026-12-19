<script setup>
const props = defineProps({ id: { type: Number, default: null } })
const { entries, status } = useTics()
const current = useState('current', () => null)
const previous = useState('previous', () => [])
const selected = computed(() => entries.value.find(tic => tic.id === (props.id ?? current.value)))

function move(direction) {
  const all = entries.value
  if (all.length < 2) return
  if (props.id != null) {
    const index = all.findIndex(tic => tic.id === props.id)
    navigateTo('/tic/' + all[(index + direction + all.length) % all.length].id)
  }
  else if (direction === -1) {
    current.value = previous.value.pop() ?? current.value
  }
  else {
    previous.value.push(current.value)
    const rest = all.filter(tic => tic.id !== current.value)
    current.value = rest[Math.floor(Math.random() * rest.length)].id
  }
}

function onKey(event) {
  if (event.altKey || event.metaKey || event.ctrlKey || document.querySelector('dialog[open], nav.active')) return
  if (event.key === 'ArrowRight') move(1)
  if (event.key === 'ArrowLeft') move(-1)
}

watch(entries, (items) => {
  if (items.length && current.value === null) current.value = items[Math.floor(Math.random() * items.length)].id
}, { immediate: true })
onMounted(() => window.addEventListener('keydown', onKey))
onUnmounted(() => window.removeEventListener('keydown', onKey))
</script>

<template>
  <section class="stage" aria-live="polite">
    <Transition name="quote" mode="out-in">
      <TicQuote v-if="selected" :key="selected.id" :item="selected" :single="id != null">
        <button v-if="entries.length > 1" class="next" @click="move(1)">Volgende tic</button>
      </TicQuote>
      <p v-else-if="status === 'pending'">Tics laden…</p>
      <p v-else>Geen tic gevonden. <NuxtLink to="/alle-tics/">Bekijk alle tics</NuxtLink></p>
    </Transition>
  </section>
</template>

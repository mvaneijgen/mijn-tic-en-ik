<script setup>
import { version } from '../package.json'

const { load, status } = useTics()
const menu = ref(false)
const share = ref()
const route = useRoute()
watch(() => route.fullPath, () => { menu.value = false })
const admin = computed(() => route.name === 'beheer')
onMounted(() => { if (!admin.value) load() })
watch(admin, (active) => { if (!active) load() })
function openForm() {
  menu.value = false
  share.value.open()
}
</script>

<template>
  <NuxtPage v-if="admin" />
  <div v-else class="shell" @keydown.esc="menu = false">
    <main>
      <div v-if="status === 'error' && !['over', 'contact'].includes(route.name)" class="stage">
        <div role="alert">
          <p>De tics laden lukt even niet.</p>
          <button class="pill" @click="load">Probeer opnieuw</button>
        </div>
      </div>
      <NuxtPage v-else />
      <NuxtLink class="logo" to="/" aria-label="Mijn tic en ik, start">Mijn<br>tic&amp;ik</NuxtLink>
    </main>
    <footer>
      <div>
        <h2>Dat doe ik ook!</h2>
        <p>Tel je traptreden? Of lees je een tijdschrift van achter naar voren? Soms kom je er pas achter dat je iets deelt als iemand het vertelt.</p>
        <NuxtLink to="/over/">Over Mijn tic &amp; ik</NuxtLink>
      </div>
      <div>
        <NuxtLink to="/alle-tics/">Bekijk alle tics</NuxtLink>
        <NuxtLink to="/mijn-tics">Mijn tics</NuxtLink>
        <NuxtLink to="/contact/">Contact</NuxtLink>
        <small>Mijn tic &amp; ik · v{{ version.split('.').slice(0, 2).join('.') }}</small>
      </div>
    </footer>
    <button
      class="menu-toggle" :class="{ active: menu }" aria-controls="menu"
      :aria-expanded="menu" :aria-label="menu ? 'Menu sluiten' : 'Menu openen'" @click="menu = !menu"
    ><span /><span /><span /></button>
    <div v-if="menu" class="scrim" @click="menu = false" />
    <nav id="menu" :class="{ active: menu }" :inert="!menu" @click="menu = false">
      <NuxtLink to="/">Start</NuxtLink>
      <button @click="openForm">Voeg een tic toe!</button>
      <NuxtLink to="/alle-tics/">Bekijk alle tics</NuxtLink>
      <NuxtLink to="/mijn-tics">Mijn tics</NuxtLink>
      <NuxtLink to="/over/">Over</NuxtLink>
      <NuxtLink to="/contact/">Contact</NuxtLink>
    </nav>
    <ShareBubble ref="share" />
  </div>
</template>

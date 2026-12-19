<script setup>
useSeoMeta({ robots: 'noindex, nofollow' })
const { entries, mine } = useTics()
</script>

<template>
  <section class="list">
    <h1>Mijn tics</h1>
    <p>Hier zie je waar je op ‘Dit doe ik ook!’ hebt geklikt. Zodra je de pagina herlaadt of sluit, verdwijnt dit lijstje. De teller blijft staan.</p>
    <NuxtLink v-if="!mine.length" to="/alle-tics/">Ontdek welke tics je herkent</NuxtLink>
    <TicQuote v-for="tic in entries.filter(item => mine.includes(item.id))" :key="tic.id" :item="tic" />
  </section>
</template>

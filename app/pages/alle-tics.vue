<script setup>
usePageMeta('Alle tics', 'Blader door alle gedeelde tics en rituelen. Zoek op een woord of kijk welke gewoontes de meeste mensen herkennen.')
const { entries, status } = useTics()
const search = ref('')
const sort = ref('new')
const filtered = computed(() => {
  const items = entries.value.filter(tic => tic.title.toLowerCase().includes(search.value.trim().toLowerCase()))
  if (sort.value === 'old') items.reverse()
  if (sort.value === 'popular') items.sort((a, b) => b.reactions - a.reactions)
  if (sort.value === 'unpopular') items.sort((a, b) => a.reactions - b.reactions)
  return items
})
</script>

<template>
  <section class="list">
    <h1>Alle tics</h1>
    <div class="filters">
      <label>Zoeken <input v-model="search" type="search" autocomplete="off"></label>
      <label>Sorteren
        <select v-model="sort">
          <option value="new">Nieuwste eerst</option>
          <option value="old">Oudste eerst</option>
          <option value="popular">Meest herkend</option>
          <option value="unpopular">Minst herkend</option>
        </select>
      </label>
    </div>
    <p v-if="status === 'ready'" role="status">{{ filtered.length }} {{ filtered.length === 1 ? 'tic' : 'tics' }} gevonden</p>
    <TicQuote v-for="tic in filtered" :key="tic.id" :item="tic" />
  </section>
</template>

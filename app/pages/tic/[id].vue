<script setup>
const route = useRoute()
// The old collection had the same story at both IDs.
const id = computed(() => route.params.id === '28' ? 29 : Number(route.params.id))
</script>

<template>
  <TicReader :id="id" />
</template>

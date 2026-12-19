export function useTics() {
  const entries = useState('entries', () => [])
  const status = useState('status', () => 'pending')
  // Only for this page session. No browser storage or server-side profile.
  const mine = useState('mine', () => [])

  async function load() {
    status.value = 'pending'
    try {
      entries.value = await $fetch('/api/tics')
      status.value = 'ready'
    }
    catch {
      status.value = 'error'
    }
  }

  return { entries, status, mine, load }
}

export default {
  scrollBehavior(to, from, saved) {
    if (to.path === from.path) return false
    return saved || { top: 0 }
  },
}

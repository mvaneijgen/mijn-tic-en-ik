import withNuxt from './.nuxt/eslint.config.mjs'

export default withNuxt({ ignores: ['docs/**', '.wrangler/**', 'test-results/**'] })

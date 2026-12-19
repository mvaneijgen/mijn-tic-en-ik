export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  ssr: false,
  modules: ['@nuxt/eslint'],
  css: ['@fontsource-variable/work-sans/index.css', '~/assets/main.scss'],
  app: {
    head: {
      htmlAttrs: { lang: 'nl' },
      link: [{ rel: 'icon', href: '/favicon.svg' }], title: 'Mijn tic & ik',
      meta: [
        { name: 'theme-color', content: '#fbe4cb' },
        { name: 'referrer', content: 'no-referrer' },
        { name: 'description', content: 'Lees de tics en gewoontes van anderen. Herken je er eentje? Of deel zelf anoniem wat je altijd doet.' },
      ],
    },
  },
  nitro: { devProxy: { '/api': 'http://127.0.0.1:8799/api' } },
})

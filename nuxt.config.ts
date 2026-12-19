import work from './work.json'

const site = 'https://mijn-tic-en-ik.mvaneijgen.nl/'
const title = 'Mijn tic & ik · Deel je gewoontes en rituelen'
const description = 'Lees de tics en gewoontes van anderen. Herken je er eentje? Of deel zelf anoniem wat je altijd doet.'
const image = site + 'share.jpg'
const imageAlt = 'Mijn tic & ik met een zwarte tekstballon waarin staat “Dat doe ik ook!”'

export default defineNuxtConfig({
  compatibilityDate: '2026-12-01',
  devtools: { enabled: false },
  // Cloudflare also serves the root shell for dynamic /tic/:id links.
  // Keep the preview independent of submissions and client-side API calls.
  routeRules: { '/': { ssr: false } },
  modules: ['@nuxt/eslint'],
  css: ['@fontsource-variable/work-sans/index.css', '~/assets/main.scss'],
  app: {
    head: {
      htmlAttrs: { lang: 'nl' },
      link: [{ rel: 'icon', href: '/favicon.svg' }, { rel: 'canonical', href: site }],
      title,
      script: [{ type: 'application/ld+json', textContent: JSON.stringify(work) }],
      meta: [
        { name: 'theme-color', content: '#fbe4cb' },
        { name: 'referrer', content: 'no-referrer' },
        { name: 'description', content: description },
        { name: 'author', content: 'Mitchel van Eijgen' },
        { name: 'robots', content: 'max-image-preview:large' },
        { property: 'og:site_name', content: 'Mijn tic & ik' },
        { property: 'og:locale', content: 'nl_NL' },
        { property: 'og:type', content: 'website' },
        { property: 'og:title', content: title },
        { property: 'og:description', content: description },
        { property: 'og:url', content: site },
        { property: 'og:image', content: image },
        { property: 'og:image:type', content: 'image/jpeg' },
        { property: 'og:image:width', content: '1200' },
        { property: 'og:image:height', content: '630' },
        { property: 'og:image:alt', content: imageAlt },
        { name: 'twitter:card', content: 'summary_large_image' },
        { name: 'twitter:creator', content: '@mvaneijgen' },
        { name: 'twitter:title', content: title },
        { name: 'twitter:description', content: description },
        { name: 'twitter:image', content: image },
        { name: 'twitter:image:alt', content: imageAlt },
      ],
    },
  },
  nitro: {
    devProxy: { '/api': 'http://127.0.0.1:8799/api' },
    prerender: { routes: ['/alle-tics/', '/over/', '/contact/', '/beheer', '/mijn-tics', '/submit'] },
  },
})

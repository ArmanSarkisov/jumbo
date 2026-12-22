import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  telemetry: false,

  modules: ['@nuxtjs/i18n'],

  components: [{ path: '~/components', pathPrefix: false }],

  css: ['~/assets/css/main.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  runtimeConfig: {
    graphqlEndpoint: process.env.NUXT_GRAPHQL_ENDPOINT || 'http://127.0.0.1:4000/graphql',
  },

  i18n: {
    strategy: 'prefix',
    defaultLocale: 'en-NL',
    detectBrowserLanguage: false,
    langDir: 'locales',
    locales: [
      {
        code: 'en-NL',
        language: 'en-NL',
        name: 'English (NL)',
        file: 'en.json',
      },
      {
        code: 'nl-NL',
        language: 'nl-NL',
        name: 'Nederlands (NL)',
        file: 'nl.json',
      },
    ],
  },

  features: {
    inlineStyles: true,
  },

  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
      link: [
        { rel: 'icon', href: '/favicon.svg', type: 'image/svg+xml' },
        { rel: 'icon', href: '/favicon.ico', sizes: 'any' },
        { rel: 'preconnect', href: 'https://tile.openstreetmap.org', crossorigin: '' },
        { rel: 'dns-prefetch', href: 'https://tile.openstreetmap.org' },
      ],
      meta: [
        {
          name: 'description',
          content: 'Find all Jumbo supermarkets and pick-up points across the Netherlands with live opening hours, facilities, and map locations.',
        },
        { name: 'theme-color', content: '#FDC513' },
      ],
    },
  },

  typescript: {
    strict: true,
    typeCheck: false,
    tsConfig: {
      compilerOptions: {
        noUncheckedIndexedAccess: true,
      },
    },
  },

  nitro: {
    preset: 'node-server',
    compressPublicAssets: {
      gzip: true,
      brotli: true,
    },
    routeRules: {
      '/_nuxt/**': {
        headers: {
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      },
      '/favicon.*': {
        headers: {
          'Cache-Control': 'public, max-age=86400',
        },
      },
      '/**': {
        headers: {
          'Cross-Origin-Opener-Policy': 'same-origin',
          'X-Content-Type-Options': 'nosniff',
          'X-Frame-Options': 'DENY',
          'Referrer-Policy': 'strict-origin-when-cross-origin',
          'Permissions-Policy': 'camera=(), microphone=(), geolocation=()',
        },
      },
    },
  },
})

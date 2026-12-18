import tailwindcss from '@tailwindcss/vite'

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: false },
  telemetry: false,

  modules: ['@nuxtjs/i18n'],

  components: [{ path: '~/components', pathPrefix: false }],

  css: [
    '~/assets/css/main.css',
    'leaflet/dist/leaflet.css',
    'leaflet.markercluster/dist/MarkerCluster.css',
    'leaflet.markercluster/dist/MarkerCluster.Default.css',
  ],

  vite: {
    plugins: [tailwindcss()],
  },

  runtimeConfig: {
    graphqlEndpoint: process.env.NUXT_GRAPHQL_ENDPOINT || 'http://localhost:4000/graphql',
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

  app: {
    head: {
      charset: 'utf-8',
      viewport: 'width=device-width, initial-scale=1',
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
  },
})

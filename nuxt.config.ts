import { readFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import tailwindcss from '@tailwindcss/vite'

function libsqlNativeBinaries(): string[] {
  const requireFromClient = createRequire(createRequire(import.meta.url).resolve('@libsql/client'))
  const libsqlEntry = requireFromClient.resolve('libsql')
  const requireFromLibsql = createRequire(libsqlEntry)
  const pkg = JSON.parse(readFileSync(join(dirname(libsqlEntry), 'package.json'), 'utf8'))
  return Object.keys(pkg.optionalDependencies ?? {}).flatMap((name) => {
    try {
      return [requireFromLibsql.resolve(name)]
    }
    catch {
      return []
    }
  })
}

export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  devtools: { enabled: true },
  modules: ['shadcn-nuxt', '@nuxtjs/color-mode', '@nuxt/eslint', 'nuxt-auth-utils', '@vite-pwa/nuxt'],
  css: ['~/assets/css/main.css'],

  colorMode: { preference: 'dark', fallback: 'dark', classSuffix: '', storageKey: 'haze-theme' },

  runtimeConfig: {
    session: {
      password: '',
      maxAge: 60 * 60 * 24 * 365,
    },
  },

  app: {
    head: {
      htmlAttrs: { lang: 'de', 'data-tool': 'haze' },
      title: 'haze · cloudypanda',
      titleTemplate: '%s · haze',
      meta: [
        { name: 'theme-color', content: '#0f1115' },
        { name: 'apple-mobile-web-app-capable', content: 'yes' },
        { name: 'apple-mobile-web-app-title', content: 'haze' },
      ],
      link: [
        { rel: 'icon', type: 'image/svg+xml', href: '/icons/haze.svg' },
        { rel: 'apple-touch-icon', href: '/icons/apple-touch-icon-180x180.png' },
        { rel: 'manifest', href: '/manifest.webmanifest' },
      ],
    },
  },

  nitro: {
    compressPublicAssets: true,
    externals: {
      traceInclude: libsqlNativeBinaries(),
    },
  },

  vite: {
    plugins: [tailwindcss()],
  },

  shadcn: {
    prefix: '',
    componentDir: 'app/components/ui',
  },

  pwa: {
    registerType: 'prompt',
    injectRegister: false,
    manifest: {
      name: 'haze',
      short_name: 'haze',
      description: 'Einkaufsrouten-Planer',
      lang: 'de',
      display: 'standalone',
      start_url: '/',
      theme_color: '#0f1115',
      background_color: '#0f1115',
      icons: [
        { src: 'icons/pwa-192x192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icons/pwa-512x512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icons/maskable-icon-512x512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    generateSW: {
      globPatterns: ['**/*.{js,css,html,svg,png,ico,woff,woff2}'],
      navigateFallback: null,
      clientsClaim: true,
      runtimeCaching: [
        {
          urlPattern: ({ request }: { request: Request }) => request.mode === 'navigate',
          handler: 'NetworkFirst',
          options: {
            cacheName: 'pages-cache',
            networkTimeoutSeconds: 4,
            cacheableResponse: { statuses: [200] },
            matchOptions: { ignoreVary: true },
          },
        },
        {
          urlPattern: ({ url, sameOrigin }: { url: URL, sameOrigin: boolean }) => sameOrigin && url.pathname.startsWith('/api/'),
          handler: 'NetworkFirst',
          method: 'GET',
          options: {
            cacheName: 'api-cache',
            networkTimeoutSeconds: 4,
            cacheableResponse: { statuses: [200] },
            matchOptions: { ignoreVary: true },
          },
        },
      ],
    },
    client: {
      installPrompt: true,
      periodicSyncForUpdates: 3600,
    },
    devOptions: {
      enabled: false,
    },
  },
})

import { defineConfig } from 'vite';
import { VitePWA } from 'vite-plugin-pwa';

export default defineConfig({
  // Firebase pesa unos 700 kB; es normal para esta app
  build: { chunkSizeWarningLimit: 900 },
  plugins: [
    VitePWA({
      registerType: 'autoUpdate',
      includeAssets: ['favicon.svg', 'apple-touch-icon.png'],
      manifest: {
        name: 'Mis Lucas',
        short_name: 'Mis Lucas',
        description: 'Tus finanzas de sueldo a sueldo',
        lang: 'es-PE',
        theme_color: '#0C0A09',
        background_color: '#0C0A09',
        display: 'standalone',
        orientation: 'portrait',
        start_url: '/',
        scope: '/',
        icons: [
          { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
          { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
          { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' }
        ]
      },
      workbox: {
        globPatterns: ['**/*.{js,css,html,svg,png,woff2}'],
        navigateFallback: '/index.html',
        // Las rutas de login de Firebase no deben pasar por la app guardada
        navigateFallbackDenylist: [/^\/__\//]
      }
    })
  ]
});

import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import fs from 'fs';
import path from 'path';
import {defineConfig} from 'vite';
import {VitePWA} from 'vite-plugin-pwa';

export default defineConfig(() => {
  return {
    plugins: [
      react(),
      tailwindcss(),
      VitePWA({
        strategies: 'injectManifest',
        srcDir: 'src',
        filename: 'sw.ts',
        registerType: 'autoUpdate',
        includeAssets: [
          'favicon.ico',
          'icon-pedestal-180.png',
          'icon-pedestal-192.png',
          'icon-pedestal-512.png',
          'icon-pedestal-maskable-512.png',
          'icon-coach-javi-180.png',
          'icon-coach-javi-192.png',
          'icon-coach-javi-512.png',
          'icon-coach-javi-maskable-512.png',
          'icon-coach-joel-180.png',
          'icon-coach-joel-192.png',
          'icon-coach-joel-512.png',
          'icon-coach-joel-maskable-512.png',
          'icon-coach-jiujitsu-180.png',
          'icon-coach-jiujitsu-192.png',
          'icon-coach-jiujitsu-512.png',
          'icon-coach-jiujitsu-maskable-512.png',
          'icon-coach-boxeo-180.png',
          'icon-coach-boxeo-192.png',
          'icon-coach-boxeo-512.png',
          'icon-coach-boxeo-maskable-512.png',
          'icon-direccion-180.png',
          'icon-direccion-192.png',
          'icon-direccion-512.png',
          'icon-direccion-maskable-512.png',
          'manifest-coach-javi.webmanifest',
          'manifest-coach-joel.webmanifest',
          'manifest-coach-jiujitsu.webmanifest',
          'manifest-coach-boxeo.webmanifest',
          'manifest-direccion.webmanifest',
          'apple-touch-icon.png',
          'pwa-192x192.png',
          'pwa-512x512.png',
          'pwa-maskable-512x512.png',
        ],
        manifest: {
          id: '/',
          name: 'FitnessDreams Training',
          short_name: 'Training',
          description:
            'App oficial del club FitnessDreams Benidorm: Pase QR inteligente, entrenos Telju, rutinas de coaches, mapa 3D y Fit Café.',
          theme_color: '#06080D',
          background_color: '#06080D',
          display: 'standalone',
          orientation: 'portrait-primary',
          start_url: '/',
          scope: '/',
          icons: [
            {
              src: '/icon-pedestal-192.png',
              sizes: '192x192',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icon-pedestal-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'any',
            },
            {
              src: '/icon-pedestal-maskable-512.png',
              sizes: '512x512',
              type: 'image/png',
              purpose: 'maskable',
            },
          ],
        },
        injectManifest: {
          maximumFileSizeToCacheInBytes: 6 * 1024 * 1024,
          globPatterns: ['**/*.{js,css,html,ico,png,svg,woff,woff2}'],
          globIgnores: ['dossier/**', 'assets/aistudio/**'],
        },
        devOptions: {
          enabled: true,
          type: 'module',
        },
      }),
      // Copies src/assets into dist/ so root-relative URLs like
      // "/src/assets/images/..." (e.g. generate_image output) still resolve
      // in production builds. Do not remove.
      {
        name: 'copy-unbundled-src-assets',
        apply: 'build',
        closeBundle(error?: Error): void {
          if (error) {
            return;
          }
          const distDir = path.resolve(__dirname, 'dist');
          const srcAssets = path.resolve(__dirname, 'src/assets');
          const distAssets = path.resolve(distDir, 'src/assets');
          if (fs.existsSync(distDir) && fs.existsSync(srcAssets)) {
            fs.cpSync(srcAssets, distAssets, {recursive: true, force: true});
          }
        },
      },
    ],
    resolve: {
      dedupe: ['react', 'react-dom'],
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    optimizeDeps: {
      include: ['react', 'react-dom', 'motion/react'],
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify—file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});

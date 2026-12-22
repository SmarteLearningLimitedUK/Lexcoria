import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig, loadEnv } from 'vite';

export default defineConfig(({ mode }) => {
  // Lexcoria has one presentation and entry point: the independent iOS app.
  const ios = true;
  const env = { ...(ios ? loadEnv('production', '.', 'VITE_') : {}), ...loadEnv(mode, '.', 'VITE_') };
  const buildId = env.VITE_BUILD_ID ?? process.env.VITE_BUILD_ID ?? new Date().toISOString();

  return {
    plugins: [react(), tailwindcss()],
    optimizeDeps: { entries: ['index.html'] },
    base: '/',
    // The old public directory contains design sheets and a local-path
    // manifest. Only ship artwork explicitly imported by the iOS shell.
    publicDir: false,
    define: {
      ...(ios ? Object.fromEntries(Object.entries(env).map(([key, value]) => [`import.meta.env.${key}`, JSON.stringify(value)])) : {}),
      'import.meta.env.VITE_APP_TARGET': JSON.stringify('ios'),
      ...(ios ? { 'import.meta.env.VITE_SITE_EMBED': 'false', 'import.meta.env.VITE_ALLOW_GAME_PREVIEW': 'false' } : {}),
      'import.meta.env.VITE_BUILD_ID': JSON.stringify(buildId),
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
      },
    },
    server: {
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modify - file watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
    },
    build: {
      outDir: ios ? 'dist-ios' : 'dist',
      rollupOptions: {
        output: {
          manualChunks: {
            motion: ['motion/react'],
            charts: ['recharts'],
            lucide: ['lucide-react'],
          },
        },
      },
    },
  };
});

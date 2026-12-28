import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

/**
 * Isolated Vite configuration for the VIJAYAAP Chapter 9 Unified Enterprise Release Candidate.
 * Builds strictly into `ch9/dist` without touching the accepted Chapters 1–5 `dist/` or `src/`.
 */
export default defineConfig({
  root: path.resolve(import.meta.dirname),
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@src': path.resolve(import.meta.dirname, '../src'),
      '@ch7': path.resolve(import.meta.dirname, '../ch7'),
      '@ch9': path.resolve(import.meta.dirname),
    },
  },
  build: {
    outDir: path.resolve(import.meta.dirname, 'dist'),
    emptyOutDir: true,
    rollupOptions: {
      input: path.resolve(import.meta.dirname, 'index.html'),
      output: {
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('firebase')) return 'vijayaap-firebase';
          if (id.includes('leaflet')) return 'vijayaap-leaflet';
          if (id.includes('recharts') || id.includes('d3-')) return 'vijayaap-charts';
          if (id.includes('lucide-react')) return 'vijayaap-icons';
          if (id.includes('react-dom') || id.includes('react/')) return 'vijayaap-react';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3091,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:3090',
        changeOrigin: true,
      },
    },
  },
});

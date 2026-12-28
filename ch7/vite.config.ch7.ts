import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import { defineConfig } from 'vite';

/**
 * Isolated Vite configuration for the VIJAYAAP Chapter 7 Decision-Support Dashboard.
 * Builds strictly into `ch7/dist` without touching the accepted Chapters 1-5 `dist/` or `src/`.
 */
export default defineConfig({
  root: path.resolve(import.meta.dirname),
  base: './',
  plugins: [react(), tailwindcss()],
  resolve: {
    dedupe: ['react', 'react-dom'],
    alias: {
      '@ch7': path.resolve(import.meta.dirname),
      '@ch6': path.resolve(import.meta.dirname, '../ch6'),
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
          if (id.includes('recharts') || id.includes('d3-')) return 'ch7-charts';
          if (id.includes('lucide-react')) return 'ch7-icons';
          if (id.includes('react-dom') || id.includes('react/')) return 'ch7-react';
          return undefined;
        },
      },
    },
  },
  server: {
    port: 3071,
    proxy: {
      '/api/ch7': {
        target: 'http://localhost:3070',
        changeOrigin: true,
      },
    },
  },
});

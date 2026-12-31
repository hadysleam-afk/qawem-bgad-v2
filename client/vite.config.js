import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  base: process.env.VITE_BASE || '/',
  publicDir: process.env.VITE_NO_PUBLIC === '1' ? false : 'public',
  plugins: [react()],
  server: { port: 5173, proxy: { '/api': 'http://localhost:3123' } },
  build: {
    target: 'es2020',
    assetsInlineLimit: 0,
    rollupOptions: { input: { main: 'index.html', ayah: 'ayah.html' } },
  },
});

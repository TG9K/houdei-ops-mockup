import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // 相対パスで出力し、GitHub Pages のサブパス配下でも動くようにする
  base: './',
  server: { port: 5180 },
});

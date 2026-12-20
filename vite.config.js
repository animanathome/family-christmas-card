import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  // Havok loads its wasm from beside its own file, which dependency pre-bundling would move.
  optimizeDeps: { exclude: ['@babylonjs/havok'] },
})

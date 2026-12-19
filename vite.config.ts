// Vite settings: the tool that serves the screens while developing and
// bundles them for release. Vitest (the test runner) reads this file too.
// See docs/05-explainers.md § "The app's two halves, in the files".
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

export default defineConfig({
  plugins: [react()],
  // Tauri expects the development address on a fixed port (src-tauri/tauri.conf.json).
  server: {
    port: 5180, // 5173-5179 are FJA's apps and tests; 5199 and up are Claude's checks
    strictPort: true, // fail loudly rather than quietly picking another port
    // Not the Rust side: a Rust build writes thousands of files there.
    watch: { ignored: ['**/src-tauri/**'] },
  },
  // Keep Rust's error messages visible in the terminal.
  clearScreen: false,
  test: {
    include: ['tests/**/*.test.ts', 'tests/**/*.test.tsx'],
  },
})

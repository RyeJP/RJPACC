// Vite settings: the tool that serves the screens while developing and
// bundles them for release. Vitest (the test runner) reads this file too.
// See docs/05-explainers.md § "The app's two halves, in the files".
import { readFileSync } from 'node:fs'
import { defineConfig } from 'vitest/config'
import react from '@vitejs/plugin-react'

// RJPACC's version, from package.json (kept equal to tauri.conf.json's and
// Cargo.toml's by tests/version.test.ts), shown in Settings (D113).
const version: string = JSON.parse(readFileSync(new URL('./package.json', import.meta.url), 'utf8')).version

export default defineConfig({
  plugins: [react()],
  // Vite writes the version into the screens where they say __APP_VERSION__ (src/version.d.ts).
  define: { __APP_VERSION__: JSON.stringify(version) },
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

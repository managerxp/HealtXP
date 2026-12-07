import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { visualizer } from "rollup-plugin-visualizer";

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), visualizer({
    filename: "bundle-stats.html", // output file
    open: true,                    // auto open in browser
    gzipSize: true,
    brotliSize: true
  })],
  build: {
    rollupOptions: {
      output: {
        manualChunks: undefined, // optional: control chunk splitting
      }
    }
  }
})

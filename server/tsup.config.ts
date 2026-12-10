import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { defineConfig } from 'tsup'

const currentDir = path.dirname(fileURLToPath(import.meta.url))
const sharedEntry = path.resolve(currentDir, '../shared/src/index.ts')

export default defineConfig({
  entry: ['src/index.ts'],
  format: ['esm'],
  target: 'node22',
  outDir: 'dist',
  clean: true,
  sourcemap: true,
  splitting: false,
  esbuildOptions(options) {
    options.alias = {
      '@shared': sharedEntry,
    }
  },
})

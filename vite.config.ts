import { readdir, readFile, stat, writeFile } from 'node:fs/promises'
import { extname, join, resolve } from 'node:path'
import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, type Plugin } from 'vite'

const EDUMURIA_BANNER_LINES = [
  '███████╗██████╗ ██╗   ██╗███╗   ███╗██╗   ██╗██████╗ ██╗ █████╗ ',
  '██╔════╝██╔══██╗██║   ██║████╗ ████║██║   ██║██╔══██╗██║██╔══██╗',
  '█████╗  ██║  ██║██║   ██║██╔████╔██║██║   ██║██████╔╝██║███████║',
  '██╔══╝  ██║  ██║██║   ██║██║╚██╔╝██║██║   ██║██╔══██╗██║██╔══██║',
  '███████╗██████╔╝╚██████╔╝██║ ╚═╝ ██║╚██████╔╝██║  ██║██║██║  ██║',
  '╚══════╝╚═════╝  ╚═════╝ ╚═╝     ╚═╝ ╚═════╝ ╚═╝  ╚═╝╚═╝╚═╝  ╚═╝',
  '            E D U M U R I A  —  Portal Pendidikan Terpadu       ',
]

const JS_CSS_WATERMARK = `/*!\n${EDUMURIA_BANNER_LINES.map((l) => ` * ${l}`).join('\n')}\n */\n`
const HTML_WATERMARK = `<!--\n${EDUMURIA_BANNER_LINES.join('\n')}\n-->\n`

function compactHtml(html: string): string {
  return html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/\r?\n+/g, '')
    .replace(/>\s+</g, '><')
    .replace(/\s{2,}/g, ' ')
    .trim()
}

async function walkFiles(dir: string): Promise<string[]> {
  const entries = await readdir(dir)
  const results: string[] = []
  for (const name of entries) {
    const full = join(dir, name)
    const info = await stat(full)
    if (info.isDirectory()) {
      results.push(...(await walkFiles(full)))
    } else {
      results.push(full)
    }
  }
  return results
}

function eduMuriaMinifyAndWatermark(): Plugin {
  let outDir = 'dist'
  return {
    name: 'edumuria-minify-watermark',
    apply: 'build',
    configResolved(config) {
      outDir = config.build.outDir || 'dist'
    },
    async closeBundle() {
      const files = await walkFiles(outDir)
      for (const file of files) {
        const ext = extname(file).toLowerCase()
        if (ext === '.html') {
          const raw = await readFile(file, 'utf8')
          const compact = compactHtml(raw)
          await writeFile(file, `${HTML_WATERMARK}${compact}`, 'utf8')
        } else if (ext === '.js' || ext === '.mjs' || ext === '.css') {
          const raw = await readFile(file, 'utf8')
          if (!raw.startsWith('/*!\n * ███')) {
            await writeFile(file, `${JS_CSS_WATERMARK}${raw}`, 'utf8')
          }
        }
      }
    },
  }
}

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss(), eduMuriaMinifyAndWatermark()],
  resolve: {
    alias: {
      '@': resolve(import.meta.dirname, 'src'),
    },
  },
  build: {
    minify: true,
    cssMinify: true,
    sourcemap: false,
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/firebase') || id.includes('node_modules/@firebase')) {
            return 'firebase'
          }
          if (id.includes('node_modules/recharts')) return 'charts'
          if (id.includes('node_modules/motion') || id.includes('node_modules/framer-motion')) {
            return 'motion'
          }
          if (
            id.includes('node_modules/jspdf') ||
            id.includes('node_modules/xlsx') ||
            id.includes('node_modules/qrcode')
          ) {
            return 'documents'
          }
          if (id.includes('node_modules/@vladmandic/human')) return 'face-engine'
          return undefined
        },
      },
    },
  },
})

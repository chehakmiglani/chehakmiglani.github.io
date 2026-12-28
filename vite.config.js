import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import { profile, projects } from './src/data.js'

const SITE = 'https://chehakmiglani.github.io'
const esc = s => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/"/g, '&quot;')

// GitHub Pages answers /work/<slug> from work/<slug>.html. Without that file it sends 404.html with a 404 status,
// which search engines and link previews treat as a missing page.
const projectPages = {
  name: 'project-pages',
  apply: 'build',
  closeBundle() {
    const home = readFileSync('dist/index.html', 'utf8')
    mkdirSync('dist/work', { recursive: true })
    for (const p of projects) {
      let html = home
      const put = (pattern, text) => {
        if (!pattern.test(html)) throw new Error(`index.html has no match for ${pattern}`)
        html = html.replace(pattern, () => text)
      }
      const url = `${SITE}/work/${p.slug}`, title = esc(`${p.name} — ${profile.name}`), about = esc(p.summary), image = SITE + p.image
      put(/<title>.*?<\/title>/, `<title>${title}</title>\n    <link rel="canonical" href="${url}" />`)
      put(/<meta name="description".*?>/, `<meta name="description" content="${about}" />`)
      put(/<meta property="og:url".*?>/, `<meta property="og:url" content="${url}" />`)
      put(/<meta property="og:title".*?>/, `<meta property="og:title" content="${title}" />`)
      put(/<meta property="og:description".*?>/, `<meta property="og:description" content="${about}" />`)
      put(/<meta property="og:image" .*?>/, `<meta property="og:image" content="${image}" />`)
      put(/\s*<meta property="og:image:width".*?>\s*<meta property="og:image:height".*?>/, '')
      put(/<meta name="twitter:image".*?>/, `<meta name="twitter:image" content="${image}" />`)
      writeFileSync(`dist/work/${p.slug}.html`, html)
      if (p.slug === 'paymamori') writeFileSync('dist/work/fraud-detection.html', html) // its address before the rename
    }
  },
}

// Deployed at https://chehakmiglani.github.io (root), so base is '/'.
export default defineConfig({
  plugins: [react(), projectPages],
  base: '/',
})

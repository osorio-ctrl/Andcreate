import { readFileSync, writeFileSync, mkdirSync } from 'node:fs'
import { createHash } from 'node:crypto'
const read = (name) => readFileSync('assets/' + name, 'utf8')
const js = read('app.js').replace(/<\/script/gi, '<\\/script')
const hash = createHash('sha256').update(js).digest('base64')
const html = read('index.html')
  .replace("default-src 'self';", "default-src 'self'; script-src 'sha256-" + hash + "';")
  .replace(
    '<link rel="stylesheet" href="style.css" />',
    () => '<style>' + read('style.css') + '</style>',
  )
  .replace('<script src="app.js"></script>', () => '<script>' + js + '</script>')
mkdirSync('build', { recursive: true })
writeFileSync(
  'build/Andcreate.html',
  html + '\n<!--\n' + read('NOTICES.txt').replaceAll('--', '—') + '\n-->',
)

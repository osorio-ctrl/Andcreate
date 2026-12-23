import { valle } from './valle.js'

export const art = document.querySelector('#art'),
  guides = document.querySelector('#guides')
export const $ = (id) => document.getElementById(id)
export const uid = () => crypto.randomUUID()
export function canvas(w = art.width, h = art.height) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c
}
export function copy(c) {
  const temp = canvas(c.width, c.height)
  temp.getContext('2d').drawImage(c, 0, 0)
  return temp
}
const dbReady = new Promise((resolve, reject) => {
  const req = indexedDB.open('andcreate', 1)
  req.onupgradeneeded = () => req.result.createObjectStore('art', { keyPath: 'id' })
  req.onsuccess = () => resolve(req.result)
  req.onerror = () => reject(req.error)
})
export async function db(op, key) {
  const database = await dbReady
  return new Promise((resolve, reject) => {
    const t = database.transaction('art', 'readwrite')
    const req = t.objectStore('art')[op](key)
    t.oncomplete = () => resolve(req.result)
    t.onabort = () => reject(t.error)
  })
}
export const modes = {
  'source-over': 'Normal',
  multiply: 'Multiplicar',
  screen: 'Trama',
  overlay: 'Superponer',
  darken: 'Oscurecer',
  lighten: 'Aclarar',
  difference: 'Diferencia',
  'hard-light': 'Luz fuerte',
  'soft-light': 'Luz suave',
  color: 'Color',
  luminosity: 'Luminosidad',
  'color-dodge': 'Sobreexponer',
  'color-burn': 'Subexponer',
  hue: 'Tono',
  saturation: 'Saturación',
  exclusion: 'Exclusión',
}
export const doc = { layers: [], index: 0, undo: [], redo: [], busy: false }
export const active = () => doc.layers[doc.index]
export const maxLayers = (w, h) => Math.min(32, Math.floor(24000000 / (w * h)))
export function add(name) {
  if (doc.layers.length >= maxLayers(art.width, art.height))
    throw Error('Se alcanzó el límite de capas para este tamaño')
  const c = canvas()
  doc.index = doc.layers.length ? doc.index + 1 : 0
  doc.layers.splice(doc.index, 0, {
    c,
    name: name || 'Capa ' + (doc.layers.length + 1),
    alpha: 1,
    visible: true,
    mode: 'source-over',
    lock: false,
  })
  return c.getContext('2d')
}
export function reset(w, h, name, demo = false) {
  if (
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 32 ||
    h < 32 ||
    w > 4096 ||
    h > 4096 ||
    w * h > 8500000
  )
    throw Error('De 32 a 4096 px por lado, hasta 8,5 megapíxeles')
  Object.assign(doc, {
    id: uid(),
    name: name || 'Sin título',
    layers: [],
    index: 0,
    undo: [],
    redo: [],
    background: '#ffffff',
  })
  art.width = guides.width = w
  art.height = guides.height = h
  if (demo) valle(add)
  else add()
}
export function render() {
  const c = art.getContext('2d')
  c.clearRect(0, 0, art.width, art.height)
  if (doc.background) {
    c.fillStyle = doc.background
    c.fillRect(0, 0, art.width, art.height)
  }
  for (const l of doc.layers)
    if (l.visible) {
      c.save()
      c.globalAlpha = l.alpha
      c.globalCompositeOperation = l.mode
      c.drawImage(l.c, 0, 0)
      c.restore()
    }
}
export function snapshot() {
  return {
    version: 1,
    id: doc.id,
    name: doc.name,
    width: art.width,
    height: art.height,
    index: doc.index,
    background: doc.background,
    layers: doc.layers.map(({ c, ...l }, i) => {
      if (!l.png) l.png = doc.layers[i].png = c.toDataURL()
      return l
    }),
  }
}
export function remember() {
  doc.undo.push(snapshot())
  if (doc.undo.length > 24) doc.undo.shift()
  doc.redo = []
}
export async function openDoc(d, clone = false, history = false) {
  const w = d.width,
    h = d.height
  if (
    d.version !== 1 ||
    !Number.isInteger(w) ||
    !Number.isInteger(h) ||
    w < 32 ||
    h < 32 ||
    w > 4096 ||
    h > 4096 ||
    w * h > 8500000 ||
    !Array.isArray(d.layers) ||
    !d.layers.length ||
    d.layers.length > maxLayers(w, h)
  )
    throw Error('Proyecto incompatible')
  if (doc.busy) return
  doc.busy = true
  try {
    const layers = []
    for (const l of d.layers) {
      if (typeof l.png !== 'string' || !l.png.startsWith('data:image/png;base64,'))
        throw Error('Capa incompatible')
      let c = history && doc.layers.find((o) => o.png === l.png && !layers.some((q) => q.c === o.c))?.c
      if (!c) {
        const image = new Image()
        image.src = l.png
        await image.decode()
        if (image.width !== w || image.height !== h) throw Error('Dimensiones de capa incorrectas')
        c = canvas(w, h)
        c.getContext('2d').drawImage(image, 0, 0)
      }
      layers.push({
        c,
        png: l.png,
        name: String(l.name).slice(0, 60),
        alpha: Number.isFinite(l.alpha) ? Math.min(1, Math.max(0, l.alpha)) : 1,
        mode: Object.keys(modes).includes(l.mode) ? l.mode : 'source-over',
        visible: !!l.visible,
        lock: !!l.lock,
      })
    }
    if (!history) {
      reset(w, h, String(d.name).slice(0, 60) + (clone ? ' · copia' : ''))
      if (!clone) doc.id = d.id
    }
    doc.layers = layers
    doc.index = Math.min(Math.max(0, d.index | 0), layers.length - 1)
    doc.background = /^#[0-9a-f]{6}$/i.test(d.background) ? d.background : null
    render()
  } finally {
    doc.busy = false
  }
}
let timer,
  dirty = false
export function schedule() {
  dirty = true
  clearTimeout(timer)
  timer = setTimeout(saveNow, 420)
}
export async function saveNow() {
  if (!dirty || doc.busy || !doc.layers.length) return
  clearTimeout(timer)
  const data = snapshot(),
    preview = canvas(210, Math.max(1, Math.round((art.height * 210) / art.width)))
  preview.getContext('2d').drawImage(art, 0, 0, preview.width, preview.height)
  dirty = false
  try {
    await db('put', { ...data, thumb: preview.toDataURL('image/webp', 0.76), time: Date.now() })
    localStorage.setItem('last', data.id)
  } catch (e) {
    dirty = true
    window.notify('Sin espacio para guardar. Exporta tu proyecto.')
    throw e
  }
}
window.saveNow = saveNow

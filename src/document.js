import { drawScene, defaults, world, pose, validateNodes } from './scene.js'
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
    scene: { ...defaults },
    audio: null,
    frames: [{ hold: 1 }],
    frame: 0,
    fps: 12,
    ping: false,
  })
  art.width = guides.width = w
  art.height = guides.height = h
  if (demo) valle(add)
  else add()
}
export function render() {
  const c = art.getContext('2d')
  c.clearRect(0, 0, art.width, art.height)
  drawScene(c, doc.layers, art.width, art.height, doc.background, doc.scene, 0, false, doc.live)
}
// Inactive frames stay compressed. The current frame owns the live canvases.
export function storeFrame(thumbnail = false) {
  const layers = doc.layers.map(({ c, under, ...l }, i) => {
    if (!l.png) l.png = doc.layers[i].png = c.toDataURL()
    return l
  })
  const state = { ...doc.frames[doc.frame], layers, index: doc.index }
  if (thumbnail || !state.thumb) {
    const v = canvas(100, 80),
      k = Math.min(100 / art.width, 80 / art.height)
    v.getContext('2d').drawImage(
      art,
      (100 - art.width * k) / 2,
      (80 - art.height * k) / 2,
      art.width * k,
      art.height * k,
    )
    state.thumb = v.toDataURL('image/webp', 0.78)
  }
  doc.frames[doc.frame] = state
  return state
}
export function snapshot() {
  const current = storeFrame()
  return {
    version: doc.frames.length > 1 ? 2 : 1,
    id: doc.id,
    name: doc.name,
    width: art.width,
    height: art.height,
    index: doc.index,
    background: doc.background,
    layers: current.layers,
    scene: doc.scene,
    audio: doc.audio,
    frame: doc.frame,
    fps: doc.fps,
    ping: doc.ping,
    frames: doc.frames.map((f, i) => (i === doc.frame ? { hold: f.hold, thumb: f.thumb } : f)),
  }
}
// Unchanged backgrounds and held layers are common across animation frames.
// The first entries are the live frame's PNGs, followed by unique inactive images.
export function projectData() {
  const data = snapshot()
  if (data.version === 1) return data
  const ids = new Map(data.layers.map((l, i) => [l.png, i]))
  data.images = []
  data.frames = data.frames.map((f, i) =>
    i === data.frame
      ? f
      : {
          ...f,
          layers: f.layers.map(({ png, ...props }) => {
            if (!ids.has(png)) {
              ids.set(png, data.layers.length + data.images.length)
              data.images.push(png)
            }
            return { ...props, imageIndex: ids.get(png) }
          }),
        },
  )
  return data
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
    ![1, 2].includes(d.version) ||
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
  if (d.version === 2 && !d.frames) throw Error('Falta la secuencia')
  const frame = d.frame ?? 0,
    frames = d.frames ?? [{ hold: 1 }]
  if (!Array.isArray(frames) || frames.length > 120 || !Number.isInteger(frame) || !frames[frame])
    throw Error('Secuencia incompatible')
  const images = Array.isArray(d.images) ? d.layers.map((l) => l.png).concat(d.images) : []
  const validated = new Set()
  const checked = frames.map((f, i) => {
    const raw = i === frame ? d.layers : f.layers
    if (!Array.isArray(raw) || !raw.length || raw.length > maxLayers(w, h))
      throw Error('Fotograma incompatible')
    const layers = raw.map((l) => {
      const { imageIndex, ...props } = l
      const png = i !== frame && Number.isInteger(imageIndex) ? images[imageIndex] : props.png
      if (!validated.has(png)) {
        if (typeof png !== 'string' || !/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(png))
          throw Error('Imagen de fotograma incompatible')
        validated.add(png)
      }
      if (
        props.base &&
        (typeof props.base !== 'string' || !/^data:image\/png;base64,[a-z0-9+/=]+$/i.test(props.base))
      )
        throw Error('Fondo incompatible')
      return {
        ...props,
        png,
        nodes: history ? props.nodes : validateNodes(props.nodes),
        motion: props.motion ? pose(props.motion) : undefined,
      }
    })
    return {
      hold: Math.min(48, Math.max(1, f.hold | 0)),
      index: i === frame ? d.index : f.index,
      layers,
      thumb:
        typeof f.thumb === 'string' && /^data:image\/(png|webp);base64,[a-z0-9+/=]+$/i.test(f.thumb)
          ? f.thumb
          : null,
    }
  })
  if (doc.busy) return
  doc.busy = true
  try {
    const layers = []
    for (const l of checked[frame].layers) {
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
      let under
      if (l.base) {
        under = new Image()
        under.src = l.base
        await under.decode()
        if (under.width !== w || under.height !== h) throw Error('Fondo incompatible')
      }
      layers.push({
        c,
        base: l.base,
        under,
        nodes: l.nodes,
        motion: l.motion,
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
    Object.assign(doc, {
      frame,
      frames: checked,
      scene: world(d.scene),
      audio:
        typeof d.audio === 'string' &&
        /^data:audio\/[a-zA-Z.0-9+-]+;base64,[a-zA-Z0-9+/=]+$/.test(d.audio)
          ? d.audio
          : null,
      fps: Math.max(1, Math.min(30, d.fps | 0 || 12)),
      ping: !!d.ping,
    })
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
  const data = projectData(),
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

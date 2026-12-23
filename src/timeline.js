import {
  doc,
  art,
  canvas,
  modes,
  storeFrame,
  remember,
  snapshot,
  openDoc,
  schedule,
  $,
} from './document.js'
import { GIFEncoder, quantize, applyPalette } from 'gifenc'
import {
  Play,
  Pause,
  Plus,
  Copy,
  Blend,
  Settings2,
  ChevronLeft,
  ChevronRight,
  Trash2,
  Download,
  Check,
  Repeat2,
} from 'lucide'

let expanded = false,
  onion = true,
  opacity = 30,
  playing = false,
  generation = 0,
  paintToken = 0
let ui
export function setupTimeline(callbacks) {
  ui = callbacks
}
export function isExpanded() {
  return expanded
}
export function isPlaying() {
  return playing
}
export function resetTimeline() {
  stop()
  expanded = doc.frames.length > 1
}

// A separate canvas keeps playback and onion skin out of the file and eyedropper.
async function compose(frame, w, h, ghost = false) {
  const result = canvas(w, h),
    ctx = result.getContext('2d')
  if (!ghost && doc.background) {
    ctx.fillStyle = doc.background
    ctx.fillRect(0, 0, w, h)
  }
  for (const l of frame.layers) {
    if (!l.visible || (ghost && doc.layers.some((other) => other.visible && other.png === l.png)))
      continue
    const img = new Image()
    img.src = l.png
    await img.decode()
    if (img.width !== art.width || img.height !== art.height)
      throw Error('Tamaño de fotograma incorrecto')
    ctx.globalAlpha = Number.isFinite(l.alpha) ? Math.min(1, Math.max(0, l.alpha)) : 1
    ctx.globalCompositeOperation = Object.hasOwn(modes, l.mode) ? l.mode : 'source-over'
    ctx.drawImage(img, 0, 0, w, h)
  }
  return result
}
async function ghosts() {
  const token = ++paintToken,
    el = $('ghost')
  el.hidden = true
  if (!onion || !expanded || playing || doc.frames.length < 2) return
  const ratio = Math.min(1, 960 / Math.max(art.width, art.height))
  el.width = Math.round(art.width * ratio)
  el.height = Math.round(art.height * ratio)
  const c = el.getContext('2d')
  c.globalAlpha = opacity / 100
  for (const offset of [-1, 1]) {
    const frame = doc.frames[doc.frame + offset]
    if (!frame) continue
    const layer = await compose(frame, el.width, el.height, true)
    if (token !== paintToken) return
    const g = layer.getContext('2d')
    g.globalCompositeOperation = 'source-in'
    g.fillStyle = offset < 0 ? '#ff495a' : '#00a7db'
    g.fillRect(0, 0, layer.width, layer.height)
    c.drawImage(layer, 0, 0)
  }
  if (token === paintToken) el.hidden = false
}
function updateGhosts() {
  ghosts().catch(() => ui.notify('No se pudo mostrar la guía'))
}
export function timeline() {
  const el = $('timeline')
  el.hidden = !expanded
  document.body.classList.toggle('sequence', expanded)
  updateGhosts()
  if (!expanded) return
  const { ib } = ui
  const scroll = $('strip')?.scrollLeft || 0
  el.innerHTML =
    ib('play', playing ? Pause : Play, playing ? 'Pausa' : 'Reproducir', 'play') +
    '<div id="strip">' +
    doc.frames
      .map(
        (f, i) =>
          '<button class="frame ' +
          (doc.frame === i ? 'current' : '') +
          '" aria-label="Fotograma ' +
          (i + 1) +
          '" data-action="frame:' +
          i +
          '">' +
          (f.thumb ? '<img alt="" src="' + f.thumb + '">' : '') +
          '<b>' +
          (i + 1) +
          '</b>' +
          (f.hold > 1 ? '<small>×' + f.hold + '</small>' : '') +
          '</button>',
      )
      .join('') +
    '</div>' +
    ib('blank', Plus, 'Fotograma vacío') +
    ib('duplicateFrame', Copy, 'Duplicar fotograma') +
    ib('onion', Blend, 'Papel cebolla', onion ? 'on' : '') +
    ib('sequenceOptions', Settings2, 'Ajustar animación')
  $('strip').scrollLeft = scroll
  reveal(doc.frame)
}
function reveal(n) {
  const strip = $('strip')
  if (!strip) return
  for (const [i, el] of [...strip.children].entries()) el.classList.toggle('current', i === n)
  const tab = strip.children[n]
  if (!tab) return
  const left = tab.offsetLeft
  if (left < strip.scrollLeft) strip.scrollLeft = left
  if (left + tab.offsetWidth > strip.scrollLeft + strip.clientWidth)
    strip.scrollLeft = left + tab.offsetWidth - strip.clientWidth
}
function scheduleFrames(frames, ping) {
  const order = frames.map((_, i) => i)
  if (ping) order.push(...order.slice(1, -1).reverse())
  return order
}
export function stop() {
  ++generation
  if (!playing) return
  playing = false
  document.body.classList.remove('playing')
  $('player').hidden = true
  timeline()
}
async function play() {
  if (playing) return stop()
  if (doc.frames.length < 2) return ui.notify('Añade otro fotograma con +')
  const id = ++generation
  playing = true
  document.body.classList.add('playing')
  timeline()
  const screen = $('player'),
    factor = Math.min(1, 900 / Math.max(art.width, art.height))
  const w = (screen.width = Math.round(art.width * factor)),
    h = (screen.height = Math.round(art.height * factor))
  const ctx = screen.getContext('2d'),
    order = scheduleFrames(doc.frames, doc.ping)
  const cache = new Map()
  const cacheSize = Math.max(2, Math.floor(8500000 / (w * h)))
  let i = 0
  try {
    while (id === generation) {
      const n = order[i],
        f = doc.frames[n]
      if (!cache.has(n)) {
        const frame = await compose(f, w, h)
        if (id !== generation) return
        if (cache.size >= cacheSize) cache.delete(cache.keys().next().value)
        cache.set(n, frame)
      }
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(cache.get(n), 0, 0)
      screen.hidden = false
      reveal(n)
      i = (i + 1) % order.length
      await new Promise((resolve) => setTimeout(resolve, (1000 * f.hold) / doc.fps))
    }
  } catch (err) {
    stop()
    throw err
  }
}
function options() {
  const { show, row, ib, btn, bar } = ui
  show(
    'sequenceOptions',
    'Fotograma ' + (doc.frame + 1) + ' / ' + doc.frames.length,
    row(
      ib('earlier', ChevronLeft, 'Mover antes'),
      ib('duplicateFrame', Copy, 'Duplicar'),
      ib('removeFrame', Trash2, 'Eliminar fotograma', 'danger'),
      ib('later', ChevronRight, 'Mover después'),
    ) +
      bar('fps', 'Velocidad', doc.fps, 30, ' fps') +
      bar('hold', 'Duración', doc.frames[doc.frame].hold, 48, ' ×') +
      bar('ghostAlpha', 'Papel cebolla', opacity, 80, '%', 0) +
      btn('ping', Repeat2, 'Ida y vuelta', doc.ping ? 'on' : '') +
      btn('save:gif', Download, 'GIF', 'primary') +
      btn('close', Check, 'Listo'),
  )
}
export function timelineSlider(el) {
  if (!['fps', 'hold', 'ghostAlpha'].includes(el.id)) return
  if (el.id === 'fps') doc.fps = +el.value
  if (el.id === 'hold') doc.frames[doc.frame] = { ...doc.frames[doc.frame], hold: +el.value }
  if (el.id === 'ghostAlpha') {
    opacity = +el.value
    onion = opacity > 0
  }
  schedule()
  timeline()
}
async function loadFrame(frames, index) {
  const data = { ...snapshot(), ...frames[index], frame: index, frames }
  await openDoc(data, false, true)
  ui.changed()
}
export async function timeAction(k, n) {
  if (k === 'play') return play()
  stop()
  if (k === 'animate') {
    ui.close()
    expanded = !expanded
    ui.tools()
    return
  }
  if (k === 'sequenceOptions') return options()
  if (k === 'onion') {
    onion = !onion
    if (!opacity) opacity = 30
    timeline()
    return
  }
  if (k === 'ping') {
    doc.ping = !doc.ping
    options()
    schedule()
    return
  }
  const i = doc.frame
  if (k === 'frame' && n === i) return options()
  if (k === 'removeFrame') {
    if (doc.frames.length === 1) return ui.notify('Conserva al menos un fotograma')
    return ui.ask('¿Borrar el fotograma ' + (i + 1) + '?', () => timeAction('deleteFrame'))
  }
  ui.close()
  if ((k === 'earlier' && i === 0) || (k === 'later' && i === doc.frames.length - 1)) return
  if ((k === 'blank' || k === 'duplicateFrame') && doc.frames.length >= 120)
    throw Error('Máximo de 120 fotogramas')
  storeFrame(true)
  const frames = doc.frames.slice()
  if (k === 'frame') return loadFrame(frames, n)
  remember()
  if (k === 'blank' || k === 'duplicateFrame') {
    const blank = {
      layers: [
        {
          png: canvas().toDataURL(),
          name: 'Capa 1',
          alpha: 1,
          visible: true,
          mode: 'source-over',
          lock: false,
        },
      ],
      index: 0,
      hold: 1,
    }
    frames.splice(i + 1, 0, k === 'blank' ? blank : { ...frames[i] })
    return loadFrame(frames, i + 1)
  }
  if (k === 'deleteFrame') {
    frames.splice(i, 1)
    return loadFrame(frames, Math.min(i, frames.length - 1))
  }
  const next = i + (k === 'earlier' ? -1 : 1)
  frames.splice(next, 0, frames.splice(i, 1)[0])
  return loadFrame(frames, next)
}
export async function encodeAnimation(byLayer = false) {
  const gif = GIFEncoder(),
    factor = Math.min(1, 1080 / Math.max(art.width, art.height))
  const w = Math.round(art.width * factor),
    h = Math.round(art.height * factor)
  const c = canvas(w, h).getContext('2d', { willReadFrequently: true })
  const current = storeFrame()
  const frames = byLayer
    ? current.layers.filter((l) => l.visible).map((l) => ({ layers: [l], hold: 1 }))
    : doc.frames.slice()
  if (!frames.length) throw Error('No hay capas visibles')
  const order = scheduleFrames(frames, doc.ping)
  const fps = doc.fps
  doc.busy = true
  try {
    for (const [i, n] of order.entries()) {
      ui.notify('GIF  ' + (i + 1) + ' / ' + order.length)
      const frame = await compose(frames[n], w, h)
      c.fillStyle = doc.background || '#ffffff'
      c.fillRect(0, 0, w, h)
      c.drawImage(frame, 0, 0)
      const pixels = c.getImageData(0, 0, w, h).data,
        palette = quantize(pixels, 256)
      gif.writeFrame(applyPalette(pixels, palette), w, h, {
        palette,
        delay: (1000 * frames[n].hold) / fps,
      })
      await new Promise((resolve) => setTimeout(resolve, 1))
    }
    gif.finish()
    ui.notify('GIF listo')
    return new Blob([gif.bytes()], { type: 'image/gif' })
  } finally {
    doc.busy = false
    schedule()
  }
}

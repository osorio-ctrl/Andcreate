import { animated, drawScene, moving } from './scene.js'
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
let soundtrack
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

async function decode(src) {
  const img = new Image()
  img.src = src
  await img.decode()
  if (img.width !== art.width || img.height !== art.height) throw Error('Tamaño de fotograma incorrecto')
  return img
}
export async function compose(frame, w, h, ghost = false, t = 0) {
  const result = canvas(w, h),
    ctx = result.getContext('2d')
  ctx.scale(w / art.width, h / art.height)
  const items = []
  for (const l of frame.layers) {
    if (
      !l.visible ||
      (ghost &&
        doc.layers.some(
          (other) =>
            other.visible &&
            other.png === l.png &&
            !moving(l) &&
            JSON.stringify(l.motion) === JSON.stringify(other.motion),
        ))
    )
      continue
    const stored = doc.layers.find((o) => o.png === l.png)
    const image = stored?.c || (await decode(l.png))
    const under = l.base ? stored?.under || (await decode(l.base)) : null
    items.push({
      ...l,
      mode: Object.hasOwn(modes, l.mode) ? l.mode : 'source-over',
      alpha: Number.isFinite(l.alpha) ? Math.min(1, Math.max(0, l.alpha)) : 1,
      c: image,
      under,
    })
  }
  drawScene(ctx, items, art.width, art.height, ghost ? null : doc.background, doc.scene, t, false)
  return result
}
export function sequence(frames = doc.frames, ping = doc.ping) {
  const order = scheduleFrames(frames, ping)
  const dynamic = frames.some((f) => animated(f.layers, doc.scene))
  const duration = dynamic && frames.length === 1 ? doc.scene.duration * doc.fps : 0
  const total = duration || order.reduce((sum, n) => sum + frames[n].hold, 0)
  let elapsed = 0
  const out = []
  for (const n of order) {
    const count = duration || frames[n].hold
    const step = dynamic ? 1 : count
    for (let j = 0; j < count; j += step) {
      out.push({
        n,
        frame: frames[n],
        t: elapsed / total,
        seconds: elapsed / doc.fps,
        delay: step / doc.fps,
        dynamic,
      })
      elapsed += step
    }
  }
  return out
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
  if (soundtrack) {
    soundtrack.pause()
    soundtrack = null
  }
  if (!playing) return
  playing = false
  document.body.classList.remove('playing')
  $('player').hidden = true
  timeline()
}
async function play() {
  if (playing) return stop()
  storeFrame()
  const plan = sequence()
  if (plan.length < 2) return ui.notify('Añade otro fotograma con +')
  if (doc.audio) {
    soundtrack = new Audio(doc.audio)
    soundtrack.play().catch(() => ui.notify('Audio no disponible'))
  }
  const id = ++generation
  playing = true
  document.body.classList.add('playing')
  timeline()
  const screen = $('player'),
    factor = Math.min(1, 900 / Math.max(art.width, art.height))
  const w = (screen.width = Math.round(art.width * factor)),
    h = (screen.height = Math.round(art.height * factor))
  const ctx = screen.getContext('2d'),
    order = plan
  const cache = new Map()
  const cacheSize = Math.max(2, Math.floor(8500000 / (w * h)))
  let i = 0
  try {
    while (id === generation) {
      const { n, frame: f, t, delay, dynamic } = order[i]
      if (i === 0 && soundtrack && soundtrack.currentTime > 0) {
        soundtrack.currentTime = 0
        soundtrack.play().catch(() => {})
      }
      const start = performance.now()
      if (dynamic || !cache.has(n)) {
        const frame = await compose(f, w, h, false, t)
        if (id !== generation) return
        if (cache.size >= cacheSize) cache.delete(cache.keys().next().value)
        cache.set(n, frame)
      }
      ctx.clearRect(0, 0, w, h)
      ctx.drawImage(cache.get(n), 0, 0)
      screen.hidden = false
      reveal(n)
      i = (i + 1) % order.length
      await new Promise((resolve) =>
        setTimeout(resolve, Math.max(1, 1000 * delay - (performance.now() - start))),
      )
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
  const order = sequence(frames)
  doc.busy = true
  try {
    for (const [i, item] of order.entries()) {
      ui.notify('GIF  ' + (i + 1) + ' / ' + order.length)
      const frame = await compose(item.frame, w, h, false, item.t)
      c.fillStyle = doc.background || '#ffffff'
      c.fillRect(0, 0, w, h)
      c.drawImage(frame, 0, 0)
      const pixels = c.getImageData(0, 0, w, h).data,
        palette = quantize(pixels, 256)
      gif.writeFrame(applyPalette(pixels, palette), w, h, {
        palette,
        delay: 1000 * item.delay,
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

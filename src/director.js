import { doc, art, $, active, add, canvas, remember } from './document.js'
import { styles, models, motion, pose, world, drawScene, rebuild, flatten, parseOBJ } from './scene.js'
import { pen } from './paint.js'
import {
  Sun,
  Move3d,
  Box,
  Palette,
  Check,
  AudioLines,
  Waves,
  Paintbrush,
  Trash2,
  Plus,
  Pause,
  Play,
  RotateCcw,
  ArrowLeft,
} from 'lucide'
let ui,
  mode,
  draft,
  scene,
  paused = false,
  stamp = 0,
  layer
export function setupDirector(api) {
  ui = api
}
const g = (id, label, max = 100, suffix = '%', min = 0) => ui.bar(id, label, draft[id], max, suffix, min)
const choices = (names, key, current) =>
  '<div class="tools-compact">' +
  names.map((n, i) => ui.btn(key + ':' + i, null, n, current === i ? 'on' : '')).join('') +
  '</div>'
function preview() {
  const c = $('sceneView')
  if (!c || !['subject', 'world', 'inks', 'tone', 'paths'].includes(mode)) return
  const token = ++stamp,
    w = art.width,
    h = art.height,
    k = Math.min(1, 480 / Math.max(w, h))
  c.width = Math.max(1, Math.round(w * k))
  c.height = Math.max(1, Math.round(h * k))
  const ctx = c.getContext('2d')
  let last = -100
  function show(now) {
    if (token !== stamp || !c.isConnected) return
    if (now - last > 57) {
      last = now
      const t = paused ? 0 : (now / 1000 / scene.duration) % 1
      ctx.resetTransform()
      ctx.clearRect(0, 0, c.width, c.height)
      if (mode === 'inks') {
        ctx.fillStyle = '#171821'
        ctx.fillRect(0, 0, c.width, c.height)
        const points = Array.from({ length: 150 }, (_, i) => [
          (0.12 + i * 0.005) * c.width,
          c.height * (0.5 + 0.085 * Math.sin(i * 0.071)),
          Math.min(9, c.height * 0.044),
          0,
        ])
        const demo = {
          visible: true,
          alpha: 1,
          mode: 'source-over',
          nodes: [
            {
              kind: 'brush',
              color: pen.color,
              opacity: 100,
              pts: points,
              brush: 0,
              size: Math.min(36, c.height * 0.15),
              mirror: 0,
              radial: 0,
              ...draft,
            },
          ],
        }
        drawScene(ctx, [demo], c.width, c.height, null, world(), t, true)
      } else {
        ctx.scale(c.width / w, c.height / h)
        const list = doc.layers.map((l) => (l === active() ? layer : l))
        drawScene(ctx, list, w, h, doc.background, scene, t, true)
        if (mode === 'tone') tone(ctx, draft)
      }
    }
    if (!paused && mode !== 'tone') requestAnimationFrame(show)
  }
  show(performance.now())
}
function tone(c, d) {
  const im = c.getImageData(0, 0, c.canvas.width, c.canvas.height),
    a = im.data
  const span = Math.max(1, d.white - d.black),
    shifts = [d.red, d.green, d.blue]
  const lut = shifts.map((b) =>
    Array.from({ length: 256 }, (_, i) => {
      const p = Math.min(1, Math.max(0, (i - d.black) / span)) ** (100 / d.gamma)
      return 255 * (p + (4 * p * (1 - p) * d.bend) / 200) + b
    }),
  )
  for (let i = 0; i < a.length; i += 4) for (let j = 0; j < 3; j++) a[i + j] = lut[j][a[i + j]]
  c.putImageData(im, 0, 0)
}
function panel() {
  const { show, btn, row, ib } = ui
  const play = ib('freeze', paused ? Play : Pause, paused ? 'Reproducir' : 'Pausa')
  const apply = row(
    ib('resetScene', RotateCcw, 'Restablecer'),
    btn('applyScene', Check, mode === 'inks' ? 'Usar pincel' : 'Aplicar', 'primary'),
  )
  const view = '<canvas id="sceneView"></canvas>'
  if (mode === 'scene') {
    show(
      'scene',
      'Escena',
      btn('subject', Move3d, 'Objeto · ' + active().name) +
        btn('world', Sun, 'Luz y tiempo') +
        btn('models', Box, 'Añadir modelo') +
        btn('inks', Waves, 'Pinceles animados') +
        btn('paths', Paintbrush, 'Editar trazos') +
        btn('audio', AudioLines, doc.audio ? 'Cambiar sonido' : 'Añadir sonido') +
        (doc.audio ? btn('muteTrack', Trash2, 'Quitar sonido') : '') +
        btn('cloudDemo', Plus, 'Ejemplo · Nubes'),
    )
    return
  }
  if (mode === 'models') {
    show(
      'models',
      'Modelos 3D',
      choices(models, 'model', -1) +
        btn('importOBJ', Plus, 'Importar OBJ') +
        btn('scene', ArrowLeft, 'Escena'),
    )
    return
  }
  if (mode === 'subject')
    show(
      mode,
      'Objeto · ' + active().name,
      view +
        row(play, btn('world', Sun, 'Luz'), btn('models', Box, 'Modelos')) +
        g('mx', 'Posición X', 150, '%', -150) +
        g('my', 'Posición Y', 150, '%', -150) +
        g('scale', 'Escala', 400, '%', 5) +
        g('turn', 'Ángulo', 180, '°', -180) +
        g('dx', 'Recorrido X', 100, '%', -100) +
        g('dy', 'Recorrido Y', 100, '%', -100) +
        g('spin', 'Giro', 360, '°', -360) +
        g('cycles', 'Ciclos', 8, ' ×', 1) +
        (layer.nodes?.some((n) => n.kind === 'model')
          ? g('yaw', 'Orientación', 180, '°', -180) +
            g('pitch', 'Inclinación', 180, '°', -180) +
            g('orbit', 'Vueltas', 2, ' ×', -2) +
            g('rough', 'Rugosidad') +
            g('metal', 'Metal') +
            g('emission', 'Emisión')
          : '') +
        apply,
    )
  if (mode === 'world')
    show(
      mode,
      'Luz y tiempo',
      view +
        row(play, btn('subject', Move3d, 'Objeto')) +
        g('duration', 'Bucle', 12, ' s', 1) +
        g('light', 'Intensidad') +
        g('ambient', 'Ambiente') +
        g('lx', 'Posición X') +
        g('ly', 'Posición Y') +
        g('warmth', 'Temperatura', 100, '%', -100) +
        g('drift', 'Desplazamiento') +
        apply,
    )
  if (mode === 'inks')
    show(
      mode,
      'Movimiento del pincel',
      view +
        g('speed', 'Ciclos', 10, ' ×', 1) +
        g('amount', 'Fuerza') +
        choices(styles, 'effectPen', draft.fx) +
        apply,
    )
  if (mode === 'tone')
    show(
      mode,
      'Niveles y curvas',
      view +
        g('black', 'Negros', 254, '') +
        g('white', 'Blancos', 255, '', 1) +
        g('gamma', 'Gamma', 300, '%', 10) +
        g('bend', 'Curva RGB', 100, '%', -100) +
        g('red', 'Rojo', 100, '', -100) +
        g('green', 'Verde', 100, '', -100) +
        g('blue', 'Azul', 100, '', -100) +
        '<p class="hint">Se aplica a los píxeles de la capa activa.</p>' +
        apply,
    )
  if (mode === 'paths') {
    const count = layer.nodes?.length
    if (!count)
      return show(
        mode,
        'Trazos',
        '<p>Dibuja un trazo o una forma en una capa nueva.</p>' + btn('close', Check, 'Listo'),
      )
    show(
      mode,
      'Trazo ' + (draft.pathIndex + 1) + ' / ' + count,
      view +
        (count > 1 ? g('pathIndex', 'Índice', count - 1, '') : '') +
        row(btn('recolorPath', Palette, 'Usar color'), btn('dropPath', Trash2, 'Quitar')) +
        g('thickness', 'Grosor', 300, '%', 10) +
        g('shiftX', 'Mover X', 100, '%', -100) +
        g('shiftY', 'Mover Y', 100, '%', -100) +
        apply,
    )
  }
  preview()
}
function open(key) {
  mode = key
  const l = active()
  layer = { ...l }
  scene = world(doc.scene)
  if (key === 'subject') draft = layer.motion = pose(l.motion)
  if (key === 'world') draft = scene
  if (key === 'inks') draft = { fx: pen.fx, speed: pen.speed, amount: pen.amount }
  if (key === 'tone') draft = { black: 0, white: 255, gamma: 100, bend: 0, red: 0, green: 0, blue: 0 }
  if (key === 'paths')
    draft = { pathIndex: (l.nodes?.length || 1) - 1, thickness: 100, shiftX: 0, shiftY: 0 }
  panel()
}
function edit() {
  const { pathIndex, shiftX, shiftY, thickness, color } = draft
  const k = thickness / 100
  layer.nodes = active().nodes.map((n, i) =>
    i !== pathIndex
      ? n
      : {
          ...n,
          color: color || n.color,
          size: n.size * k,
          pts: n.pts.map(([x, y, r, a]) => [
            x + (art.width * shiftX) / 100,
            y + (art.height * shiftY) / 100,
            r * k,
            a,
          ]),
        },
  )
}
export function directorInput(el) {
  if ($('overlay').dataset.panel !== mode || !draft || !Object.hasOwn(draft, el.id)) return false
  draft[el.id] = +el.value
  if (mode === 'paths') {
    if (el.id === 'pathIndex') {
      $('heading').querySelector('h3').textContent =
        'Trazo ' + (+el.value + 1) + ' / ' + active().nodes.length
      delete draft.color
    }
    edit()
  }
  if (mode === 'tone' || paused) preview()
  return true
}
export function addModel(id, color = pen.color, name = models[id], size = 0.26, position = motion) {
  add(name)
  const l = active(),
    w = art.width,
    h = art.height
  l.nodes = [
    {
      kind: 'model',
      model: id,
      color,
      opacity: 100,
      pts: [[w / 2, h / 2, 1, 0]],
      size: Math.min(w, h) * size,
    },
  ]
  l.motion = pose(position)
  rebuild(l, w, h, doc.scene)
}
export function clouds() {
  doc.scene = world({ light: 55, drift: 33, lx: 46, ly: 17, duration: 6, warmth: 32, ambient: 62 })
  const w = art.width,
    h = art.height
  const c = active().c.getContext('2d'),
    g = c.createLinearGradient(0, 0, 0, h)
  ;['#172f69', '#7668ad', '#ff947a', '#ffda8b'].forEach((v, i) =>
    g.addColorStop([0, 0.46, 0.75, 1][i], v),
  )
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.fillStyle = '#fff6c8'
  c.beginPath()
  c.arc(0.64 * w, 0.63 * h, h * 0.144, 0, Math.PI * 2)
  c.fill()
  active().name = 'Cielo y sol'
  for (let j = 1; j < 98; j++) {
    c.fillStyle = 'rgba(245,236,255,' + (0.27 + 0.21 * Math.cos(j * 11)) + ')'
    const x = w * (0.5 + 0.495 * Math.sin(j * 3.213)),
      y = h * 0.4 * (0.5 + 0.5 * Math.cos(j * 2.232))
    c.beginPath()
    c.arc(x, y, j % 9 === 0 ? 1.7 : 0.9, 0, 2 * Math.PI)
    c.fill()
  }
  for (const [x, y, r] of [
    [0.75, 0.48, 11],
    [0.78, 0.45, 8],
    [0.82, 0.46, 6],
    [0.8, 0.42, 4],
  ]) {
    c.lineWidth = 1.9
    c.strokeStyle = '#372b50'
    c.beginPath()
    c.moveTo(x * w - r, y * h - r * 0.4)
    c.quadraticCurveTo(x * w - r * 0.35, y * h - r * 0.4, x * w, y * h)
    c.quadraticCurveTo(x * w + r * 0.35, y * h - r * 0.4, x * w + r, y * h - r * 0.4)
    c.stroke()
  }
  addModel(6, '#f6e5ee', 'Nubes lejanas', 0.19, { mx: 21, my: -24, dx: -12, dy: 2 })
  addModel(6, '#fff3da', 'Nube de luz', 0.31, { mx: -21, my: -6, dx: 14, dy: -3 })
  const land = add('Montañas')
  for (let i = 0; i < 5; i++) {
    land.fillStyle = ['#c47b87', '#945e82', '#564878', '#33345a', '#1a1c3d'][i]
    land.beginPath()
    land.moveTo(0, h)
    for (let j = 0; j <= 130; j++) {
      const u = j / 130
      land.lineTo(
        u * w,
        h *
          (0.72 +
            i * 0.065 -
            0.115 * Math.abs(u - 0.6) * 2 +
            0.037 * Math.sin(u * 13 + i * 2.4) +
            0.014 * Math.sin(33 * u + i) +
            0.007 * Math.sin(j * 7.3)),
      )
    }
    land.lineTo(w, h)
    land.closePath()
    land.fill()
  }
  for (let i = 0; i < 100; i++) {
    const x = (i * w) / 99,
      edge = Math.abs(x / w - 0.5) * 2
    if (edge < 0.52) continue
    const height = 20 + edge ** 3 * (66 + 48 * Math.cos(i * 63.25))
    land.fillStyle = '#13182f'
    for (let k = 0; k < 6; k++) {
      const bottom = h - height * (0.68 - k * 0.18),
        width = height * (0.045 + 0.02 * k)
      land.beginPath()
      land.moveTo(x, bottom - height * 0.32)
      land.lineTo(x - width, bottom)
      land.lineTo(x + width, bottom)
      land.fill()
    }
  }
  add('Boceto')
  doc.index = 2
}
export async function directorAction(k, i) {
  const l = active(),
    { close, changed, notify } = ui
  if (['scene', 'subject', 'world', 'models', 'inks', 'paths', 'tone'].includes(k)) {
    open(k)
    return true
  }
  switch (k) {
    case 'freeze':
      paused = !paused
      panel()
      break
    case 'resetScene':
      if (mode === 'world') scene = draft = world()
      else if (mode === 'subject') draft = layer.motion = pose()
      else if (mode === 'inks') draft = { fx: 0, speed: 2, amount: 46 }
      else {
        open(mode)
        break
      }
      panel()
      break
    case 'effectPen':
      draft.fx = i
      panel()
      break
    case 'model':
      remember()
      addModel(i)
      changed()
      open('subject')
      break
    case 'recolorPath':
      draft.color = pen.color
      edit()
      preview()
      break
    case 'dropPath':
      remember()
      l.nodes = l.nodes.filter((_, i) => i !== draft.pathIndex)
      rebuild(l, art.width, art.height, doc.scene)
      close()
      changed()
      break
    case 'importOBJ':
      $('objfile').click()
      break
    case 'audio':
      $('sound').click()
      break
    case 'muteTrack':
      remember()
      doc.audio = null
      close()
      changed()
      break
    case 'applyScene':
      if (mode === 'inks') {
        if (draft.fx !== pen.fx || !draft.fx) pen.presetId = -1
        Object.assign(pen, draft)
        pen.tool = 'brush'
        if (pen.brush === 18) pen.brush = 0
        close()
        ui.tools()
        notify(styles[draft.fx])
        break
      }
      if (mode === 'tone' && draft.white <= draft.black) throw Error('Blancos debe superar a negros')
      remember()
      if (mode === 'paths') {
        l.nodes = layer.nodes
        rebuild(l, art.width, art.height, doc.scene)
      }
      if (mode === 'tone') {
        tone(l.c.getContext('2d'), draft)
        flatten(l)
        l.png = null
      }
      if (mode === 'subject') {
        l.motion = pose(draft)
        if (l.nodes?.some((n) => n.kind === 'model')) rebuild(l, art.width, art.height, doc.scene)
      }
      if (mode === 'world') doc.scene = world(draft)
      close()
      changed()
      break
    default:
      return false
  }
  return true
}
export async function soundFile(file) {
  if (!file) return
  if (file.size > 8000000) throw Error('Usa un audio de hasta 8 MB')
  const ctx = new AudioContext()
  try {
    const buf = await ctx.decodeAudioData(await file.arrayBuffer())
    if (buf.duration > 180) throw Error('Máximo de tres minutos')
  } finally {
    await ctx.close()
  }
  const data = await new Promise((ok, fail) => {
    const r = new FileReader()
    r.onload = () => ok(r.result)
    r.onerror = fail
    r.readAsDataURL(file)
  })
  remember()
  doc.audio = data
  ui.close()
  ui.changed()
  ui.notify('Sonido añadido')
}

export async function importModel(file) {
  if (!file) return
  if (file.size > 3000000) throw Error('Usa un OBJ de hasta 3 MB')
  const faces = parseOBJ(await file.text())
  remember()
  addModel(0, pen.color, file.name.slice(0, 46), 0.29)
  const l = active()
  l.nodes[0].faces = faces
  rebuild(l, art.width, art.height, doc.scene)
  ui.changed()
  open('subject')
}

import { presets, preset as motionPreset } from './motionTips.js'
import { produce, formatsMenu } from './export.js'
import { Box, Waves, Droplet, Triangle, Blend as Liquify, AudioLines, PenLine } from 'lucide'
import {
  directorAction,
  directorInput,
  setupDirector,
  clouds,
  soundFile,
  importModel,
} from './director.js'
import { animated, flatten, drawNodes } from './scene.js'
import { invalidateDetail } from './paint.js'
import { colorControls } from './colors.js'
import {
  setupTimeline,
  timeline,
  resetTimeline,
  timeAction,
  timelineSlider,
  isExpanded,
  isPlaying,
  stop,
  encodeAnimation,
} from './timeline.js'
import { effects, processImage, analyze } from './extras.js'
import {
  Scan,
  Minimize,
  Clapperboard,
  ChartColumn,
  PaintRoller,
  SwatchBook,
  Stamp,
  Sun,
  Settings2,
  Star,
  Hexagon,
  Wallpaper,
  ArrowLeft,
} from 'lucide'
import {
  createElement,
  Brush,
  Eraser,
  PaintBucket,
  Pipette,
  Shapes,
  Move,
  Layers,
  Ellipsis,
  Undo2,
  Redo2,
  Cloud,
  Download,
  Plus,
  Minus,
  ChevronDown,
  Maximize,
  Eye,
  EyeOff,
  SlidersHorizontal,
  X,
  Grid2X2,
  FlipHorizontal2,
  FlipVertical2,
  RotateCw,
  ImagePlus,
  FileImage,
  FolderOpen,
  Trash2,
  Copy,
  ArrowUp,
  ArrowDown,
  Merge,
  Type,
  Sparkles,
  CloudUpload,
  CloudDownload,
  RefreshCw,
  Check,
  PenTool,
  Blend,
  Focus,
  Lock,
  SquarePen,
  GalleryHorizontal,
  LogOut,
  Save,
  FilePlus,
  HelpCircle,
  MousePointer2,
  Film,
  Paintbrush,
  SquareDashed,
  Scissors,
} from 'lucide'
import {
  $,
  doc,
  active,
  art,
  canvas,
  copy,
  db,
  add,
  reset,
  snapshot,
  projectData,
  storeFrame,
  remember,
  openDoc,
  render,
  schedule,
  saveNow,
  modes,
} from './document.js'
import { makeTip, restoreTip, connect, fit, pen, grid, zoom, brushes, sample, drawing } from './paint.js'
import * as cloud from './cloud.js'

const icon = (node, size = 20) =>
  createElement(node, { width: size, height: size, 'stroke-width': 1.8 }).outerHTML
const safe = (t) =>
  String(t)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const btn = (key, i, text = '', cls = '', hint = text) =>
  '<button data-action="' +
  key +
  '" aria-label="' +
  safe(hint) +
  '" title="' +
  safe(hint) +
  '" class="' +
  cls +
  '">' +
  (i ? icon(i) : '') +
  (text ? '<span class="clip">' + safe(text) + '</span>' : '') +
  '</button>'
const ib = (key, i, hint, cls) => btn(key, i, '', cls, hint)
const bar = (key, text, value, max = 100, suffix = '%', min = 1) =>
  '<label class="bar">' +
  text +
  '<input type="range" aria-label="' +
  safe(key === 'size' ? 'Tamaño del pincel' : key === 'opacity' ? 'Opacidad del pincel' : text) +
  '" id="' +
  key +
  '" min="' +
  min +
  '" max="' +
  max +
  '" value="' +
  value +
  '" style="--p:' +
  (100 * (value - min)) / (max - min) +
  '%"><output data-unit="' +
  suffix +
  '">' +
  value +
  suffix +
  '</output></label>'
const row = (...buttons) => '<div class="row">' + buttons.join('') + '</div>'
const input = (id, val, placeholder = '', type = 'text') =>
  '<input id="' +
  id +
  '" type="' +
  type +
  '" placeholder="' +
  safe(placeholder) +
  '" aria-label="' +
  safe(placeholder || id) +
  '" value="' +
  safe(val) +
  '" maxlength="60">'
const palette = [
  '#ffffff',
  '#ffdbc4',
  '#ffb18a',
  '#ff735f',
  '#f14d55',
  '#a63958',
  '#572746',
  '#fff3ac',
  '#ffca57',
  '#ec9347',
  '#a75939',
  '#804758',
  '#533042',
  '#181723',
  '#a1e5d7',
  '#5fbeaa',
  '#247d88',
  '#234f6a',
  '#5577c4',
  '#8870b9',
  '#bd92d4',
]
let panel = '',
  noticeTimer,
  files = [],
  backups = [],
  user,
  callback
function notify(text) {
  $('notice').textContent = text
  $('notice').hidden = false
  clearTimeout(noticeTimer)
  noticeTimer = setTimeout(() => ($('notice').hidden = true), 3200)
}
window.notify = notify
function close() {
  if (panel === 'area') {
    grid()
    pen.tool = 'brush'
  }
  panel = ''
  $('overlay').hidden = true
  $('inside').replaceChildren()
}
function show(id, title, html) {
  $('overlay').dataset.panel = id
  panel = id
  $('heading').innerHTML = '<h3>' + safe(title) + '</h3>' + ib('close', X, 'Cerrar')
  $('inside').innerHTML = html
  $('inside').scrollTop = 0
  $('overlay').hidden = false
}
function ask(message, action) {
  callback = action
  show(
    'ask',
    'Confirmar',
    '<p>' +
      safe(message) +
      '</p>' +
      row(btn('close', null, 'Cancelar'), btn('accept', Check, 'Aceptar', 'primary')),
  )
}
function colors() {
  return (
    row('<h3>Color</h3>', btn('color', null, pen.color.toUpperCase())) +
    '<div class="palette">' +
    palette
      .map(
        (v) =>
          '<button data-action="pick:' +
          v +
          '" aria-label="' +
          v +
          '" class="' +
          (v === pen.color ? 'picked' : '') +
          '" style="background:' +
          v +
          '"></button>',
      )
      .join('') +
    '</div>'
  )
}
function layers() {
  const l = active()
  return (
    row(
      '<h3>Capas</h3>',
      ib('options', SlidersHorizontal, 'Opciones de capa'),
      ib('add', Plus, 'Añadir capa'),
    ) +
    doc.layers
      .map(
        (q, i) =>
          '<div class="layer row ' +
          (i === doc.index ? 'current' : '') +
          '"><button data-action="layer:' +
          i +
          '"><img alt="" src="' +
          q.png +
          '"><span class="clip">' +
          safe(q.name) +
          '<small>' +
          modes[q.mode] +
          ' · ' +
          Math.round(q.alpha * 100) +
          ' %' +
          (q.lock ? ' · α' : '') +
          '</small></span></button>' +
          ib('eye:' + i, q.visible ? Eye : EyeOff, q.visible ? 'Ocultar capa' : 'Mostrar capa') +
          '</div>',
      )
      .reverse()
      .join('') +
    '<div class="layer row"><button data-action="background"><span class="dot" style="background:' +
    (doc.background || 'transparent') +
    '"></span>Fondo</button>' +
    ib('toggleBg', doc.background ? Eye : EyeOff, 'Alternar fondo') +
    '</div>'
  )
}
function tools() {
  const specs = [
    ['brush', Brush, 'Pincel'],
    ['scene', Box, 'Escena'],
    ['erase', Eraser, 'Borrador'],
    [
      pen.tool === 'gradient' ? 'gradient' : 'fill',
      pen.tool === 'gradient' ? PaintRoller : PaintBucket,
      pen.tool === 'gradient' ? 'Degradado' : 'Relleno',
    ],
    ['picker', Pipette, 'Cuentagotas', true],
    ['shape', Shapes, 'Formas', true],
    ['move', Move, 'Mover capa', true],
  ]
  $('tools').innerHTML =
    specs
      .map(([key, i, title, extra]) =>
        ib(key, i, title, (pen.tool === key ? 'on ' : '') + (extra ? 'extra' : '')),
      )
      .join('') +
    '<div class="sep"></div><button data-action="color" aria-label="Color"><span class="dot" style="background:' +
    pen.color +
    '"></span></button>' +
    ib('layers', Layers, 'Capas') +
    ib(
      'more',
      Ellipsis,
      'Más herramientas',
      ['shape', 'move', 'select', 'picker', 'smudge', 'liquify', 'cloneInk'].includes(pen.tool)
        ? 'on'
        : '',
    )
  $('colors').innerHTML = colors()
  $('stack').innerHTML = layers()
  $('title').innerHTML =
    '<button data-action="gallery" aria-label="Abrir galería"><span class="clip">' +
    safe(doc.name) +
    '</span>' +
    icon(ChevronDown, 15) +
    '</button>'
  $('top').innerHTML =
    ib('undo', Undo2, 'Deshacer') +
    ib('redo', Redo2, 'Rehacer') +
    ib('animate', Clapperboard, 'Animación', isExpanded() ? 'on' : '') +
    ib('focus', Scan, 'Solo lienzo') +
    ib('cloud', Cloud, 'Nube') +
    btn('export', Download, 'Exportar', 'primary')
  for (const op of ['undo', 'redo'])
    document.querySelector('[data-action=' + op + ']').disabled = !doc[op].length
  timeline()
  if (panel === 'layers') showLayers()
}
function controls() {
  $('controls').innerHTML =
    bar('size', icon(PenTool, 16), pen.size, 250, ' px') + bar('opacity', icon(Blend, 17), pen.opacity)
  $('zoom').innerHTML = ib('out', Minus, 'Alejar') + '<span></span>' + ib('in', Plus, 'Acercar')
  $('fit').innerHTML = ib('fit', Maximize, 'Encuadrar') + ib('new', Plus, 'Nuevo lienzo')
  $('return').innerHTML = ib('focus', Minimize, 'Mostrar herramientas')
}
function changed() {
  invalidateDetail()
  render()
  storeFrame(true)
  schedule()
  tools()
}
function ready() {
  resetTimeline()
  close()
  changed()
  controls()
  grid()
  fit()
}
function showLayers() {
  show('layers', 'Capas del lienzo', layers())
}
function pick(v) {
  pen.color = v
  pen.tool = 'brush'
  close()
  tools()
}
function options() {
  const l = active()
  show(
    'options',
    'Editar capa',
    input('renameLayer', l.name, 'Nombre de capa') +
      '<select id="mode" aria-label="Modo de fusión">' +
      Object.entries(modes)
        .map(
          ([v, t]) =>
            '<option value="' + v + '" ' + (l.mode === v ? 'selected' : '') + '>' + t + '</option>',
        )
        .join('') +
      '</select>' +
      bar('alpha', 'Opacidad', Math.round(l.alpha * 100), 100, '%', 0) +
      btn('subject', Box, 'Movimiento y material') +
      btn('applyLayer', Check, 'Aplicar cambios', 'primary') +
      row(btn('up', ArrowUp, 'Subir'), btn('down', ArrowDown, 'Bajar')) +
      btn('lock', Lock, l.lock ? 'Desbloquear alfa' : 'Bloquear alfa') +
      btn('duplicate', Copy, 'Duplicar') +
      btn('merge', Merge, 'Combinar hacia abajo') +
      btn('mask', Blend, 'Aplicar como máscara inferior') +
      btn('clear', Eraser, 'Vaciar capa') +
      btn('delete', Trash2, 'Eliminar capa', 'danger'),
  )
}
let favorites = JSON.parse(localStorage.getItem('favorites') || '[]')
function brushMenu() {
  show(
    'brush',
    'Pinceles',
    row(btn('precision', Settings2, 'Ajustes'), btn('makeTip', Stamp, 'Crear sello')) +
      row(
        btn('catalog', Waves, 'Animados · 37', pen.presetId >= 0 ? 'on' : ''),
        btn('inks', Waves, 'Movimiento', pen.fx ? 'on' : ''),
      ) +
      '<div class="brushList">' +
      brushes
        .map(
          (name, i) =>
            '<div class="brushCell ' +
            (i === pen.brush ? 'selected' : '') +
            '"><button data-action="type:' +
            i +
            '" aria-label="' +
            name +
            '"><canvas width="200" height="44"></canvas>' +
            name +
            '</button>' +
            ib('favorite:' + i, Star, 'Favorito · ' + name, favorites.includes(i) ? 'starred' : '') +
            '</div>',
        )
        .join('') +
      '</div>',
  )
  $('inside')
    .querySelectorAll('canvas')
    .forEach((el, i) => {
      sample(el, i)
      if (favorites.includes(i)) el.closest('.brushCell').style.order = -1
    })
}
function precision() {
  show(
    'precision',
    brushes[pen.brush],
    bar('smooth', 'Suavizar', pen.smooth, 95, '%', 0) +
      bar('spacing', 'Espaciado', pen.spacing, 350, '%', 10) +
      bar('density', 'Densidad', pen.density) +
      bar('tipAngle', 'Ángulo de trama', pen.tipAngle, 180, '°', 0) +
      btn('pressure', PenTool, 'Presión', pen.pressure ? 'on' : '') +
      btn('onlyPen', MousePointer2, 'Solo lápiz', pen.onlyPen ? 'on' : '') +
      btn('wrap', Wallpaper, 'Repetir en bordes', pen.wrap ? 'on' : '') +
      btn('brushMenu', ArrowLeft, 'Pinceles'),
  )
}
function focusMode() {
  close()
  const zen = document.body.classList.toggle('zen')
  if (window.Android?.focusMode) Android.focusMode(zen)
  requestAnimationFrame(fit)
}
let effect = 'pixel'
function effectsPanel() {
  show(
    'effects',
    'Efectos',
    '<canvas id="preview"></canvas><div class="effects">' +
      Object.entries(effects)
        .map(([k, label]) => btn('effect:' + k, null, label, k === effect ? 'on' : ''))
        .join('') +
      '</div>' +
      bar('amount', 'Intensidad', 45) +
      btn('commitEffect', Check, 'Aplicar', 'primary'),
  )
  previewEffect()
}
function filtered(source, ratio) {
  return processImage(source, effect, Number($('amount').value), [pen.color, pen.gradient], ratio)
}
function previewEffect() {
  const v = $('preview'),
    k = Math.min(1, 420 / Math.max(art.width, art.height))
  v.width = Math.round(art.width * k)
  v.height = Math.round(art.height * k)
  const c = v.getContext('2d')
  c.drawImage(active().c, 0, 0, v.width, v.height)
  const out = filtered(v, k)
  c.clearRect(0, 0, v.width, v.height)
  c.drawImage(out, 0, 0)
}
function extract() {
  const { hist, colors } = analyze()
  show(
    'extract',
    'Color del lienzo',
    '<div class="hist">' +
      [...hist]
        .map(
          (n, i) =>
            '<i style="height:' +
            Math.round(100 * Math.sqrt(n / Math.max(1, ...hist))) +
            '%;background:hsl(0,0%,' +
            (24 + i) +
            '%)"></i>',
        )
        .join('') +
      '</div><div class="palette">' +
      colors
        .map(
          (v) =>
            '<button aria-label="' +
            v +
            '" data-action="pick:' +
            v +
            '" style="background:' +
            v +
            '"></button>',
        )
        .join('') +
      '</div>' +
      (colors.length
        ? btn('keepPalette', SwatchBook, 'Guardar paleta', 'primary')
        : '<p>Lienzo vacío</p>'),
  )
}
async function gallery() {
  await saveNow()
  files = (await db('getAll')).sort((a, b) => b.time - a.time)
  show(
    'gallery',
    'Galería',
    row(btn('new', Plus, 'Nuevo', 'primary'), btn('import', FolderOpen, 'Abrir archivo')) +
      row(
        btn('rename', SquarePen, 'Renombrar'),
        btn('clone', Copy, 'Duplicar'),
        ib('trash', Trash2, 'Eliminar actual', 'danger'),
      ) +
      '<div class="tiles">' +
      files
        .map(
          (q, i) =>
            '<button data-action="open:' +
            i +
            '"><img alt="" src="' +
            q.thumb +
            '"><div class="clip">' +
            safe(q.name) +
            '</div><small>' +
            q.width +
            ' × ' +
            q.height +
            ' px</small></button>',
        )
        .join('') +
      '</div>' +
      '<p>Los dibujos se guardan en este dispositivo. Exporta el proyecto o sube una copia antes de desinstalar.</p>' +
      btn('update', RefreshCw, 'Buscar actualizaciones · 1.2.0'),
  )
}
function create() {
  show(
    'new',
    'Nuevo lienzo',
    input('name', '', 'Nombre del dibujo') +
      row(
        '<label>Ancho (px)' + input('width', 1080, 'Ancho', 'number') + '</label>',
        '<label>Alto (px)' + input('height', 1350, 'Alto', 'number') + '</label>',
      ) +
      row(...['1080×1080', '1080×1920', '1920×1080'].map((v) => btn('preset:' + v, null, v))) +
      btn('white', FilePlus, 'Crear lienzo', 'primary') +
      btn('transparent', Grid2X2, 'Crear transparente') +
      btn('demo', GalleryHorizontal, 'Abrir ejemplo editable') +
      btn('cloudDemo', Box, 'Escena · Nubes'),
  )
}
function more() {
  const entries = [
    ['smudge', Droplet, 'Difuminar'],
    ['liquify', Liquify, 'Licuar'],
    ['cloneInk', Stamp, 'Clonar'],
    ['scene', Box, 'Escena'],
    ['catalog', Waves, 'Animados'],
    ['paths', PenLine, 'Trazos'],
    ['tone', SlidersHorizontal, 'Niveles'],
    ['models', Box, 'Modelos 3D'],
    ['audio', AudioLines, 'Sonido'],
    ['picker', Pipette, 'Muestra'],
    ['fill', PaintBucket, 'Relleno'],
    ['move', Move, 'Mover'],
    ['shape', Shapes, 'Formas'],
    ['brushMenu', Paintbrush, 'Pinceles'],
    ['text', Type, 'Texto'],
    ['image', ImagePlus, 'Imagen'],
    ['selection', SquareDashed, 'Selección'],
    ['transform', Focus, 'Transformar'],
    ['gradient', PaintRoller, 'Degradado'],
    ['filters', Sun, 'Ajustes'],
    ['effects', Sparkles, 'Efectos'],
    ['extract', ChartColumn, 'Paleta'],
    ['guide', Grid2X2, 'Guías'],
    ['animate', Clapperboard, 'Animación'],
    ['options', Layers, 'Capa'],
    ['cloud', Cloud, 'Nube'],
    ['help', HelpCircle, 'Ayuda'],
  ]
  show(
    'more',
    'Herramientas',
    '<div class="toolGrid">' + entries.map((v) => btn(...v)).join('') + '</div>',
  )
}
async function exportFile(format) {
  const byLayer = format === 'layerGif'
  if (byLayer) format = 'gif'
  const project = format === 'andcreate'
  let mime = format === 'gif' ? 'image/gif' : project ? 'application/json' : 'image/' + format
  const name =
    doc.name.replace(/[^a-zA-Z0-9áéíóúñ _-]/gi, '_') + '.' + (format === 'png2' ? 'png' : format)
  const blob = !['gif', 'png', 'jpeg', 'andcreate'].includes(format)
    ? await produce(format, notify)
    : format === 'gif'
      ? await encodeAnimation(byLayer)
      : project
        ? new Blob([JSON.stringify(projectData())], { type: mime })
        : await new Promise((ok) => art.toBlob(ok, mime, 0.97))
  if (!blob) throw Error('No se pudo exportar')
  mime = blob.type || mime
  if (window.Android) {
    if (blob.size > 64000000) throw Error('Máximo de 64 MB en Android')
    const reader = new FileReader()
    reader.onload = () => Android.save(name, mime, reader.result.split(',')[1])
    reader.readAsDataURL(blob)
  } else {
    const a = document.createElement('a')
    a.href = URL.createObjectURL(blob)
    a.download = name
    a.click()
    setTimeout(() => URL.revokeObjectURL(a.href), 30000)
  }
  close()
}
async function readFile(file) {
  if (!file) return
  if (file.size > 64000000) throw Error('Archivo demasiado grande')
  if (file.type.startsWith('image/') || /\.(jpg|jpeg|png|webp)$/i.test(file.name)) {
    const img = await createImageBitmap(file)
    const r = Math.min(art.width / img.width, art.height / img.height)
    remember()
    add('Imagen').drawImage(
      img,
      (art.width - img.width * r) / 2,
      (art.height - img.height * r) / 2,
      img.width * r,
      img.height * r,
    )
    img.close()
    close()
    changed()
  } else {
    await saveNow()
    await openDoc(JSON.parse(await file.text()), true)
    ready()
  }
}
async function cloudPanel() {
  show('cloud', 'Nube privada', '<p>Abriendo tu espacio…</p>')
  user = await cloud.session()
  if (panel !== 'cloud') return
  if (!user) {
    show(
      'cloud',
      'Nube privada',
      '<p>Guarda y recupera proyectos con todas sus capas. Los archivos locales seguirán en el dispositivo.</p>' +
        input('mail', '', 'Correo electrónico', 'email') +
        input('password', '', 'Contraseña · mín. 8 caracteres', 'password') +
        btn('login', Cloud, 'Iniciar sesión', 'primary') +
        btn('signup', Plus, 'Crear cuenta') +
        '<div id="google"></div><small>El registro depende del servicio de correo de Supabase.</small>',
    )
    if (window.Android && (await cloud.googleAvailable().catch(() => false)) && $('google'))
      $('google').innerHTML = btn('google', LogOut, 'Continuar con Google')
    return
  }
  show(
    'cloud',
    'Nube privada',
    '<p>' +
      safe(user.email) +
      '</p>' +
      btn('backup', CloudUpload, 'Subir copia del proyecto', 'primary') +
      btn('logout', LogOut, 'Cerrar sesión') +
      '<div id="copies">Cargando…</div>',
  )
  backups = await cloud.list(user)
  if ($('copies'))
    $('copies').innerHTML =
      backups
        .map((f, i) =>
          row(
            btn(
              'restore:' + i,
              CloudDownload,
              f.name.replace(/_\d+\.json$/, '') + ' · ' + new Date(f.created_at).toLocaleDateString(),
            ),
            ib('remove:' + i, Trash2, 'Eliminar copia'),
          ),
        )
        .join('') || '<p>Todavía no tienes copias.</p>'
}
window.finishLogin = async (code) => {
  try {
    await cloud.complete(code)
    await cloudPanel()
  } catch (e) {
    notify('No se pudo completar el acceso con Google')
  }
}
let area
function selection(path) {
  area = path
  show(
    'area',
    'Selección',
    btn('part:copy', Copy, 'Copiar a una capa') +
      btn('part:cut', Scissors, 'Cortar y mover') +
      btn('part:erase', Eraser, 'Borrar zona'),
  )
}
async function act(action) {
  if (doc.busy || drawing()) return
  try {
    const [k, v] = action.split(':'),
      i = Number(v),
      l = active(),
      a = doc.index,
      w = art.width,
      h = art.height
    if (isPlaying() && k !== 'play') stop()
    if (
      [
        'scene',
        'subject',
        'importOBJ',
        'models',
        'model',
        'world',
        'paths',
        'tone',
        'inks',
        'applyScene',
        'effectPen',
        'resetScene',
        'freeze',
        'dropPath',
        'recolorPath',
        'audio',
        'muteTrack',
      ].includes(k)
    )
      return await directorAction(k, i)
    if (k === 'cloudDemo') {
      await saveNow()
      reset(960, 640, 'Nubes al atardecer')
      clouds()
      pen.tool = 'brush'
      ready()
      return
    }
    if (
      [
        'animate',
        'frame',
        'blank',
        'play',
        'onion',
        'sequenceOptions',
        'duplicateFrame',
        'removeFrame',
        'earlier',
        'later',
        'ping',
      ].includes(k)
    )
      return await timeAction(k, i)
    if (
      ['brush', 'liquify', 'cloneInk', 'smudge', 'erase', 'fill', 'picker', 'move', 'shape'].includes(k)
    ) {
      if (k === 'brush' && pen.tool === k) return brushMenu()
      if (k === 'shape')
        return show(
          'shape',
          'Forma',
          btn('form:line', PenTool, 'Línea') +
            btn('form:rect', SquareDashed, 'Rectángulo') +
            btn('form:polygon', Hexagon, 'Hexágono') +
            btn('form:star', Star, 'Estrella') +
            btn('form:ellipse', Shapes, 'Elipse'),
        )
      if (k === 'fill' && pen.tool === 'fill')
        return show(
          'fill',
          'Relleno',
          bar('tolerance', 'Tolerancia', pen.tolerance, 100, '%', 0) +
            btn('close', Check, 'Listo', 'primary'),
        )
      pen.tool = k
      close()
      tools()
      if (k === 'cloneInk') {
        pen.origin = null
        notify('Toca el origen y dibuja en el destino')
      }
      if (k === 'picker') notify('Toca un color del lienzo')
      if (k === 'move') notify('Arrastra para mover la capa activa')
      return
    }
    switch (k) {
      case 'close':
        return close()
      case 'accept':
        close()
        return await callback()
      case 'more':
        return more()
      case 'brushMenu':
        return brushMenu()
      case 'catalog':
        show(
          'catalog',
          'Pinceles animados',
          btn('inks', Settings2, 'Ajustar movimiento') +
            '<div class="tools-compact">' +
            presets
              .map(
                ([name], i) =>
                  '<button data-action="presetInk:' +
                  i +
                  '" class="miniTip ' +
                  (i === pen.presetId ? 'on' : '') +
                  '"><canvas width="214" height="52"></canvas>' +
                  name +
                  '</button>',
              )
              .join('') +
            '</div>',
        )
        return animateTips()
      case 'presetInk':
        Object.assign(pen, motionPreset(i))
        pen.tool = 'brush'
        close()
        tools()
        notify(presets[i][0])
        return
      case 'type':
        if (pen.presetId >= 0) {
          pen.fx = 0
          pen.spacing = Number(localStorage.getItem('brush.spacing') || 100)
          pen.density = Number(localStorage.getItem('brush.density') || 65)
        }
        pen.presetId = -1
        pen.brush = i
        pen.tool = 'brush'
        close()
        tools()
        return
      case 'form':
        pen.shape = v
        pen.tool = 'shape'
        close()
        tools()
        return
      case 'gradient':
        return show(
          'gradient',
          'Degradado',
          row(
            input('fromColor', pen.color, 'Inicio', 'color'),
            input('toColor', pen.gradient, 'Fin', 'color'),
          ) + row(btn('grad:line', PenTool, 'Lineal'), btn('grad:circle', Sun, 'Radial')),
        )
      case 'grad':
        pen.color = $('fromColor').value
        pen.gradient = $('toColor').value
        pen.radialFill = v === 'circle'
        pen.tool = 'gradient'
        close()
        tools()
        return
      case 'makeTip':
        return ask(
          brushes.length > 18
            ? '¿Reemplazar Mi sello con la silueta de esta capa?'
            : '¿Usar la silueta de la capa activa como sello?',
          () => {
            makeTip()
            tools()
            notify('Mi sello guardado')
          },
        )
      case 'precision':
        return precision()
      case 'favorite': {
        const pos = $('inside').scrollTop
        favorites = favorites.includes(i) ? favorites.filter((n) => n !== i) : [i, ...favorites]
        localStorage.setItem('favorites', JSON.stringify(favorites))
        brushMenu()
        $('inside').scrollTop = pos
        return
      }
      case 'focus':
        return focusMode()
      case 'extract':
        return extract()
      case 'keepPalette': {
        const { colors } = analyze()
        palette.splice(0, colors.length, ...colors)
        localStorage.setItem('savedPalette', JSON.stringify(palette))
        close()
        tools()
        return
      }
      case 'effects':
        return effectsPanel()
      case 'effect':
        effect = v
        for (const button of document.querySelectorAll('.effects button'))
          button.classList.toggle('on', button.dataset.action === action)
        previewEffect()
        return
      case 'commitEffect':
        remember()
        flatten(l)
        l.c = filtered(l.c, 1)
        l.png = null
        close()
        changed()
        return
      case 'wrap':
      case 'pressure':
      case 'onlyPen':
        pen[k] = !pen[k]
        return precision()
      case 'in':
        return zoom(1.25)
      case 'out':
        return zoom(0.8)
      case 'fit':
        return fit()
      case 'color':
        show(
          'color',
          'Color',
          '<div id="sv"><div></div></div><input aria-label="Tono" id="hueStrip" type="range" min="0" max="360">' +
            row(input('wheel', pen.color, 'Color', 'color'), input('hex', pen.color, 'Hexadecimal')) +
            btn('applyColor', Check, 'Usar color', 'primary') +
            btn('picker', Pipette, 'Tomar del lienzo') +
            colors(),
        )
        return colorControls(pen.color)
      case 'pick':
        return pick(v)
      case 'applyColor': {
        const code = $('hex').value
        if (!/^#[0-9a-f]{6}$/i.test(code)) throw Error('Escribe un color como #FF735F')
        if (!palette.includes(code)) {
          palette.pop()
          palette.unshift(code)
        }
        return pick(code)
      }
      case 'undo':
      case 'redo': {
        const to = k === 'undo' ? 'redo' : 'undo'
        if (!doc[k].length) return
        doc[to].push(snapshot())
        await openDoc(doc[k].pop(), false, true)
        changed()
        return
      }
      case 'gallery':
        return await gallery()
      case 'new':
        return create()
      case 'preset':
        ;[$('width').value, $('height').value] = v.split('×')
        return
      case 'demo':
      case 'white':
      case 'transparent': {
        const demo = k === 'demo',
          name = $('name').value
        await saveNow()
        reset(
          demo ? 1080 : +$('width').value,
          demo ? 1350 : +$('height').value,
          demo ? 'Lago al atardecer' : name,
          demo,
        )
        if (k === 'transparent') doc.background = null
        pen.tool = 'brush'
        ready()
        return
      }
      case 'open':
        await saveNow()
        await openDoc(files[i])
        ready()
        return
      case 'clone':
        await saveNow()
        await openDoc(snapshot(), true)
        ready()
        return
      case 'rename':
        return show(
          'rename',
          'Nombre del dibujo',
          input('name', doc.name, 'Nombre') + btn('saveName', Check, 'Guardar', 'primary'),
        )
      case 'saveName':
        doc.name = $('name').value.trim() || 'Sin título'
        close()
        changed()
        return
      case 'trash':
        return ask('¿Eliminar «' + doc.name + '» del dispositivo?', async () => {
          await db('delete', doc.id)
          const next = files.find((o) => o.id !== doc.id)
          if (next) await openDoc(next)
          else reset(1080, 1350, 'Sin título')
          ready()
          await gallery()
        })
      case 'update':
        if (window.Android) Android.update()
        else notify('Disponible en la APK de Android')
        return
      case 'layers':
        return showLayers()
      case 'layer':
        if (a === i) return options()
        doc.index = i
        tools()
        schedule()
        if (panel === 'layers') close()
        return
      case 'options':
        return options()
      case 'background':
        return show(
          'bg',
          'Fondo',
          input('bgColor', doc.background || '#ffffff', 'Fondo', 'color') +
            btn('applyBg', Check, 'Aplicar', 'primary') +
            btn('toggleBg', Grid2X2, doc.background ? 'Usar transparencia' : 'Usar blanco'),
        )
      case 'delete':
        if (doc.layers.length === 1) throw Error('El lienzo necesita al menos una capa')
        return ask('¿Eliminar la capa «' + l.name + '»?', () => {
          remember()
          doc.layers.splice(a, 1)
          doc.index = Math.max(0, a - 1)
          changed()
        })
      case 'image':
      case 'import':
        $('file').accept = k === 'image' ? 'image/*' : '*/*'
        $('file').click()
        return
      case 'formats':
        return show('formats', 'Formatos', formatsMenu(btn))
      case 'export':
        return show(
          'export',
          'Exportar',
          (doc.frames.length > 1 || animated(doc.layers, doc.scene)
            ? btn('save:gif', Film, 'GIF · animación', 'primary')
            : '') +
            btn('save:layerGif', Layers, 'GIF · por capas') +
            btn('save:png', FileImage, 'PNG · imagen sin pérdida') +
            btn('save:jpeg', FileImage, 'JPEG · imagen ligera') +
            btn('save:andcreate', Save, 'Proyecto .andcreate · con capas') +
            btn('formats', Film, 'Más formatos') +
            btn('cloud', CloudUpload, 'Guardar en la nube'),
        )
      case 'save':
        return await exportFile(v)
      case 'cloud':
        return await cloudPanel()
      case 'login':
      case 'signup': {
        const session = await cloud.enter($('mail').value.trim(), $('password').value, k === 'signup')
        if (session) await cloudPanel()
        else notify('Comprueba tu correo para confirmar la cuenta')
        return
      }
      case 'google':
        return await cloud.google()
      case 'logout':
        await cloud.logout()
        return await cloudPanel()
      case 'backup':
        notify('Subiendo…')
        await cloud.upload(projectData())
        notify('Copia guardada')
        return await cloudPanel()
      case 'restore':
        await saveNow()
        await openDoc(await cloud.download(user.id + '/' + backups[i].name), true)
        ready()
        return
      case 'remove':
        return ask('¿Eliminar esta copia de la nube?', async () => {
          await cloud.remove(user.id + '/' + backups[i].name)
          await cloudPanel()
        })
      case 'help':
        return show(
          'help',
          'Andcreate · 1.2.0',
          '<p>Dibuja con un dedo o lápiz. Usa dos dedos para ampliar, girar y mover. Toca con dos para deshacer o con tres para rehacer.</p><p>Toca el pincel activo para cambiar la punta. La claqueta abre la animación. Pulsa + en la tira para añadir un fotograma.</p><p>Toca con cuatro dedos para ocultar o mostrar los controles. La A abre la galería. El guardado local es automático.</p>' +
            btn('update', RefreshCw, 'Buscar actualizaciones'),
        )
      case 'text':
        return show(
          'text',
          'Añadir texto',
          input('words', '', 'Texto') +
            bar('fontSize', 'Tamaño', Math.round(w / 12), Math.max(120, Math.round(w / 3)), ' px') +
            '<select id="font"><option value="sans-serif">Sans</option><option value="serif">Serif</option><option value="monospace">Mono</option></select>' +
            btn('addText', Type, 'Añadir y mover', 'primary'),
        )
      case 'selection':
        return show(
          'selection',
          'Selección de capa',
          '<p>Arrastra sobre el lienzo para copiar o cortar una zona en una capa nueva. Después puedes moverla o transformarla.</p>' +
            btn('select:box', SquareDashed, 'Rectángulo') +
            btn('select:oval', Shapes, 'Elipse') +
            btn('select:lasso', PenTool, 'Lazo a mano alzada'),
        )
      case 'select':
        pen.selection = v
        pen.tool = 'select'
        close()
        tools()
        notify('Dibuja el contorno de la selección')
        return
      case 'transform':
        return show(
          'transform',
          'Transformar capa',
          btn('move', Move, 'Mover') +
            row(btn('flipX', FlipHorizontal2, 'Horizontal'), btn('flipY', FlipVertical2, 'Vertical')) +
            bar('rotation', 'Girar', 0, 180, '°', -180) +
            bar('factor', 'Escala', 100, 300, '%', 5) +
            btn('applyTransform', RotateCw, 'Aplicar', 'primary'),
        )
      case 'filters':
        return show(
          'filters',
          'Ajustes de capa',
          bar('light', 'Brillo', 100, 200, '%', 0) +
            bar('contrast', 'Contraste', 100, 200, '%', 0) +
            bar('sat', 'Saturación', 100, 200, '%', 0) +
            bar('hue', 'Tono', 0, 360, '°', 0) +
            bar('blur', 'Desenfoque', 0, 40, ' px', 0) +
            btn('applyFilter', Check, 'Aplicar ajustes', 'primary') +
            btn('invert', Blend, 'Invertir colores'),
        )
      case 'guide':
        return show(
          'guide',
          'Guías',
          btn('perspective', Triangle, 'Perspectiva', pen.perspective ? 'on' : '') +
            btn('grid', Grid2X2, 'Cuadrícula', pen.grid ? 'on' : '') +
            '<p>Simetría de pincel y formas</p>' +
            btn('radial', Sun, 'Radial × 6', pen.radial ? 'on' : '') +
            ['Sin simetría', 'Vertical', 'Horizontal', 'Cuadrantes']
              .map((n, j) =>
                btn('mirror:' + j, FlipHorizontal2, n, !pen.radial && j === pen.mirror ? 'on' : ''),
              )
              .join(''),
        )
      case 'perspective':
        pen.perspective = !pen.perspective
        grid()
        close()
        return
      case 'grid':
        pen.grid = !pen.grid
        grid()
        close()
        return
      case 'radial':
      case 'mirror':
        pen.radial = k === 'radial' ? 6 : 0
        pen.mirror = k === 'radial' ? 0 : i
        grid()
        close()
        return
    }
    if (
      ((k === 'down' || k === 'merge' || k === 'mask') && a === 0) ||
      (k === 'up' && a === doc.layers.length - 1)
    )
      throw Error('No hay otra capa en esa dirección')
    if (k === 'addText' && !$('words').value.trim()) throw Error('Introduce el texto')
    remember()
    if (
      ['applyTransform', 'flipX', 'flipY', 'applyFilter', 'clear', 'invert'].includes(k) ||
      (k === 'part' && v !== 'copy')
    )
      flatten(l)
    if (['mask', 'merge'].includes(k)) flatten(doc.layers[a - 1])
    switch (k) {
      case 'part': {
        if (v !== 'erase') {
          const target = add('Selección')
          target.save()
          target.clip(area)
          target.drawImage(l.c, 0, 0)
          target.restore()
        }
        if (v !== 'copy') {
          const c = l.c.getContext('2d')
          c.save()
          c.clip(area)
          c.clearRect(0, 0, w, h)
          c.restore()
          l.png = null
        }
        close()
        pen.tool = v === 'erase' ? 'brush' : 'move'
        changed()
        return
      }
      case 'eye':
        doc.layers[i].visible = !doc.layers[i].visible
        break
      case 'toggleBg':
        doc.background = doc.background ? null : '#ffffff'
        break
      case 'applyBg':
        doc.background = $('bgColor').value
        break
      case 'add':
        add()
        break
      case 'duplicate':
        add(l.name + ' · copia')
        Object.assign(active(), { ...l, c: copy(l.c) })
        break
      case 'clear':
        l.c.getContext('2d').clearRect(0, 0, w, h)
        l.png = null
        break
      case 'lock':
        l.lock = !l.lock
        break
      case 'up':
      case 'down':
        doc.index += k === 'up' ? 1 : -1
        doc.layers.splice(a, 1)
        doc.layers.splice(doc.index, 0, l)
        break
      case 'applyLayer':
        l.name = $('renameLayer').value || l.name
        l.mode = $('mode').value
        l.alpha = $('alpha').value / 100
        break
      case 'mask': {
        const below = doc.layers[a - 1],
          c = below.c.getContext('2d')
        c.save()
        c.globalCompositeOperation = 'destination-in'
        c.globalAlpha = l.alpha
        c.drawImage(l.c, 0, 0)
        c.restore()
        below.png = null
        doc.layers.splice(a, 1)
        doc.index--
        break
      }
      case 'merge': {
        const below = doc.layers[a - 1],
          c = canvas().getContext('2d')
        for (const f of [below, l])
          if (f.visible) {
            c.globalAlpha = f.alpha
            c.globalCompositeOperation = f.mode
            c.drawImage(f.c, 0, 0)
          }
        Object.assign(below, { c: c.canvas, png: null, visible: true, alpha: 1, mode: 'source-over' })
        doc.layers.splice(a, 1)
        doc.index--
        break
      }
      case 'addText': {
        const text = $('words').value,
          c = add(text)
        c.font = $('fontSize').value + 'px ' + $('font').value
        c.fillStyle = pen.color
        c.textAlign = 'center'
        c.textBaseline = 'middle'
        c.fillText(text, w / 2, h / 2, w * 0.94)
        active().nodes = [
          {
            kind: 'text',
            text,
            color: pen.color,
            font: $('font').value,
            opacity: 100,
            size: +$('fontSize').value,
            pts: [[w / 2, h / 2, 1, 0]],
          },
        ]
        pen.tool = 'move'
        break
      }
      case 'applyFilter':
      case 'invert':
      case 'flipX':
      case 'flipY':
      case 'applyTransform': {
        const c = canvas().getContext('2d')
        if (k === 'applyFilter')
          c.filter =
            'brightness(' +
            $('light').value +
            '%) contrast(' +
            $('contrast').value +
            '%) saturate(' +
            $('sat').value +
            '%) hue-rotate(' +
            $('hue').value +
            'deg) blur(' +
            $('blur').value +
            'px)'
        if (k === 'invert') c.filter = 'invert(100%)'
        c.translate(w / 2, h / 2)
        if (k === 'applyTransform') {
          c.rotate(($('rotation').value * Math.PI) / 180)
          const s = $('factor').value / 100
          c.scale(s, s)
        } else c.scale(k === 'flipX' ? -1 : 1, k === 'flipY' ? -1 : 1)
        c.drawImage(l.c, -w / 2, -h / 2)
        l.c = c.canvas
        l.png = null
        break
      }
      default:
        throw Error('Acción desconocida')
    }
    if (panel !== 'layers') close()
    changed()
  } catch (e) {
    notify(
      {
        'Invalid login credentials': 'Correo o contraseña incorrectos',
        'Email not confirmed': 'Confirma el correo antes de entrar',
        'Failed to fetch': 'Comprueba tu conexión a Internet',
        'email rate limit exceeded': 'Supabase ha limitado los envíos de correo. Inténtalo más tarde.',
      }[e.message] ||
        e.message ||
        'No se pudo completar la operación',
    )
  }
}
document.onclick = (e) => {
  if (e.target === $('overlay')) close()
  const button = e.target.closest('[data-action]')
  if (button) act(button.dataset.action)
}
document.oninput = (e) => {
  const el = e.target
  if (el.type === 'range' && el.id !== 'hueStrip') {
    el.style.setProperty('--p', (100 * (el.value - el.min)) / (el.max - el.min) + '%')
    el.nextElementSibling.textContent = el.value + el.nextElementSibling.dataset.unit
    if (directorInput(el)) return
    if (Object.hasOwn(pen, el.id) && el.id !== 'amount') {
      pen[el.id] = Number(el.value)
      if (['smooth', 'spacing', 'tipAngle', 'density'].includes(el.id))
        localStorage.setItem('brush.' + el.id, el.value)
    }
    if (el.id === 'amount') previewEffect()
    timelineSlider(el)
  }
  if (el.id === 'wheel') colorControls(el.value)
  if (el.id === 'hex' && /^#[0-9a-f]{6}$/i.test(el.value)) colorControls(el.value)
}
$('objfile').onchange = (e) => {
  importModel(e.target.files[0]).catch((err) => notify(err.message))
  e.target.value = ''
}
$('sound').onchange = (e) => {
  soundFile(e.target.files[0]).catch((err) => notify(err.message))
  e.target.value = ''
}
$('file').onchange = (e) => {
  readFile(e.target.files[0]).catch((err) => notify(err.message))
  e.target.value = ''
}
document.onkeydown = (e) => {
  if (e.key === 'Escape') {
    window.goBack()
    return
  }
  if (!panel && e.code === 'KeyF' && !e.ctrlKey && !e.altKey && !e.metaKey && !e.repeat) {
    e.preventDefault()
    act('focus')
  }
  if (!panel && e.code === 'Space' && isExpanded() && !e.repeat) {
    e.preventDefault()
    act('play')
  }
  if (!panel && e.ctrlKey && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    act(e.shiftKey ? 'redo' : 'undo')
  }
}
window.goBack = () => {
  if (isPlaying()) {
    stop()
    return true
  }
  if (document.body.classList.contains('zen')) {
    focusMode()
    return true
  }
  if (panel) {
    close()
    return true
  }
  saveNow()
  return false
}
document.onvisibilitychange = () => {
  if (document.hidden) {
    stop()
    saveNow()
  }
}
window.addEventListener('pagehide', saveNow)
async function init() {
  await restoreTip()
  setupDirector({ ib, btn, row, bar, show, tools, close, changed, notify })
  setupTimeline({ ib, btn, show, close, row, bar, notify, ask, changed, tools })
  for (const key of ['smooth', 'spacing', 'tipAngle', 'density'])
    if (localStorage.getItem('brush.' + key)) pen[key] = Number(localStorage.getItem('brush.' + key))
  const colors = JSON.parse(localStorage.getItem('savedPalette') || '[]')
  if (colors.length === 21 && colors.every((c) => /^#[a-f0-9]{6}$/i.test(c)))
    palette.splice(0, palette.length, ...colors)
  let current
  try {
    const last = localStorage.getItem('last')
    if (last) current = await db('get', last)
    if (current) await openDoc(current)
  } catch (e) {
    notify('No se pudo abrir el último proyecto')
    current = null
  }
  if (!current) reset(1080, 1350, 'Lago al atardecer', true)
  ready()
  connect({ changed, act, pick, notify, selection })
  window.Android?.editorReady?.()
}
init()

function animateTips() {
  const tips = [...document.querySelectorAll('.miniTip canvas')]
  const colors = ['#ffab8c', '#91dcd9', '#c7baff', '#ffe195', '#f7deb7']
  const examples = presets.map((_, i) => {
    const preset = motionPreset(i)
    const pts = []
    const gap = [7, 17].includes(preset.brush) ? 16 : [11, 14, 15, 6].includes(preset.brush) ? 5 : 2
    for (let x = 18; x <= 196; x += gap)
      pts.push([x, 26 + 7 * Math.sin(0.048 * x), 2 + 5 * Math.sin(((x - 18) / 178) * Math.PI), -0.56])
    return {
      kind: 'brush',
      pts,
      color: colors[i % 5],
      size: 14,
      opacity: 100,
      tipAngle: 33,
      seed: i + 1,
      ...preset,
    }
  })
  let last = -100
  function frame(t) {
    if (!tips[0]?.isConnected) return
    if (!document.hidden && t - last >= 90) {
      last = t
      const rect = $('inside').getBoundingClientRect()
      for (const [i, el] of tips.entries()) {
        const box = el.getBoundingClientRect()
        if (box.top > rect.bottom || box.bottom < rect.top) continue
        const ctx = el.getContext('2d')
        ctx.clearRect(0, 0, 214, 52)
        drawNodes(ctx, [examples[i]], 214, 52, (t / 3000) % 1, doc.scene)
      }
    }
    requestAnimationFrame(frame)
  }
  frame(performance.now())
}

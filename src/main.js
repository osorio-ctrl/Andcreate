import { colorControls } from './colors.js'
import { GIFEncoder, quantize, applyPalette } from 'gifenc'
import {
  createElement,
  Brush,
  Eraser,
  Hand,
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
  remember,
  openDoc,
  render,
  schedule,
  saveNow,
  modes,
} from './document.js'
import { connect, fit, pen, grid, zoom, brushes, sample } from './paint.js'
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
  key +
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
  callback,
  animation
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
  if (animation) {
    clearInterval(animation)
    animation = null
    render()
  }
}
function show(id, title, html) {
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
    ['smudge', Hand, 'Difuminar'],
    ['erase', Eraser, 'Borrador'],
    ['fill', PaintBucket, 'Relleno'],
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
    ib('more', Ellipsis, 'Más herramientas')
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
    ib('cloud', Cloud, 'Nube') +
    btn('export', Download, 'Exportar', 'primary')
  for (const op of ['undo', 'redo'])
    document.querySelector('[data-action=' + op + ']').disabled = !doc[op].length
  if (panel === 'layers') showLayers()
}
function controls() {
  $('controls').innerHTML =
    bar('size', icon(PenTool, 16), pen.size, 250, ' px') + bar('opacity', icon(Blend, 17), pen.opacity)
  $('zoom').innerHTML = ib('out', Minus, 'Alejar') + '<span></span>' + ib('in', Plus, 'Acercar')
  $('fit').innerHTML = ib('fit', Maximize, 'Ajustar al lienzo') + ib('new', Plus, 'Nuevo lienzo')
}
function changed() {
  render()
  snapshot()
  schedule()
  tools()
}
function ready() {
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
function brushMenu() {
  show(
    'brush',
    'Pinceles',
    brushes
      .map(
        (name, i) =>
          '<button data-action="type:' +
          i +
          '" class="' +
          (i === pen.brush ? 'on' : '') +
          '"><span class="grow">' +
          name +
          '</span><canvas width="200" height="44" style="width:50%;height:37px"></canvas></button>',
      )
      .join('') +
      bar('smooth', 'Estabilización', pen.smooth, 95, '%', 0) +
      btn('pressure', PenTool, 'Presión del lápiz', pen.pressure ? 'on' : '') +
      btn('onlyPen', MousePointer2, 'Dibujar solo con lápiz', pen.onlyPen ? 'on' : ''),
  )
  $('inside').querySelectorAll('canvas').forEach(sample)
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
      btn('update', RefreshCw, 'Buscar actualizaciones · 1.0.1'),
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
      '<p>Elige el tamaño y empieza a dibujar sobre un fondo blanco o transparente.</p>' +
      btn('white', FilePlus, 'Crear lienzo', 'primary') +
      btn('transparent', Grid2X2, 'Crear transparente') +
      btn('demo', GalleryHorizontal, 'Abrir ejemplo editable'),
  )
}
function more() {
  show(
    'more',
    'Herramientas',
    row(btn('picker', Pipette, 'Muestra'), btn('move', Move, 'Mover'), btn('shape', Shapes, 'Formas')) +
      btn('brushMenu', Paintbrush, 'Pinceles y precisión') +
      btn('text', Type, 'Añadir texto') +
      btn('image', ImagePlus, 'Importar imagen como capa') +
      btn('selection', SquareDashed, 'Seleccionar y recortar') +
      btn('transform', Focus, 'Transformar capa') +
      btn('filters', Sparkles, 'Ajustes de color y desenfoque') +
      btn('guide', Grid2X2, 'Cuadrícula y simetría') +
      btn('animate', Film, 'Animación por capas') +
      btn('options', Layers, 'Editar capa activa') +
      btn('gallery', FolderOpen, 'Galería y proyectos') +
      btn('help', HelpCircle, 'Gestos y ayuda'),
  )
}
async function encodeAnimation() {
  const gif = GIFEncoder()
  const ratio = Math.min(1, 1080 / Math.max(art.width, art.height))
  const w = Math.round(art.width * ratio),
    h = Math.round(art.height * ratio)
  const ctx = canvas(w, h).getContext('2d', { willReadFrequently: true }),
    delay = 1000 / Number($('fps').value)
  const frames = doc.layers.filter((layer) => layer.visible)
  notify('Preparando GIF…')
  for (const f of frames) {
    ctx.globalAlpha = 1
    ctx.fillStyle = doc.background || '#21222c'
    ctx.fillRect(0, 0, w, h)
    ctx.globalAlpha = f.alpha
    ctx.drawImage(f.c, 0, 0, w, h)
    const pixels = ctx.getImageData(0, 0, w, h).data
    const palette = quantize(pixels, 256)
    gif.writeFrame(applyPalette(pixels, palette), w, h, { palette, delay })
    await new Promise((resolve) => setTimeout(resolve, 4))
  }
  gif.finish()
  return new Blob([gif.bytes()], { type: 'image/gif' })
}
async function exportFile(format) {
  const project = format === 'andcreate'
  const mime = format === 'gif' ? 'image/gif' : project ? 'application/json' : 'image/' + format
  const name = doc.name.replace(/[^a-zA-Z0-9áéíóúñ _-]/gi, '_') + '.' + format
  const blob =
    format === 'gif'
      ? await encodeAnimation()
      : project
        ? new Blob([JSON.stringify(snapshot())], { type: mime })
        : await new Promise((ok) => art.toBlob(ok, mime, 0.97))
  if (!blob) throw Error('No se pudo exportar')
  if (window.Android) {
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
  if (doc.busy) return
  try {
    const [k, v] = action.split(':'),
      i = Number(v),
      l = active(),
      a = doc.index,
      w = art.width,
      h = art.height
    if (['brush', 'smudge', 'erase', 'fill', 'picker', 'move', 'shape'].includes(k)) {
      if (k === 'brush' && pen.tool === k) return brushMenu()
      if (k === 'shape')
        return show(
          'shape',
          'Forma',
          btn('form:line', PenTool, 'Línea') +
            btn('form:rect', SquareDashed, 'Rectángulo') +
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
      case 'type':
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
      case 'pressure':
      case 'onlyPen':
        pen[k] = !pen[k]
        return brushMenu()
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
      case 'export':
        return show(
          'export',
          'Exportar',
          btn('save:png', FileImage, 'PNG · imagen sin pérdida') +
            btn('save:jpeg', FileImage, 'JPEG · imagen ligera') +
            btn('save:andcreate', Save, 'Proyecto .andcreate · con capas') +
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
        await cloud.upload(snapshot())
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
          'Andcreate · 1.0.1',
          '<p>Un dedo o lápiz para dibujar. Usa dos dedos para ampliar, girar y desplazar. Un toque con dos dedos deshace y con tres rehace. El icono de encuadre restaura la vista.</p><p>Toca el pincel activo para cambiar la punta. Los deslizadores controlan tamaño y opacidad. Toca dos veces el cubo para ajustar la tolerancia.</p><p>Abre la galería con el título. El guardado local es automático. La nube usa copias manuales.</p>' +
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
          btn('grid', Grid2X2, 'Cuadrícula', pen.grid ? 'on' : '') +
            '<p>Simetría de pincel y formas</p>' +
            ['Sin simetría', 'Vertical', 'Horizontal', 'Cuadrantes']
              .map((n, j) => btn('mirror:' + j, FlipHorizontal2, n, j === pen.mirror ? 'on' : ''))
              .join(''),
        )
      case 'grid':
        pen.grid = !pen.grid
        grid()
        close()
        return
      case 'mirror':
        pen.mirror = i
        grid()
        close()
        return
      case 'animate': {
        const frames = doc.layers.filter((q) => q.visible)
        if (!frames.length) throw Error('Activa una capa')
        show(
          'animate',
          'Animación · una capa por cuadro',
          '<canvas id="player" style="width:100%;height:42vh;object-fit:contain"></canvas>' +
            bar('fps', 'Velocidad', 6, 24, ' fps') +
            btn('save:gif', Download, 'Exportar GIF · hasta 1080 px', 'primary'),
        )
        const player = $('player')
        player.width = w
        player.height = h
        const c = player.getContext('2d')
        let j = 0,
          last = 0
        animation = setInterval(() => {
          if (Date.now() - last < 1000 / +$('fps').value) return
          last = Date.now()
          c.globalAlpha = 1
          c.fillStyle = doc.background || '#21222c'
          c.fillRect(0, 0, w, h)
          const f = frames[j++ % frames.length]
          c.globalAlpha = f.alpha
          c.drawImage(f.c, 0, 0)
        }, 16)
        return
      }
    }
    if (
      ((k === 'down' || k === 'merge' || k === 'mask') && a === 0) ||
      (k === 'up' && a === doc.layers.length - 1)
    )
      throw Error('No hay otra capa en esa dirección')
    if (k === 'addText' && !$('words').value.trim()) throw Error('Introduce el texto')
    remember()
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
    if (Object.hasOwn(pen, el.id)) pen[el.id] = Number(el.value)
  }
  if (el.id === 'wheel') colorControls(el.value)
  if (el.id === 'hex' && /^#[0-9a-f]{6}$/i.test(el.value)) colorControls(el.value)
}
$('file').onchange = (e) => {
  readFile(e.target.files[0]).catch((err) => notify(err.message))
  e.target.value = ''
}
document.onkeydown = (e) => {
  if (e.key === 'Escape') close()
  if (!panel && e.ctrlKey && e.key.toLowerCase() === 'z') {
    e.preventDefault()
    act(e.shiftKey ? 'redo' : 'undo')
  }
}
window.goBack = () => {
  if (panel) {
    close()
    return true
  }
  saveNow()
  return false
}
document.onvisibilitychange = () => {
  if (document.hidden) saveNow()
}
window.addEventListener('pagehide', saveNow)
async function init() {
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
}
init()

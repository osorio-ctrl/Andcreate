import { linkTip, animated, node, localPoint, drawScene, flatten, rebuild } from './scene.js'
import { art, guides, doc, active, render, canvas, copy, remember, $ } from './document.js'
export const brushes = [
  'Tinta',
  'Grafito',
  'Aerógrafo',
  'Rotulador',
  'Caligrafía',
  'Salpicado',
  'Óleo',
  'Puntos',
  'Cerdas',
  'Trama',
  'Cruzado',
  'Partículas',
  'Cuadrícula',
  'Píxel',
  'Acuarela',
  'Carboncillo',
  'Neón',
  'Estrellas',
]
export const pen = {
  tool: 'brush',
  brush: 0,
  presetId: -1,
  fx: 0,
  speed: 2,
  amount: 46,
  spacing: 100,
  density: 65,
  tipAngle: 35,
  radial: 0,
  wrap: false,
  gradient: '#ffcf8b',
  radialFill: false,
  color: '#ff735f',
  size: 24,
  opacity: 100,
  smooth: 25,
  pressure: true,
  grid: false,
  mirror: 0,
  onlyPen: false,
  shape: 'line',
  tolerance: 16,
}
let scale = 1,
  angle = 0,
  x = 0,
  y = 0,
  stroke,
  gesture,
  points = new Map()
const maxZoom = 64
const stage = $('stage')
const length = (x, y) => Math.hypot(x, y)
function place() {
  $('paper').style.cssText =
    'width:' +
    art.width +
    'px;height:' +
    art.height +
    'px;transform:translate(-50%,-50%) translate(' +
    x +
    'px,' +
    y +
    'px) rotate(' +
    angle +
    'rad) scale(' +
    scale +
    ')'
  invalidateDetail()
  $('zoom').querySelector('span').textContent = Math.round(scale * 100) + ' %'
}
export function fit() {
  const pad = document.body.classList.contains('zen') ? 4 : stage.clientWidth < 620 ? 18 : 44
  scale = Math.min((stage.clientWidth - pad) / art.width, (stage.clientHeight - pad) / art.height)
  scale = Math.max(0.005, scale)
  angle = x = y = 0
  place()
}
export function zoom(f) {
  scale = Math.min(maxZoom, Math.max(0.01, scale * f))
  place()
}
function coords(e) {
  const box = stage.getBoundingClientRect(),
    X = e.clientX - box.left - box.width / 2 - x,
    Y = e.clientY - box.top - box.height / 2 - y
  return {
    x: art.width / 2 + (X * Math.cos(angle) + Y * Math.sin(angle)) / scale,
    y: art.height / 2 + (Y * Math.cos(angle) - X * Math.sin(angle)) / scale,
    p: e.pointerType === 'pen' && pen.pressure ? Math.max(0.07, e.pressure) : 1,
    tilt: e.tiltX || e.tiltY ? Math.atan2(e.tiltY, e.tiltX) : -0.65,
  }
}
export function grid() {
  const c = guides.getContext('2d'),
    w = art.width,
    h = art.height
  c.clearRect(0, 0, w, h)
  function line(x, y, X, Y) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(X, Y)
    c.stroke()
  }
  c.lineWidth = Math.max(1, w / 900)
  c.strokeStyle = '#6ba6e687'
  if (pen.perspective) {
    c.strokeStyle = '#3fc7e59e'
    for (const v of [w * 0.13, w * 0.87])
      for (let i = 0; i < 10; i++) {
        line(v, h * 0.44, (w * i) / 9, 0)
        line(v, h * 0.44, (w * i) / 9, h)
      }
    line(0, h * 0.44, w, h * 0.44)
  }
  if (pen.grid) {
    let d = Math.max(w, h) / 12
    for (let i = 0; i < w; i += d) line(i, 0, i, h)
    for (let i = 0; i < h; i += d) line(0, i, w, i)
  }
  c.strokeStyle = '#21dbdedd'
  if (pen.radial > 1) {
    for (let i = 0; i < pen.radial; i++) {
      const a = (2 * Math.PI * i) / pen.radial
      line(w / 2, h / 2, w / 2 + Math.cos(a) * (w + h), h / 2 + Math.sin(a) * (w + h))
    }
  }
  if (pen.mirror & 1) line(w / 2, 0, w / 2, h)
  if (pen.mirror & 2) line(0, h / 2, w, h / 2)
}
function fill(c, X, Y) {
  const w = art.width,
    h = art.height,
    im = c.getImageData(0, 0, w, h),
    data = im.data
  const start = Math.floor(X) + Math.floor(Y) * w,
    source = data.slice(start * 4, start * 4 + 4)
  const rgba = [
    ...pen.color
      .slice(1)
      .match(/../g)
      .map((v) => parseInt(v, 16)),
    Math.round(pen.opacity * 2.55),
  ]
  if (active().lock && !source[3]) return
  const marked = new Uint8Array(w * h),
    queue = new Uint32Array(w * h)
  let end = 0
  function push(i) {
    if (!marked[i]) {
      marked[i] = 1
      queue[end++] = i
    }
  }
  push(start)
  while (end) {
    const i = queue[--end],
      k = i * 4
    if (
      Math.abs(data[k] - source[0]) +
        Math.abs(data[k + 1] - source[1]) +
        Math.abs(data[k + 2] - source[2]) +
        Math.abs(data[k + 3] - source[3]) >
      pen.tolerance * 4
    )
      continue
    const alpha = data[k + 3]
    data.set(rgba, k)
    if (active().lock) data[k + 3] = alpha
    if (i % w) push(i - 1)
    if (i % w < w - 1) push(i + 1)
    if (i >= w) push(i - w)
    if (i < w * (h - 1)) push(i + w)
  }
  c.putImageData(im, 0, 0)
}
// Turn the non-empty area of a layer into a reusable alpha mask.
let tip, tint, tintColor
function installTip(mask) {
  tip = mask
  tintColor = null
  if (brushes.length === 18) brushes.push('Mi sello')
}
export async function restoreTip() {
  const data = localStorage.getItem('tip')
  if (!data) return
  const img = new Image()
  img.src = data
  try {
    await img.decode()
    installTip(img)
  } catch {
    localStorage.removeItem('tip')
  }
}
export function makeTip() {
  const source = active().c,
    { width: w, height: h } = source
  const rgba = source.getContext('2d').getImageData(0, 0, w, h).data
  let left = w,
    top = h,
    right = -1,
    bottom = -1
  for (let y = 0, i = 3; y < h; y++)
    for (let x = 0; x < w; x++, i += 4) {
      if (!rgba[i]) continue
      left = Math.min(left, x)
      right = Math.max(right, x)
      top = Math.min(top, y)
      bottom = Math.max(bottom, y)
    }
  if (right < 0) throw Error('Dibuja el sello en una capa vacía')
  const sw = right - left + 1,
    sh = bottom - top + 1,
    k = 256 / Math.max(sw, sh)
  const mask = canvas(256, 256),
    ctx = mask.getContext('2d')
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(source, left, top, sw, sh, (256 - sw * k) / 2, (256 - sh * k) / 2, sw * k, sh * k)
  localStorage.setItem('tip', mask.toDataURL())
  installTip(mask)
  pen.presetId = -1
  pen.fx = 0
  pen.brush = 18
  pen.tool = 'brush'
}
const currentPen = pen
function stamp(c, pt, b, r, pen = currentPen, random = Math.random) {
  c.save()
  c.translate(pt.x, pt.y)
  c.fillStyle = pen.color
  function dot(x, y, d) {
    c.beginPath()
    c.arc(x, y, d, 0, Math.PI * 2)
    c.fill()
  }
  const angle = (pen.tipAngle * Math.PI) / 180,
    density = pen.density / 100
  if (b === 18) {
    if (tintColor !== pen.color) {
      tint = canvas(256, 256)
      const ctx = tint.getContext('2d')
      ctx.drawImage(tip, 0, 0)
      ctx.globalCompositeOperation = 'source-in'
      ctx.fillStyle = tintColor = pen.color
      ctx.fillRect(0, 0, 256, 256)
    }
    c.drawImage(tint, -r, -r, 2 * r, 2 * r)
  } else if (b === 8) {
    c.rotate(angle)
    c.globalAlpha *= 0.65
    const n = Math.max(3, Math.round(22 * density))
    for (let j = 0; j < n; j++) {
      const u = ((j + 0.5) * 2) / n - 1
      dot(r * u, Math.sin(j * 13) * r * 0.24, Math.max(0.4, (r * (0.3 + Math.abs(Math.sin(j)))) / n))
    }
  } else if (b === 9 || b === 10 || b === 12) {
    // Keep hatch and mesh lines fixed in paper space while the nib moves.
    c.beginPath()
    c.arc(0, 0, r, 0, Math.PI * 2)
    c.clip()
    c.translate(-pt.x, -pt.y)
    const spacing = Math.max(3, r * (1.1 - density * 0.88))
    c.strokeStyle = pen.color
    c.lineWidth = Math.max(0.7, spacing * 0.17)
    for (let pass = 0; pass < (b === 9 ? 1 : 2); pass++) {
      const a = (b === 12 ? 0 : angle) + (pass * Math.PI) / 2
      c.save()
      c.rotate(a)
      const X = pt.x * Math.cos(a) + pt.y * Math.sin(a),
        Y = pt.y * Math.cos(a) - pt.x * Math.sin(a)
      c.beginPath()
      for (let y = Math.floor((Y - r) / spacing) * spacing; y <= Y + r; y += spacing) {
        c.moveTo(X - r, y)
        c.lineTo(X + r, y)
      }
      c.stroke()
      c.restore()
    }
  } else if (b === 11 || b === 15) {
    const n = Math.max(2, Math.round((b === 11 ? 25 : 55) * density))
    c.globalAlpha *= b === 11 ? 0.7 : 0.27
    for (let i = 0; i < n; i++) {
      const a = random() * Math.PI * 2,
        d = (b === 11 ? 1.65 : 1) * r * Math.sqrt(random())
      dot(Math.cos(a) * d, Math.sin(a) * d, Math.max(0.5, r * random() * (b === 11 ? 0.2 : 0.12)))
    }
  } else if (b === 13) {
    const width = Math.max(1, Math.round(2 * r))
    c.fillRect(Math.round(pt.x - r) - pt.x, Math.round(pt.y - r) - pt.y, width, width)
  } else if (b === 14) {
    c.globalAlpha *= 0.045 + density * 0.06
    for (let i = 0; i < 4; i++)
      dot(r * (random() - 0.5) * 0.45, r * (random() - 0.5) * 0.45, r * (0.7 + random() * 0.28))
  } else if (b === 16) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, '#ffffff')
    g.addColorStop(0.14, '#ffffff')
    g.addColorStop(0.3, pen.color + 'd0')
    g.addColorStop(1, pen.color + '00')
    c.fillStyle = g
    dot(0, 0, r)
  } else if (b === 17) {
    c.rotate(angle)
    c.beginPath()
    for (let j = 0; j < 10; j++) {
      const a = (Math.PI * j) / 5,
        d = j % 2 ? r * 0.43 : r
      c.lineTo(d * Math.cos(a), d * Math.sin(a))
    }
    c.closePath()
    c.fill()
  } else if (b === 1 || b === 5 || b === 6) {
    c.globalAlpha *= b === 1 ? 0.22 : b === 5 ? 0.8 : 0.36
    for (let i = 0; i < Math.max(1, Math.round((b === 5 ? 10 : 36) * density)); i++) {
      const a = random() * 6.283,
        d = random() * r
      dot(Math.cos(a) * d, Math.sin(a) * d, b === 6 ? r * 0.36 : Math.max(0.4, random() * r * 0.12))
    }
  } else if (b === 2) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, pen.color + '3a')
    g.addColorStop(1, pen.color + '00')
    c.fillStyle = g
    dot(0, 0, r)
  } else {
    if (b === 3) {
      c.globalAlpha *= 0.21
      c.scale(1, 0.7)
    }
    if (b === 4) {
      c.rotate(pt.tilt)
      c.scale(1, 0.25)
    }
    dot(0, 0, r)
  }
  c.restore()
}
linkTip(stamp)
export function sample(canvas, b) {
  const c = canvas.getContext('2d'),
    color = pen.color
  pen.color = '#f5e0d9'
  for (let i = 10; i < 190; i += [7, 17, 18].includes(b) ? 18 : b === 11 || b === 14 ? 4 : 1)
    stamp(
      c,
      { x: i, y: 22 + 10 * Math.sin(i * 0.037), tilt: -0.6 },
      b,
      1 + 7 * Math.sin((i / 200) * Math.PI),
    )
  pen.color = color
}
function move(pt) {
  invalidateDetail()
  const { base, c, ink, tool, start, last } = stroke
  const w = art.width,
    h = art.height
  if (tool === 'select') {
    const g = guides.getContext('2d'),
      dx = pt.x - start.x,
      dy = pt.y - start.y
    grid()
    const path = (pen.selection === 'lasso' && stroke.path) || new Path2D()
    if (pen.selection === 'box') path.rect(start.x, start.y, dx, dy)
    if (pen.selection === 'oval')
      path.ellipse(
        start.x + dx / 2,
        start.y + dy / 2,
        Math.abs(dx / 2),
        Math.abs(dy / 2),
        0,
        0,
        Math.PI * 2,
      )
    if (pen.selection === 'lasso') path.lineTo(pt.x, pt.y)
    g.save()
    g.lineWidth = 1.5 / scale
    g.fillStyle = '#ff937b40'
    g.fill(path)
    g.strokeStyle = '#18191b'
    g.stroke(path)
    g.setLineDash([6 / scale, 5 / scale])
    g.strokeStyle = '#fff'
    g.stroke(path)
    g.restore()
    stroke.path = path
    return
  }
  if (tool === 'liquify') {
    const r = Math.max(5, pen.size),
      left = Math.max(0, Math.floor(pt.x - 2 * r)),
      top = Math.max(0, Math.floor(pt.y - 2 * r))
    const width = Math.min(w - left, Math.ceil(4 * r)),
      height = Math.min(h - top, Math.ceil(4 * r))
    if (width <= 0 || height <= 0) return
    const im = c.getImageData(left, top, width, height),
      src = im.data.slice()
    const dx = pt.x - last.x,
      dy = pt.y - last.y
    for (let i = 0; i < width * height; i++) {
      const x = i % width,
        y = (i / width) | 0,
        d = Math.hypot(left + x - pt.x, top + y - pt.y) / r
      if (d >= 1) continue
      const f = ((1 - d * d) ** 2 * pen.opacity) / 100
      const sx = Math.max(0, Math.min(width - 1, Math.round(x - dx * f))),
        sy = Math.max(0, Math.min(height - 1, Math.round(y - dy * f)))
      for (let a = 0; a < 4; a++) im.data[i * 4 + a] = src[(sy * width + sx) * 4 + a]
    }
    c.putImageData(im, left, top)
    stroke.last = pt
    render()
    return
  }
  if (tool === 'move') {
    c.clearRect(0, 0, w, h)
    c.drawImage(base, pt.x - start.x, pt.y - start.y)
    render()
    return
  }
  if (tool === 'shape' || tool === 'gradient')
    stroke.points = [
      [start.x, start.y, 1, 0],
      [pt.x, pt.y, 1, 0],
    ]
  const t = ink.getContext('2d')
  if (tool === 'gradient') {
    const dx = pt.x - start.x,
      dy = pt.y - start.y
    if (Math.hypot(dx, dy) < 1) return
    const gradient = pen.radialFill
      ? t.createRadialGradient(start.x, start.y, 0, start.x, start.y, Math.hypot(dx, dy))
      : t.createLinearGradient(start.x, start.y, pt.x, pt.y)
    gradient.addColorStop(0, pen.color)
    gradient.addColorStop(1, pen.gradient)
    t.fillStyle = gradient
    t.fillRect(0, 0, w, h)
  } else if (tool === 'shape') {
    t.clearRect(0, 0, w, h)
    t.lineWidth = pen.size
    t.strokeStyle = pen.color
    t.lineCap = 'round'
    t.lineJoin = 'round'
    t.beginPath()
    const dx = pt.x - start.x,
      dy = pt.y - start.y
    if (pen.shape === 'line') {
      t.moveTo(start.x, start.y)
      t.lineTo(pt.x, pt.y)
    }
    if (pen.shape === 'rect') t.rect(start.x, start.y, dx, dy)
    if (pen.shape === 'ellipse')
      t.ellipse(
        start.x + dx / 2,
        start.y + dy / 2,
        Math.abs(dx / 2),
        Math.abs(dy / 2),
        0,
        0,
        Math.PI * 2,
      )
    if (pen.shape === 'star' || pen.shape === 'polygon') {
      const n = pen.shape === 'star' ? 10 : 6
      for (let j = 0; j < n; j++) {
        const r = Math.hypot(dx, dy) * (n === 10 && j % 2 ? 0.43 : 1),
          a = Math.atan2(dy, dx) + (2 * Math.PI * j) / n
        t.lineTo(start.x + Math.cos(a) * r, start.y + Math.sin(a) * r)
      }
      t.closePath()
    }
    t.stroke()
  } else {
    const b = tool === 'erase' ? 0 : pen.brush
    const dist = length(pt.x - last.x, pt.y - last.y)
    const step = Math.max(
      0.45,
      pen.size *
        ([7, 17, 18].includes(b) ? 1.28 : [5, 11, 14].includes(b) ? 0.19 : 0.075) *
        Math.min(pt.p, last.p) *
        (pen.spacing / 100),
    )
    if ([7, 17, 18].includes(b) && dist < step && last !== pt) return
    const count = Math.min(2048, Math.max(1, Math.ceil(dist / step)))
    for (let i = 1; i <= count; i++) {
      const f = i / count,
        X = last.x + (pt.x - last.x) * f,
        Y = last.y + (pt.y - last.y) * f,
        r = (pen.size * (last.p + (pt.p - last.p) * f)) / 2
      if (tool === 'cloneInk') {
        t.save()
        t.beginPath()
        t.arc(X, Y, r, 0, 2 * Math.PI)
        t.clip()
        t.drawImage(base, start.x - pen.origin.x, start.y - pen.origin.y)
        t.restore()
      } else if (tool === 'smudge') {
        t.save()
        t.beginPath()
        t.arc(X, Y, r, 0, Math.PI * 2)
        t.clip()
        t.globalAlpha = 0.28
        t.drawImage(base, X - last.x, Y - last.y)
        t.restore()
      } else {
        const xs = [X],
          ys = [Y]
        if (pen.wrap && tool === 'brush') {
          if (X < 2 * r) xs.push(X + w)
          if (X > w - 2 * r) xs.push(X - w)
          if (Y < 2 * r) ys.push(Y + h)
          if (Y > h - 2 * r) ys.push(Y - h)
        }
        for (const x of xs)
          for (const y of ys) {
            stamp(t, { x, y, tilt: pt.tilt }, b, r)
            stroke.points.push([+x.toFixed(3), +y.toFixed(3), +r.toFixed(3), pt.tilt])
          }
      }
    }
  }
  stroke.last = pt
  c.clearRect(0, 0, w, h)
  c.drawImage(base, 0, 0)
  c.save()
  c.globalAlpha = pen.opacity / 100
  c.globalCompositeOperation =
    tool === 'erase' ? 'destination-out' : active().lock ? 'source-atop' : 'source-over'
  if (tool === 'gradient') c.drawImage(ink, 0, 0)
  else if (pen.radial > 1) {
    for (let j = 0; j < pen.radial; j++) {
      c.save()
      c.translate(w / 2, h / 2)
      c.rotate((j * 2 * Math.PI) / pen.radial)
      c.drawImage(ink, -w / 2, -h / 2)
      c.restore()
    }
  } else
    for (const i of [0, 1, 2, 3])
      if ((pen.mirror & i) === i) {
        c.setTransform(i & 1 ? -1 : 1, 0, 0, i & 2 ? -1 : 1, i & 1 ? w : 0, i & 2 ? h : 0)
        c.drawImage(ink, 0, 0)
      }
  c.restore()
  render()
}
function touch() {
  const [a, b] = [...points.values()]
  return {
    x: (a.clientX + b.clientX) / 2,
    y: (a.clientY + b.clientY) / 2,
    d: length(a.clientX - b.clientX, a.clientY - b.clientY) || 1,
    a: Math.atan2(a.clientY - b.clientY, a.clientX - b.clientX),
  }
}
function revert() {
  if (!stroke) return
  stroke.c.clearRect(0, 0, art.width, art.height)
  stroke.c.drawImage(stroke.base, 0, 0)
  stroke = doc.live = null
  render()
  grid()
}
export function drawing() {
  return !!stroke
}
let refresh = true,
  lastDraw = 0
const detail = $('detail')
function detailOff() {
  detail.hidden = true
  document.body.classList.remove('redrawn')
  refresh = true
}
export function invalidateDetail() {
  refresh = true
}
function refine(now) {
  requestAnimationFrame(refine)
  if (document.hidden || !doc.scene || doc.busy || document.body.classList.contains('playing')) return
  const live = animated(doc.layers, doc.scene)
  let layers = doc.layers
  if (stroke) {
    if (!stroke.points.length || active().lock || pen.brush === 18 || scale * devicePixelRatio <= 1.04)
      return
    const l = active(),
      pending = node(pen, stroke.tool, stroke.points)
    pending.seed = stroke.seed
    layers = doc.layers.map((o) =>
      o === l
        ? { ...l, under: l.nodes ? l.under : stroke.base, nodes: [...(l.nodes || []), pending] }
        : o,
    )
  }
  if (!refresh && (!live || now - lastDraw < 1000 / Math.min(doc.fps * 2, 30))) return
  if (!live && (scale * devicePixelRatio <= 1.04 || !layers.some((l) => l.visible && l.nodes?.length))) {
    if (!detail.hidden) detailOff()
    refresh = false
    return
  }
  const w = art.width,
    h = art.height,
    box = stage.getBoundingClientRect()
  // Redraw only the visible region, also for rotated or panned canvases.
  const corners = [box.left, box.right].flatMap((clientX) =>
    [box.top, box.bottom].map((clientY) => coords({ clientX, clientY })),
  )
  const xs = corners.map((p) => p.x),
    ys = corners.map((p) => p.y)
  const x = Math.max(0, Math.floor(Math.min(...xs) - 1)),
    y = Math.max(0, Math.floor(Math.min(...ys) - 1))
  const dw = Math.min(w, Math.ceil(Math.max(...xs) + 1)) - x,
    dh = Math.min(h, Math.ceil(Math.max(...ys) + 1)) - y
  if (dw <= 0 || dh <= 0) return detailOff()
  const k = Math.min(scale * devicePixelRatio, Math.sqrt(5200000 / (dw * dh)), 8192 / dw, 8192 / dh)
  const W = Math.ceil(dw * k),
    H = Math.ceil(dh * k)
  if (detail.width !== W || detail.height !== H) {
    detail.width = W
    detail.height = H
  }
  const c = detail.getContext('2d')
  c.resetTransform()
  c.clearRect(0, 0, W, H)
  c.scale(W / dw, H / dh)
  c.translate(-x, -y)
  drawScene(
    c,
    layers,
    w,
    h,
    doc.background,
    doc.scene,
    live ? (now / 1000 / doc.scene.duration) % 1 : 0,
    true,
  )
  detail.style.cssText = 'left:' + x + 'px;top:' + y + 'px;width:' + dw + 'px;height:' + dh + 'px'
  detail.hidden = false
  document.body.classList.add('redrawn')
  refresh = false
  lastDraw = now
}
export function connect({ changed, act, pick, notify, selection }) {
  requestAnimationFrame(refine)
  new ResizeObserver(fit).observe(stage)
  stage.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY > 0 ? 0.9 : 1.1)
  }
  stage.onpointerdown = (e) => {
    if (document.body.classList.contains('playing')) {
      act('play')
      return
    }
    if (doc.busy || !active() || e.button === 2) return
    if (stroke?.stylus && e.pointerType === 'touch') return
    stage.setPointerCapture(e.pointerId)
    points.set(e.pointerId, e)
    if (points.size > 1) {
      revert()
      gesture = { ...touch(), x0: x, y0: y, angle, scale, time: Date.now(), count: points.size }
      return
    }
    if (pen.onlyPen && e.pointerType === 'touch') return
    const l = active(),
      p = localPoint(coords(e), l.motion, art.width, art.height),
      c = l.c.getContext('2d')
    if (p.x < 0 || p.x >= art.width || p.y < 0 || p.y >= art.height) return
    const tool = e.buttons & 32 ? 'erase' : pen.tool
    if (tool === 'cloneInk' && !pen.origin) {
      pen.origin = p
      notify('Origen seleccionado')
      return
    }
    if (tool === 'picker') {
      const data = art.getContext('2d').getImageData(p.x, p.y, 1, 1).data
      pick(
        '#' +
          [...data]
            .slice(0, 3)
            .map((v) => v.toString(16).padStart(2, '0'))
            .join(''),
      )
      return
    }
    if (!l.visible) return notify('La capa está oculta')
    if (l.lock && tool === 'erase') return notify('Desactiva el bloqueo alfa para borrar')
    doc.live = l
    detailOff()
    stroke = {
      points: [],
      seed: (Math.random() * 2147483647) | 0,
      tool,
      start: p,
      last: p,
      base: copy(l.c),
      ink: canvas(),
      c,
      stylus: e.pointerType === 'pen',
    }
    if (tool === 'fill') {
      fill(c, p.x, p.y)
      render()
    } else move(p)
  }
  stage.onpointermove = (e) => {
    if (!points.has(e.pointerId)) return
    points.set(e.pointerId, e)
    if (gesture && points.size >= 2) {
      const now = touch(),
        g = gesture
      if (
        length(now.x - g.x, now.y - g.y) > 5 ||
        Math.abs(now.d - g.d) > 5 ||
        Math.abs(Math.sin((now.a - g.a) / 2)) * g.d > 3
      ) g.moved = true
      scale = Math.min(maxZoom, Math.max(0.01, (g.scale * now.d) / g.d))
      angle = g.angle + now.a - g.a
      const rect = stage.getBoundingClientRect(),
        dx = g.x - rect.left - rect.width / 2 - g.x0,
        dy = g.y - rect.top - rect.height / 2 - g.y0
      const a = angle - g.angle
      x = now.x - rect.left - rect.width / 2 - ((dx * Math.cos(a) - dy * Math.sin(a)) * scale) / g.scale
      y = now.y - rect.top - rect.height / 2 - ((dy * Math.cos(a) + dx * Math.sin(a)) * scale) / g.scale
      place()
    } else if (stroke && stroke.tool !== 'fill') {
      const p = localPoint(coords(e), active().motion, art.width, art.height)
      if (stroke.tool === 'brush') {
        const a = pen.smooth / 110
        p.x = p.x * (1 - a) + stroke.last.x * a
        p.y = p.y * (1 - a) + stroke.last.y * a
      }
      move(p)
    }
  }
  stage.onpointerup = (e) => {
    if (!points.delete(e.pointerId) || points.size) return
    if (gesture) {
      if (!gesture.moved && Date.now() - gesture.time < 350)
        act(gesture.count >= 4 ? 'focus' : gesture.count === 2 ? 'undo' : 'redo')
      gesture = null
    } else if (stroke) {
      if (stroke.tool === 'select') {
        const path = stroke.path
        stroke = doc.live = null
        selection(path)
        return
      }
      const l = active(),
        result = l.c
      l.c = stroke.base
      remember()
      l.c = result
      const { tool, points, base } = stroke
      if (points.length && !l.lock && (tool !== 'brush' || pen.brush !== 18)) {
        if (!l.nodes) {
          const pixels = base.getContext('2d').getImageData(0, 0, base.width, base.height).data
          let empty = true
          for (let i = 3; i < pixels.length; i += 4)
            if (pixels[i]) {
              empty = false
              break
            }
          if (!empty) {
            l.base = l.png || base.toDataURL()
            l.under = base
          }
        }
        l.nodes = [...(l.nodes || []), { ...node(pen, tool, points), seed: stroke.seed }]
        rebuild(l, art.width, art.height, doc.scene)
      } else flatten(l)
      l.png = null
      stroke = doc.live = null
      changed()
    }
  }
  stage.onpointercancel = () => {
    points.clear()
    gesture = null
    revert()
  }
}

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
]
export const pen = {
  tool: 'brush',
  brush: 0,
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
  $('zoom').querySelector('span').textContent = Math.round(scale * 100) + ' %'
}
export function fit() {
  const mobile = stage.clientWidth < 600
  scale = Math.min(
    (stage.clientWidth - (mobile ? 24 : 64)) / art.width,
    (stage.clientHeight - (mobile ? 88 : 64)) / art.height,
  )
  scale = Math.max(0.005, scale)
  angle = x = y = 0
  place()
}
export function zoom(f) {
  scale = Math.min(12, Math.max(0.01, scale * f))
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
  if (pen.grid) {
    let d = Math.max(w, h) / 12
    for (let i = 0; i < w; i += d) line(i, 0, i, h)
    for (let i = 0; i < h; i += d) line(0, i, w, i)
  }
  c.strokeStyle = '#21dbdedd'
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
function stamp(c, pt, b, r) {
  c.save()
  c.translate(pt.x, pt.y)
  c.fillStyle = pen.color
  function dot(x, y, d) {
    c.beginPath()
    c.arc(x, y, d, 0, Math.PI * 2)
    c.fill()
  }
  if (b === 1 || b === 5 || b === 6) {
    c.globalAlpha = b === 1 ? 0.22 : b === 5 ? 0.8 : 0.36
    for (let i = 0; i < (b === 5 ? 6 : 24); i++) {
      const a = Math.random() * 6.283,
        d = Math.random() * r
      dot(Math.cos(a) * d, Math.sin(a) * d, b === 6 ? r * 0.36 : Math.max(0.4, Math.random() * r * 0.12))
    }
  } else if (b === 2) {
    const g = c.createRadialGradient(0, 0, 0, 0, 0, r)
    g.addColorStop(0, pen.color + '3a')
    g.addColorStop(1, pen.color + '00')
    c.fillStyle = g
    dot(0, 0, r)
  } else {
    if (b === 3) {
      c.globalAlpha = 0.21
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
export function sample(canvas, b) {
  const c = canvas.getContext('2d'),
    color = pen.color
  pen.color = '#f5e0d9'
  for (let i = 10; i < 190; i += b === 7 ? 14 : 1)
    stamp(
      c,
      { x: i, y: 22 + 10 * Math.sin(i * 0.037), tilt: -0.6 },
      b,
      1 + 7 * Math.sin((i / 200) * Math.PI),
    )
  pen.color = color
}
function move(pt) {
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
  if (tool === 'move') {
    c.clearRect(0, 0, w, h)
    c.drawImage(base, pt.x - start.x, pt.y - start.y)
    render()
    return
  }
  const t = ink.getContext('2d')
  if (tool === 'shape') {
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
    t.stroke()
  } else {
    const b = tool === 'erase' ? 0 : pen.brush
    const dist = length(pt.x - last.x, pt.y - last.y)
    const step = Math.max(
      0.45,
      pen.size * (b === 7 ? 1.45 : b === 5 ? 0.18 : 0.075) * Math.min(pt.p, last.p),
    )
    if (b === 7 && dist < step && last !== pt) return
    const count = Math.max(1, Math.ceil(dist / step))
    for (let i = 1; i <= count; i++) {
      const f = i / count,
        X = last.x + (pt.x - last.x) * f,
        Y = last.y + (pt.y - last.y) * f,
        r = (pen.size * (last.p + (pt.p - last.p) * f)) / 2
      if (tool === 'smudge') {
        t.save()
        t.beginPath()
        t.arc(X, Y, r, 0, Math.PI * 2)
        t.clip()
        t.globalAlpha = 0.28
        t.drawImage(base, X - last.x, Y - last.y)
        t.restore()
      } else stamp(t, { x: X, y: Y, tilt: pt.tilt }, b, r)
    }
  }
  stroke.last = pt
  c.clearRect(0, 0, w, h)
  c.drawImage(base, 0, 0)
  c.save()
  c.globalAlpha = pen.opacity / 100
  c.globalCompositeOperation =
    tool === 'erase' ? 'destination-out' : active().lock ? 'source-atop' : 'source-over'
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
  stroke = null
  render()
  grid()
}
export function connect({ changed, act, pick, notify, selection }) {
  new ResizeObserver(fit).observe(stage)
  stage.onwheel = (e) => {
    e.preventDefault()
    zoom(e.deltaY > 0 ? 0.9 : 1.1)
  }
  stage.onpointerdown = (e) => {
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
    const p = coords(e),
      l = active(),
      c = l.c.getContext('2d')
    if (p.x < 0 || p.x >= art.width || p.y < 0 || p.y >= art.height) return
    const tool = e.buttons & 32 ? 'erase' : pen.tool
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
    stroke = {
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
      if (length(now.x - g.x, now.y - g.y) > 5 || Math.abs(now.d - g.d) > 5) g.moved = true
      scale = Math.min(12, Math.max(0.01, (g.scale * now.d) / g.d))
      angle = g.angle + now.a - g.a
      const rect = stage.getBoundingClientRect(),
        dx = g.x - rect.left - rect.width / 2 - g.x0,
        dy = g.y - rect.top - rect.height / 2 - g.y0
      const a = angle - g.angle
      x = now.x - rect.left - rect.width / 2 - ((dx * Math.cos(a) - dy * Math.sin(a)) * scale) / g.scale
      y = now.y - rect.top - rect.height / 2 - ((dy * Math.cos(a) + dx * Math.sin(a)) * scale) / g.scale
      place()
    } else if (stroke && stroke.tool !== 'fill') {
      const p = coords(e)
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
      if (!gesture.moved && Date.now() - gesture.time < 270) act(gesture.count === 2 ? 'undo' : 'redo')
      gesture = null
    } else if (stroke) {
      if (stroke.tool === 'select') {
        const path = stroke.path
        stroke = null
        selection(path)
        return
      }
      const l = active(),
        result = l.c
      l.c = stroke.base
      remember()
      l.c = result
      l.png = null
      stroke = null
      changed()
    }
  }
  stage.onpointercancel = () => {
    points.clear()
    gesture = null
    revert()
  }
}

import { motif, presets } from './motionTips.js'
// Retained stroke geometry. The PNG cache is also used by older readers.
const tau = 2 * Math.PI
const clamp = (v, low, high, fallback = 0) =>
  Number.isFinite(v) ? Math.min(high, Math.max(low, v)) : fallback
const hex = (v, fallback = '#ff735f') =>
  typeof v === 'string' && /^#[a-f0-9]{6}$/i.test(v) ? v : fallback
export const styles = [
  'Quieto',
  'Temblor',
  'Onda',
  'Pulso',
  'Destellos',
  'Interferencia',
  'Recorrido',
  'Órbita',
  'Lluvia',
  'Brisa',
  'Cinta',
]
export const defaults = { duration: 3, light: 0, lx: 30, ly: 24, warmth: 18, ambient: 62, drift: 0 }
export const motion = {
  mx: 0,
  my: 0,
  dx: 0,
  dy: 0,
  turn: 0,
  spin: 0,
  cycles: 1,
  scale: 100,
  rough: 55,
  metal: 10,
  emission: 0,
  yaw: 27,
  pitch: 16,
  orbit: 0,
}
export const models = ['Esfera', 'Cubo', 'Anillo', 'Cristal', 'Cono', 'Cilindro', 'Nube', 'Maniquí']
function config(src, defs, limits) {
  const result = {}
  for (const [i, k] of Object.keys(defs).entries()) result[k] = clamp(src?.[k], ...limits[i], defs[k])
  return result
}
export function world(s) {
  return config(s, defaults, [
    [1, 12],
    [0, 100],
    [0, 100],
    [0, 100],
    [-100, 100],
    [0, 100],
    [0, 100],
  ])
}
export function pose(s) {
  return config(s, motion, [
    [-150, 150],
    [-150, 150],
    [-100, 100],
    [-100, 100],
    [-180, 180],
    [-360, 360],
    [1, 8],
    [5, 400],
    [0, 100],
    [0, 100],
    [0, 100],
    [-180, 180],
    [-180, 180],
    [-2, 2],
  ])
}
export function moving(l) {
  return !!(
    l.motion?.dx ||
    l.motion?.dy ||
    l.motion?.spin ||
    l.motion?.orbit ||
    l.nodes?.some((n) => n.fx)
  )
}
export function animated(layers, scene) {
  return (scene?.light && scene.drift) || layers.some((l) => l.visible && moving(l))
}
export function fresh(c, w, h) {
  c.width = w
  c.height = h
  return c.getContext('2d')
}
const sheet = (w, h) => fresh(document.createElement('canvas'), w, h)
export function flatten(l) {
  delete l.nodes
  delete l.base
  delete l.under
}
export function validateNodes(nodes) {
  if (!nodes) return undefined
  if (!Array.isArray(nodes) || nodes.length > 20000) throw Error('Trazos incompatibles')
  let total = 0
  return nodes.map((n) => {
    if (!Array.isArray(n.pts) || (total += n.pts.length) > 500000 || !n.pts.length)
      throw Error('Trazo incompatible')
    if (
      n.pts.some(
        (p) =>
          !Array.isArray(p) ||
          p.length !== 4 ||
          p.some((v) => !Number.isFinite(v) || Math.abs(v) > 100000),
      )
    )
      throw Error('Coordenadas inválidas')
    return {
      kind: ['brush', 'erase', 'shape', 'gradient', 'model', 'text'].includes(n.kind) ? n.kind : 'brush',
      pts: n.pts,
      color: hex(n.color),
      gradient: hex(n.gradient),
      brush: clamp(n.brush, 0, 17) | 0,
      size: clamp(n.size, 1, 2048, 24),
      opacity: clamp(n.opacity, 1, 100, 100),
      density: clamp(n.density, 1, 100, 65),
      tipAngle: clamp(n.tipAngle, 0, 180, 35),
      mirror: clamp(n.mirror, 0, 3) | 0,
      radial: clamp(n.radial, 0, 6) | 0,
      fx: clamp(n.fx, 0, styles.length - 1) | 0,
      speed: clamp(n.speed, 1, 10, 1),
      amount: clamp(n.amount, 0, 100, 40),
      faces: checkFaces(n.faces),
      presetId: clamp(n.presetId, -1, presets.length - 1, -1) | 0,
      model: clamp(n.model, 0, 7) | 0,
      text: String(n.text || '').slice(0, 500),
      font: ['serif', 'monospace'].includes(n.font) ? n.font : 'sans-serif',
      radialFill: !!n.radialFill,
      shape: ['line', 'rect', 'ellipse', 'star', 'polygon'].includes(n.shape) ? n.shape : 'line',
      seed: clamp(n.seed, 0, 2147483647) | 0,
    }
  })
}
export function node(pen, kind, pts) {
  const {
    color,
    gradient,
    brush,
    size,
    opacity,
    density,
    tipAngle,
    mirror,
    radial,
    fx,
    speed,
    amount,
    radialFill,
    shape,
  } = pen
  return {
    kind,
    pts,
    color,
    gradient,
    presetId: kind === 'brush' ? pen.presetId : -1,
    brush: kind === 'erase' ? 0 : brush,
    size,
    opacity,
    density,
    tipAngle,
    mirror,
    radial,
    fx: kind === 'brush' ? fx : 0,
    speed,
    amount,
    radialFill,
    shape,
    seed: (Math.random() * 2147483647) | 0,
  }
}
export function transform(m, w, h, t) {
  m = m || motion
  const a = Math.sin(t * tau * m.cycles)
  return [
    (w * (m.mx + m.dx * a)) / 100,
    (h * (m.my + m.dy * a)) / 100,
    ((m.turn + m.spin * a) * Math.PI) / 180,
    m.scale / 100,
  ]
}
export function applyPose(c, m, w, h, t) {
  if (!m) return
  const [x, y, r, s] = transform(m, w, h, t)
  c.translate(x + w / 2, y + h / 2)
  c.rotate(r)
  c.scale(s, s)
  c.translate(-w / 2, -h / 2)
}
export function localPoint(pt, m, w, h) {
  if (!m) return pt
  const [x, y, r, s] = transform(m, w, h, 0),
    u = pt.x - x - w / 2,
    v = pt.y - y - h / 2
  return {
    ...pt,
    x: w / 2 + (u * Math.cos(r) + v * Math.sin(r)) / s,
    y: h / 2 + (v * Math.cos(r) - u * Math.sin(r)) / s,
  }
}
export function animatedPoint(n, p, i, t) {
  let [x, y, r, tilt] = p
  const a = t * tau * n.speed,
    b = i / Math.max(1, n.pts.length - 1),
    strength = n.amount / 100,
    d = strength * n.size
  switch (n.fx) {
    case 1:
      x += d * 0.34 * Math.sin(i * 3.47 + Math.floor(t * n.speed * 10))
      y += d * 0.34 * Math.cos(i * 2.8 + Math.floor(t * n.speed * 10))
      break
    case 2:
      y += d * Math.sin(a + b * 4 * tau)
      break
    case 3:
      r *= 1 + strength * 0.92 * Math.sin(a)
      break
    case 4:
      r *= 0.55 + 0.45 * Math.cos(a + i * 2.8)
      break
    case 5:
      x += d * Math.round(Math.sin(a + Math.floor(y / 10)) * 1.5)
      break
    case 6:
      r *= Math.max(0.025, 1 - 5 * Math.abs(((b - t * n.speed + 20.5) % 1) - 0.5))
      break
    case 7:
      x += Math.cos(a + i * 0.45) * d
      y += Math.sin(a + i * 0.45) * d
      break
    case 8:
      y += (((t * n.speed + i * 0.716) % 1) - 0.5) * d * 6
      x -= d * 0.3 * Math.sin(a)
      break
    case 9:
      x += d * Math.sin(a + y * 0.018)
      break
    case 10:
      y += d * Math.cos(a + b * 2 * tau)
      r *= 0.6 + 0.4 * Math.sin(a + b * 3 * tau)
      break
  }
  return [x, y, Math.max(0.01, r), tilt]
}
export function shapePath(n) {
  const [x, y] = n.pts[0],
    [u, v] = n.pts.at(-1),
    dx = u - x,
    dy = v - y
  if (n.shape === 'rect') return 'M' + x + ' ' + y + 'H' + u + 'V' + v + 'H' + x + 'Z'
  if (n.shape === 'ellipse') {
    const radii = Math.abs(dx / 2) + ' ' + Math.abs(dy / 2),
      cy = (y + v) / 2
    return (
      'M' +
      x +
      ' ' +
      cy +
      'A' +
      radii +
      ' 0 1 0 ' +
      u +
      ' ' +
      cy +
      'A' +
      radii +
      ' 0 1 0 ' +
      x +
      ' ' +
      cy +
      'Z'
    )
  }
  if (n.shape === 'line') return 'M' + x + ' ' + y + 'L' + u + ' ' + v
  const count = n.shape === 'star' ? 10 : 6
  let d = ''
  for (let j = 0; j < count; j++) {
    const a = Math.atan2(dy, dx) + (tau * j) / count,
      r = Math.hypot(dx, dy) * (count === 10 && j % 2 ? 0.43 : 1)
    d += (j ? 'L' : 'M') + (x + r * Math.cos(a)) + ' ' + (y + r * Math.sin(a))
  }
  return d + 'Z'
}
function mesh(id) {
  const faces = []
  function quad(a, b, c, d) {
    faces.push([a, b, c])
    if (d) faces.push([a, c, d])
  }
  function surface(fn, cols, rows) {
    for (let i = 0; i < cols; i++)
      for (let j = 0; j < rows; j++) {
        const p = (s, t) => fn((tau * (i + s)) / cols, (j + t) / rows)
        quad(p(0, 0), p(1, 0), p(1, 1), p(0, 1))
      }
  }
  const ball = (x, y, z, sx, sy, sz) =>
    surface(
      (a, b) => [
        x + sx * Math.cos(a) * Math.sin(b * Math.PI),
        y + sy * Math.cos(b * Math.PI),
        z + sz * Math.sin(a) * Math.sin(b * Math.PI),
      ],
      id === 0 ? 32 : 16,
      id === 0 ? 18 : 10,
    )
  if (id === 0) ball(0, 0, 0, 1, 1, 1)
  if (id === 1)
    for (const k of [-0.72, 0.72]) {
      const a = 0.72
      quad([k, -a, -a], [k, a, -a], [k, a, a], [k, -a, a])
      quad([-a, k, -a], [a, k, -a], [a, k, a], [-a, k, a])
      quad([-a, -a, k], [a, -a, k], [a, a, k], [-a, a, k])
    }
  if (id === 2)
    surface(
      (a, b) => {
        let r = 0.73 + 0.27 * Math.cos(tau * b)
        return [r * Math.cos(a), r * Math.sin(a), 0.27 * Math.sin(tau * b)]
      },
      36,
      14,
    )
  if (id >= 3 && id <= 5)
    surface(
      (a, b) => {
        const r = b === 0 || b === 1 || (id === 4 && b < 0.5) ? 0 : 0.82
        return [r * Math.cos(a), id === 3 ? (2 * b - 1) * 1.25 : b < 0.5 ? -0.85 : 0.85, r * Math.sin(a)]
      },
      id === 3 ? 6 : 30,
      id === 3 ? 2 : 3,
    )
  if (id === 6)
    for (const a of [
      [-0.63, 0.09, 0, 0.43, 0.36, 0.39],
      [-0.2, -0.15, 0, 0.51, 0.51, 0.47],
      [0.24, 0.01, 0.09, 0.53, 0.44, 0.47],
      [0.72, 0.18, 0, 0.34, 0.27, 0.28],
      [-0.22, 0.21, 0.23, 0.55, 0.29, 0.37],
    ])
      ball(...a)
  if (id === 7) {
    ball(0, -0.88, 0, 0.18, 0.22, 0.17)
    ball(0, -0.36, 0, 0.29, 0.36, 0.18)
    ball(0, 0.01, 0, 0.24, 0.17, 0.17)
    for (const s of [-1, 1])
      for (const [x, y, r, h] of [
        [0.34, -0.36, 0.088, 0.22],
        [0.38, 0.03, 0.073, 0.22],
        [0.13, 0.35, 0.115, 0.27],
        [0.14, 0.82, 0.09, 0.26],
      ])
        ball(s * x, y, 0, r, h, r)
  }
  return faces
}
const meshes = new Map()
function model(c, n, t, scene, m, w, h) {
  const id = n.model
  if (!meshes.has(id)) meshes.set(id, mesh(id))
  const lightX = (scene.lx + scene.drift * Math.sin(tau * t)) / 100,
    angle = (m.yaw * Math.PI) / 180 + tau * t * m.orbit
  const base = [1, 3, 5].map((i) => parseInt(n.color.slice(i, i + 2), 16))
  const [cx, cy] = n.pts[0],
    s = n.size
  const a = Math.cos(angle),
    b = Math.sin(angle),
    cp = Math.cos((m.pitch * Math.PI) / 180),
    sp = Math.sin((m.pitch * Math.PI) / 180)
  const rotate = ([x, y, z]) => {
    let u = z * a - x * b
    return [x * a + z * b, cp * y - sp * u, sp * y + cp * u]
  }
  const faces = (n.faces || meshes.get(id))
    .map((f) => f.map(rotate))
    .sort((a, b) => a[0][2] + a[1][2] + a[2][2] - b[0][2] - b[1][2] - b[2][2])
  const [tx, ty] = transform(m, w, h, t),
    l = [lightX - (cx + tx) / w, scene.ly / 100 - (cy + ty) / h, 0.44],
    len = Math.hypot(...l)
  const lx = l[0] / len,
    ly = l[1] / len,
    lz = l[2] / len
  c.save()
  c.translate(cx, cy)
  c.scale(s, s)
  c.lineWidth = 0.75 / s
  c.lineJoin = 'round'
  for (const [p, q, r] of faces) {
    const u = q.map((v, i) => v - p[i]),
      v = r.map((v, i) => v - p[i])
    let x = u[1] * v[2] - u[2] * v[1],
      y = u[2] * v[0] - u[0] * v[2],
      z = u[0] * v[1] - u[1] * v[0]
    const d = Math.hypot(x, y, z) * (z < 0 ? -1 : 1)
    if (Math.abs(d) < 1e-8) continue
    x /= d
    y /= d
    z /= d
    const diffuse = Math.max(0, x * lx + y * ly + z * lz)
    const spec =
      Math.pow(Math.max(0, 2 * diffuse * z - lz), 3 + 100 * (1 - m.rough / 100)) * (0.22 + m.metal / 100)
    const rgb = base.map((v) =>
      Math.round(
        Math.min(
          255,
          v * (0.23 + (0.3 * scene.ambient) / 100 + 0.67 * diffuse + m.emission / 100) +
            spec * (255 + ((v - 255) * m.metal) / 100),
        ),
      ),
    )
    c.fillStyle = c.strokeStyle = 'rgb(' + rgb.join(',') + ')'
    c.beginPath()
    c.moveTo(...p)
    c.lineTo(...q)
    c.lineTo(...r)
    c.closePath()
    c.fill()
    c.stroke()
  }
  c.restore()
}
let stamp
export function linkTip(fn) {
  stamp = fn
}
export function drawNodes(c, nodes, w, h, t, scene, m = motion) {
  for (const n of nodes || []) {
    const [x, y] = n.pts[0],
      [u, v] = n.pts.at(-1)
    c.save()
    c.globalAlpha = n.opacity / 100
    if (n.kind === 'erase') c.globalCompositeOperation = 'destination-out'
    if (n.kind === 'model') model(c, n, t, scene, m, w, h)
    else if (n.kind === 'text') {
      c.fillStyle = n.color
      c.font = n.size + 'px ' + n.font
      c.textAlign = 'center'
      c.textBaseline = 'middle'
      c.fillText(n.text, x, y, w * 0.94)
    } else if (n.kind === 'gradient') {
      const g = n.radialFill
        ? c.createRadialGradient(x, y, 0, x, y, Math.max(0.01, Math.hypot(u - x, v - y)))
        : c.createLinearGradient(x, y, u, v)
      g.addColorStop(0, n.color)
      g.addColorStop(1, n.gradient)
      c.fillStyle = g
      c.fillRect(0, 0, w, h)
    } else {
      const passes =
        n.radial > 1
          ? Array.from({ length: n.radial }, (_, i) => i)
          : [0, 1, 2, 3].filter((i) => (n.mirror & i) === i)
      for (const pass of passes) {
        c.save()
        if (n.radial > 1) {
          c.translate(w / 2, h / 2)
          c.rotate((tau * pass) / n.radial)
          c.translate(-w / 2, -h / 2)
        } else {
          c.translate(pass & 1 ? w : 0, pass & 2 ? h : 0)
          c.scale(pass & 1 ? -1 : 1, pass & 2 ? -1 : 1)
        }
        if (n.kind === 'shape') {
          c.strokeStyle = n.color
          c.lineWidth = n.size
          c.lineJoin = 'round'
          c.lineCap = 'round'
          c.stroke(new Path2D(shapePath(n)))
        } else {
          if (motif(c, n, t)) {
            c.restore()
            continue
          }
          let seed = n.seed || 1
          const rng = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
          const solid = n.brush === 0 || n.kind === 'erase'
          c.fillStyle = n.color
          if (solid) c.beginPath()
          for (let i = 0; i < n.pts.length; i++) {
            const [px, py, r, tilt] = animatedPoint(n, n.pts[i], i, t)
            if (solid) {
              c.moveTo(px + r, py)
              c.arc(px, py, r, 0, tau)
            } else stamp(c, { x: px, y: py, tilt }, n.brush, r, n, rng)
          }
          if (solid) c.fill()
        }
        c.restore()
      }
    }
    c.restore()
  }
}
export function rebuild(l, w, h, scene) {
  const c = l.c.getContext('2d')
  c.clearRect(0, 0, w, h)
  if (l.under) c.drawImage(l.under, 0, 0)
  drawNodes(c, l.nodes, w, h, 0, scene, l.motion)
  l.png = null
}
export function light(c, scene, w, h, t) {
  if (!scene.light) return
  c.save()
  c.globalCompositeOperation = 'source-atop'
  c.globalAlpha = scene.light / 100
  const x = ((scene.lx + scene.drift * Math.sin(t * tau)) * w) / 100,
    y = (scene.ly * h) / 100
  const g = c.createRadialGradient(x, y, 0, x, y, Math.hypot(w, h) * 0.95)
  const u = scene.warmth / 100
  g.addColorStop(0, 'rgba(' + Math.round(228 + 27 * u) + ',239,' + Math.round(219 - 36 * u) + ',.81)')
  g.addColorStop(0.34, 'rgba(' + Math.round(156 + 99 * u) + ',143,' + Math.round(170 - 74 * u) + ',.17)')
  g.addColorStop(1, 'rgba(14,16,55,' + (1 - scene.ambient * 0.008) + ')')
  c.fillStyle = g
  c.fillRect(0, 0, w, h)
  c.restore()
}
// Compose in document coordinates using the same camera for the viewport and exports.
export function drawScene(c, layers, w, h, background, scene, t = 0, high = false, live = null) {
  if (background) {
    c.fillStyle = background
    c.fillRect(0, 0, w, h)
  }
  let scratch
  for (const l of layers) {
    if (!l.visible) continue
    c.save()
    c.globalAlpha = l.alpha
    c.globalCompositeOperation = l.mode
    if (
      l !== live &&
      l.nodes?.length &&
      (high || moving(l) || l.nodes.some((n) => n.kind === 'model'))
    ) {
      if (!scratch) scratch = sheet(c.canvas.width, c.canvas.height)
      const g = scratch
      g.resetTransform()
      g.clearRect(0, 0, g.canvas.width, g.canvas.height)
      g.setTransform(c.getTransform())
      g.save()
      applyPose(g, l.motion, w, h, t)
      if (l.under) g.drawImage(l.under, 0, 0)
      drawNodes(g, l.nodes, w, h, t, scene, l.motion)
      g.restore()
      c.resetTransform()
      c.drawImage(g.canvas, 0, 0)
    } else {
      applyPose(c, l.motion, w, h, t)
      c.drawImage(l.c, 0, 0)
    }
    c.restore()
  }
  light(c, scene, w, h, t)
}

// Shared geometry for the model viewer, OBJ export and the renderer.
// OBJ coordinates use Y up. Internally Y points down along the page.
function checkFaces(faces) {
  if (faces === undefined) return
  if (
    !Array.isArray(faces) ||
    !faces.length ||
    faces.length > 6000 ||
    faces.some(
      (face) =>
        !Array.isArray(face) ||
        face.length !== 3 ||
        face.some(
          (p) =>
            !Array.isArray(p) || p.length !== 3 || p.some((v) => !Number.isFinite(v) || Math.abs(v) > 2),
        ),
    )
  )
    throw Error('Malla no válida')
  return faces
}
export function parseOBJ(text) {
  const vertices = [],
    faces = []
  const min = [Infinity, Infinity, Infinity],
    max = [-Infinity, -Infinity, -Infinity]
  for (const line of text.split(/\r?\n/)) {
    const [tag, ...args] = line.split('#')[0].trim().split(/\s+/)
    if (tag === 'v') {
      const p = args.slice(0, 3).map(Number)
      if (p.length !== 3 || !p.every(Number.isFinite) || vertices.length >= 20000)
        throw Error('Vértices no válidos o demasiados')
      vertices.push(p)
      p.forEach((v, i) => {
        min[i] = Math.min(min[i], v)
        max[i] = Math.max(max[i], v)
      })
    }
    if (tag === 'f') {
      const poly = args.map((a) => {
        const index = Number(a.split('/')[0])
        const p = vertices[index < 0 ? vertices.length + index : index - 1]
        if (!p) throw Error('Cara OBJ no válida')
        return p
      })
      for (let j = 2; j < poly.length; j++) {
        if (faces.length >= 6000) throw Error('Máximo de 6000 triángulos')
        faces.push([poly[0], poly[j - 1], poly[j]])
      }
    }
  }
  const radius = Math.max(...max.map((v, i) => v - min[i])) / 2
  if (!faces.length || !(radius > 0)) throw Error('El OBJ no contiene caras válidas')
  for (const v of vertices)
    for (let i = 0; i < 3; i++) v[i] = ((v[i] - (max[i] + min[i]) / 2) / radius) * (i === 1 ? -1 : 1)
  return checkFaces(faces)
}
export function objFile(layer) {
  const n = layer.nodes?.find((n) => n.kind === 'model')
  if (!n) throw Error('Elige una capa con un modelo 3D')
  let data = 'o Andcreate\n',
    count = 0
  for (const face of n.faces || mesh(n.model)) {
    for (const [x, y, z] of face) data += 'v ' + [x, -y, z].map((v) => v.toFixed(6)).join(' ') + '\n'
    data += 'f ' + [count + 1, count + 2, count + 3].join(' ') + '\n'
    count += 3
  }
  return data
}

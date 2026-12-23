import { canvas, art } from './document.js'

// Pure image processors. Each takes an immutable source and returns a fresh bitmap.
export const effects = {
  pixel: 'Mosaico',
  poster: 'Póster',
  halftone: 'Semitono',
  edge: 'Contorno',
  grain: 'Grano',
  map: 'Mapa de color',
  wave: 'Onda',
}
export function processImage(source, mode, amount, colors, ratio = 1) {
  const { width: w, height: h } = source
  const ctx = canvas(w, h).getContext('2d', { willReadFrequently: true })
  const strength = amount / 100,
    cell = Math.max(2, Math.round((2 + strength * 65) * ratio))
  if (mode === 'pixel') {
    const small = canvas(Math.ceil(w / cell), Math.ceil(h / cell))
    small.getContext('2d').drawImage(source, 0, 0, small.width, small.height)
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(small, 0, 0, w, h)
    return ctx.canvas
  }
  if (mode === 'wave') {
    const d = Math.max(1, w * 0.06 * strength)
    for (let y = 0; y < h; y++) {
      const x = Math.round(d * Math.sin((8 * Math.PI * y) / h))
      ctx.drawImage(source, 0, y, w, 1, x, y, w, 1)
    }
    return ctx.canvas
  }
  ctx.drawImage(source, 0, 0)
  const image = ctx.getImageData(0, 0, w, h),
    p = image.data
  const gray = (i) => p[i] * 0.2126 + p[i + 1] * 0.7152 + p[i + 2] * 0.0722
  if (mode === 'halftone') {
    ctx.clearRect(0, 0, w, h)
    for (let y = 0; y < h; y += cell)
      for (let x = 0; x < w; x += cell) {
        const i = (Math.min(h - 1, y + (cell >> 1)) * w + Math.min(w - 1, x + (cell >> 1))) * 4
        ctx.fillStyle = 'rgba(' + p[i] + ',' + p[i + 1] + ',' + p[i + 2] + ',' + p[i + 3] / 255 + ')'
        ctx.beginPath()
        ctx.arc(x + cell / 2, y + cell / 2, cell * (0.51 - (0.36 * gray(i)) / 255), 0, 2 * Math.PI)
        ctx.fill()
      }
    return ctx.canvas
  }
  const [a, b] = colors.map((hex) =>
    hex
      .slice(1)
      .match(/../g)
      .map((x) => parseInt(x, 16)),
  )
  const step = 255 / (1 + Math.round((1 - strength) * 14))
  for (let i = 0; i < p.length; i += 4) {
    if (!p[i + 3]) continue
    let shade = gray(i) / 255
    const noise = (Math.random() - 0.5) * strength * 160
    if (mode === 'edge') {
      const right = (i / 4 + 1) % w ? i + 4 : i,
        below = i + 4 * w < p.length ? i + 4 * w : i
      const level = 255 - Math.hypot(gray(i) - gray(right), gray(i) - gray(below)) * (1 + 8 * strength)
      p[i] = p[i + 1] = p[i + 2] = level
    }
    for (let j = 0; j < 3; j++) {
      if (mode === 'map') p[i + j] += (a[j] * (1 - shade) + b[j] * shade - p[i + j]) * strength
      if (mode === 'grain') p[i + j] += noise
      if (mode === 'poster') p[i + j] = Math.round(p[i + j] / step) * step
    }
  }
  ctx.putImageData(image, 0, 0)
  return ctx.canvas
}
export function analyze() {
  const factor = Math.min(1, 220 / Math.max(art.width, art.height))
  const c = canvas(Math.round(art.width * factor), Math.round(art.height * factor)).getContext('2d')
  c.drawImage(art, 0, 0, c.canvas.width, c.canvas.height)
  const p = c.getImageData(0, 0, c.canvas.width, c.canvas.height).data,
    bins = new Map(),
    hist = new Uint32Array(64)
  for (let i = 0; i < p.length; i += 4) {
    if (p[i + 3] < 10) continue
    const r = p[i],
      g = p[i + 1],
      b = p[i + 2],
      k = (r >> 5) * 64 + (g >> 5) * 8 + (b >> 5)
    const bin = bins.get(k) || [0, 0, 0, 0]
    bin[0] += r
    bin[1] += g
    bin[2] += b
    bin[3]++
    bins.set(k, bin)
    hist[Math.min(63, Math.floor((0.2126 * r + 0.7152 * g + 0.0722 * b) / 4))]++
  }
  const colors = [...bins.values()]
    .sort((a, b) => b[3] - a[3])
    .slice(0, 14)
    .map(
      (bin) =>
        '#' +
        bin
          .slice(0, 3)
          .map((n) =>
            Math.round(n / bin[3])
              .toString(16)
              .padStart(2, '0'),
          )
          .join(''),
    )
  return { hist, colors }
}

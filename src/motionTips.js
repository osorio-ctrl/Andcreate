// Original Andcreate presets. The numbers select an existing tip, motion,
// number of cycles, amplitude, spacing and density. Special motifs use geometry.
export const presets = [
  ['Gotas', 0, 3, 2, 38, 90, 65],
  ['Fieltro', 3, 9, 1, 19, 45, 43],
  ['Tres hilos', 0, 2, 2, 49, 60, 40],
  ['Eco', 0, 6, 2, 46, 80, 50],
  ['Gelatina', 0, 1, 2, 65, 140, 50],
  ['Garabato', 1, 7, 3, 51, 180, 65],
  ['Línea fina', 0, 9, 1, 28, 45, 50],
  ['Pincel elástico', 4, 3, 1, 77, 40, 45],
  ['Agua', 14, 9, 2, 34, 90, 54],
  ['Tiza', 15, 1, 1, 33, 200, 80],
  ['Carbón', 15, 3, 2, 38, 155, 92],
  ['Cera', 1, 3, 3, 23, 123, 90],
  ['Luz', 16, 3, 2, 66, 105, 76],
  ['Rayo neón', 16, 1, 5, 50, 120, 77],
  ['Corriente', 0, 1, 4, 81, 140, 74],
  ['Pelusa', 8, 1, 4, 60, 225, 65],
  ['Marcador', 3, 3, 1, 29, 100, 82],
  ['Acrílico seco', 8, 9, 1, 40, 150, 42],
  ['Grano', 11, 1, 2, 35, 134, 97],
  ['Plumilla', 4, 2, 2, 19, 40, 43],
  ['Escobilla', 8, 7, 1, 30, 80, 35],
  ['Punteado', 7, 6, 1, 82, 65, 70],
  ['Desfase RGB', 0, 5, 4, 72, 70, 52],
  ['Paleta plana', 4, 10, 1, 55, 45, 90],
  ['Acrílico', 6, 10, 2, 40, 100, 68],
  ['Fresco', 14, 3, 2, 74, 47, 76],
  ['Polvo estelar', 17, 4, 3, 86, 65, 50],
  ['Brasas', 0, 4, 2, 70, 170, 85, 'embers'],
  ['Hierba', 0, 9, 2, 55, 160, 65, 'grass'],
  ['Llovizna', 0, 8, 3, 86, 245, 85, 'rain'],
  ['Nieve', 0, 8, 1, 75, 290, 77, 'snow'],
  ['Relámpago', 0, 1, 4, 100, 350, 65, 'bolt'],
  ['Mariposas', 0, 2, 2, 86, 350, 73, 'butterfly'],
  ['Velo', 2, 10, 1, 49, 95, 70],
  ['Bloques', 13, 3, 1, 62, 230, 80],
  ['Señal', 13, 5, 3, 66, 170, 67],
  ['Polvo digital', 13, 8, 2, 58, 315, 64, 'pixels'],
]
export function preset(i) {
  const [, brush, fx, speed, amount, spacing, density] = presets[i]
  return { brush, fx, speed, amount, spacing, density, presetId: i }
}
const tau = Math.PI * 2
export function motif(c, n, t) {
  const id = n.presetId
  if (id === undefined || id < 0) return false
  const key = presets[id]?.[7],
    phase = t * tau * n.speed,
    amp = n.amount / 100
  if (!key && ![0, 2, 3, 14, 22].includes(id)) return false
  c.save()
  c.strokeStyle = c.fillStyle = n.color
  c.lineJoin = c.lineCap = 'round'
  const curve = (phase) => Math.sin(phase) * amp
  if (!key || key === 'bolt') {
    const passes = [2, 3, 22].includes(id) ? 3 : 1
    for (let j = 0; j < passes; j++) {
      c.save()
      c.beginPath()
      if (id === 22) c.strokeStyle = ['#21ddff', '#f51d80', n.color][j]
      if (id === 3) c.globalAlpha *= [0.18, 0.42, 1][j]
      c.lineWidth =
        n.size *
        (id === 2
          ? 0.15
          : id === 3
            ? 0.52
            : id === 14
              ? 0.12
              : key === 'bolt'
                ? 0.15
                : id === 0
                  ? 0.75
                  : 0.68)
      for (const [i, [x, y, r]] of n.pts.entries()) {
        let d = curve(phase + i * 0.16) * r * 0.3
        if (id === 2) d += (j - 1) * r * 0.77
        if (id === 3) d += curve(phase + i * 0.1) * (2 - j) * r * 1.5
        if (id === 22) d = Math.round(curve(phase + Math.floor(y / 8))) * r * 0.68 * (j - 1)
        if (key === 'bolt' || id === 14) d = r * curve(i * 74.642 + Math.floor(phase * 4))
        if (id === 0) d = r * 0.22 * curve(phase + i * 0.09)
        c.lineTo(x + (id === 22 ? d : 0), y + d)
        if (i === 0) c.lineTo(x + 0.01, y + d)
      }
      c.stroke()
      c.restore()
    }
    if (id === 0)
      for (let i = 0; i < n.pts.length; i += 12) {
        const [x, y, r] = n.pts[i]
        c.beginPath()
        c.arc(x, y, r * (1 + 0.3 * curve(i + phase)), 0, tau)
        c.fill()
      }
    c.restore()
    return true
  }
  let last
  for (const [i, [x, y, r]] of n.pts.entries()) {
    if (
      last &&
      Math.hypot(last[0] - x, last[1] - y) <
        r * (key === 'butterfly' ? 2.7 : key === 'grass' ? 0.32 : 0.55)
    )
      continue
    last = [x, y]
    const a = phase + i * 1.78,
      f = (a / tau) % 1,
      s = Math.sin(i * 57.37) * 0.5 + 0.5
    c.save()
    c.translate(x, y)
    c.scale(r, r)
    if (key === 'grass') {
      const sway = curve(phase + x * 0.022)
      c.beginPath()
      c.moveTo(-0.1, 0)
      c.quadraticCurveTo(-0.1, -0.5, sway, -1 - s)
      c.quadraticCurveTo(0.2, -0.6, 0.1, 0)
      c.fill()
    } else if (key === 'butterfly') {
      c.translate(curve(a), curve(a * 0.5 + i) * 0.7)
      c.rotate(0.42 * curve(a))
      c.scale(0.15 + 0.85 * Math.abs(Math.cos(a * 3)), 1)
      for (const dir of [-1, 1]) {
        c.beginPath()
        c.ellipse(dir * 0.52, -0.24, 0.51, 0.7, 0.65 * dir, 0, tau)
        c.fill()
        c.beginPath()
        c.ellipse(dir * 0.37, 0.41, 0.32, 0.44, -0.51 * dir, 0, tau)
        c.fill()
      }
      c.fillStyle = '#282537'
      c.fillRect(-0.06, -0.52, 0.12, 1.04)
    } else {
      c.globalAlpha *= Math.sin(Math.PI * f)
      c.translate(
        curve(a) * (key === 'rain' ? 0.25 : 1.2),
        (f - 0.5) * amp * (key === 'embers' ? -8 : 9),
      )
      if (key === 'rain') {
        c.lineWidth = 0.09
        c.beginPath()
        c.moveTo(0.24, -1)
        c.lineTo(0, 0)
        c.stroke()
      } else if (key === 'pixels') {
        c.fillRect(0, 0, 0.34, 0.34)
      } else if (key === 'snow') {
        c.lineWidth = 0.07
        c.rotate(a)
        for (let j = 0; j < 3; j++) {
          c.rotate(Math.PI / 3)
          c.beginPath()
          c.moveTo(-0.32, 0)
          c.lineTo(0.32, 0)
          c.stroke()
        }
      } else {
        const g = c.createRadialGradient(0, 0, 0, 0, 0, 0.54)
        g.addColorStop(0, '#fffaaa')
        g.addColorStop(0.29, n.color)
        g.addColorStop(1, n.color + '00')
        c.fillStyle = g
        c.fillRect(-0.55, -0.55, 1.1, 1.1)
      }
    }
    c.restore()
  }
  c.restore()
  return true
}

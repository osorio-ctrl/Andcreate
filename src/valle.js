// Ilustración de ejemplo editable. Cada plano se pinta en una capa independiente.
export function valle(layer) {
  let n = 99
  const r = () => (n = (n * 16807) % 2147483647) / 2147483647
  let c = layer('Cielo')
  function grad(y, b, ...colors) {
    const g = c.createLinearGradient(0, y, 0, b)
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v))
    return g
  }
  function polygon(color, pts) {
    c.fillStyle = color
    c.beginPath()
    for (const [x, y] of pts) c.lineTo(x, y)
    c.closePath()
    c.fill()
  }
  function path(color, d) {
    c.fillStyle = color
    c.fill(new Path2D(d))
  }
  function circle(x, y, radius, color) {
    c.fillStyle = color
    c.beginPath()
    c.arc(x, y, radius, 0, Math.PI * 2)
    c.fill()
  }
  c.fillStyle = grad(0, 735, '#5957a1', '#da7d9c', '#ffa075', '#ffde97')
  c.fillRect(0, 0, 1080, 1350)
  for (let i = 0; i < 90; i++) circle(r() * 1080, r() * 390, r() * 1.6, '#fff3cdcc')
  circle(682, 441, 161, '#ffdd9180')
  circle(682, 441, 144, '#fff0b2')
  function cloud(x, y, w, h, color) {
    c.save()
    c.translate(x, y)
    c.scale(w / 400, h / 60)
    path(
      color,
      'M0 58 Q15 54 72 47 Q90 36 119 39 Q146 10 195 28 Q245 -22 286 25 Q320 20 343 44 L400 52Z',
    )
    c.restore()
  }
  for (let i = 0; i < 21; i++) {
    const y = 130 + r() * 440
    cloud(i % 2 ? 760 + r() * 290 : r() * 470 - 290, y, 100 + r() * 515, r() * 40 + 7, '#ffd59e68')
  }
  cloud(-88, 218, 530, 38, '#ffb08aab')
  cloud(701, 402, 509, 33, '#ffc38cff')
  function ridge(points, base, color, noise = 12) {
    const pts = []
    for (let i = 1; i < points.length; i++) {
      const [x, y] = points[i - 1],
        [a, b] = points[i]
      for (let X = x; X < a; X += 5) pts.push([X, y + ((X - x) * (b - y)) / (a - x) + r() * noise])
    }
    polygon(color, [...pts, points[points.length - 1], [1080, base], [0, base]])
  }
  ridge(
    [
      [0, 360],
      [230, 511],
      [420, 443],
      [544, 579],
      [655, 519],
      [734, 550],
      [901, 420],
      [1080, 478],
    ],
    820,
    grad(430, 720, '#ce767d', '#ffc18b'),
  )
  c = layer('Cordillera')
  ridge(
    [
      [0, 488],
      [98, 413],
      [146, 439],
      [337, 254],
      [426, 367],
      [454, 359],
      [645, 594],
      [757, 632],
      [966, 467],
      [1080, 507],
    ],
    826,
    grad(281, 781, '#494483', '#806095', '#f39b88'),
  )
  polygon('#eb8e88', [
    [337, 256],
    [427, 370],
    [454, 359],
    [650, 598],
    [525, 517],
    [485, 451],
    [467, 447],
    [435, 414],
    [469, 510],
    [400, 440],
    [374, 382],
    [355, 391],
    [363, 357],
    [332, 314],
  ])
  polygon('#ffccb0', [
    [337, 254],
    [425, 368],
    [387, 345],
    [367, 323],
    [376, 361],
    [345, 328],
    [328, 298],
    [293, 343],
    [270, 349],
    [237, 398],
    [247, 348],
  ])
  polygon('#ffb194', [
    [454, 358],
    [531, 456],
    [461, 394],
    [468, 416],
    [413, 370],
  ])
  polygon('#64518b', [
    [330, 315],
    [274, 455],
    [237, 492],
    [318, 437],
    [164, 576],
    [254, 450],
  ])
  ridge(
    [
      [0, 427],
      [100, 494],
      [130, 489],
      [330, 615],
      [366, 593],
      [580, 716],
      [790, 585],
      [896, 569],
      [1080, 393],
    ],
    820,
    grad(446, 804, '#453e76', '#785889', '#c98183'),
  )
  const pine = (x, y, h, col) => {
    const w = h * (0.09 + r() * 0.08)
    c.fillStyle = col
    c.fillRect(x - w * 0.06, y - h * 0.82, w * 0.12, h * 0.82)
    for (let d of [-1, 1]) {
      const a = [[x, y - h]]
      for (let k = 1; k < 24; k++) {
        let v = k / 24
        a.push(
          [x + d * v * w * (0.75 + r() * 0.6), y - h + h * v * 0.94],
          [x + d * v * w * 0.44, y - h + h * v * 0.86],
        )
      }
      polygon(col, [...a, [x, y - h * 0.09]])
    }
  }
  function forest(points, col, base, h) {
    ridge(points, base, col, 3)
    for (let i = 1; i < points.length; i++) {
      let [x, y] = points[i - 1],
        [a, b] = points[i]
      for (let X = x; X < a; X += h * 0.06 + 1)
        pine(X, y + ((X - x) * (b - y)) / (a - x) + 7, h * (0.1 + r()), col)
    }
  }
  forest(
    [
      [0, 558],
      [166, 625],
      [440, 738],
      [730, 796],
      [1080, 700],
    ],
    '#50436c',
    842,
    49,
  )
  forest(
    [
      [0, 831],
      [288, 808],
      [585, 770],
      [855, 686],
      [1080, 565],
    ],
    '#33355a',
    842,
    59,
  )
  forest(
    [
      [0, 604],
      [170, 723],
      [382, 798],
      [728, 842],
      [1080, 811],
    ],
    '#232e50',
    842,
    80,
  )
  c = layer('Lago')
  c.fillStyle = grad(838, 1350, '#ffcb91', '#e98883', '#835986', '#353968')
  c.fillRect(0, 838, 1080, 512)
  for (let i = 0; i < 530; i++) {
    let y = r() * 507,
      x = r() * 1080,
      w = r() * (45 + y * 0.13)
    c.fillStyle =
      Math.abs(x - 660) < 90 + r() * y * 0.3 ? '#ffe39e8f' : r() < 0.5 ? '#4534603a' : '#ffb49260'
    c.fillRect(x, 839 + y, w, 1 + r() * 4)
  }
  for (let i = 0; i < 68; i++) {
    let y = r() * 300
    c.fillStyle = '#ffebaa'
    c.fillRect(650 + r() * (55 + 0.35 * y) - y * 0.24, 843 + y, 6 + r() * 49, 1 + r() * 4)
  }
  c.save()
  c.beginPath()
  c.rect(570, 0, 510, 904)
  c.clip()
  forest(
    [
      [0, 1000],
      [550, 969],
      [836, 865],
      [1080, 749],
    ],
    '#202446',
    904,
    91,
  )
  c.restore()
  polygon('#30265499', [
    [455, 904],
    [1080, 904],
    [1080, 988],
    [754, 920],
  ])
  c = layer('Velero y aves')
  path('#242140', 'M489 1060 L620 1055 L600 1075 L514 1075Z M547 885 L552 885 L552 1060 L547 1060Z')
  path('#ffedbd', 'M556 891 Q587 1006 613 1043 L556 1047Z')
  path('#fb614f', 'M539 938 L539 1047 L484 1049Z')
  for (let i = 0; i < 13; i++) {
    c.fillStyle = '#251d405e'
    c.fillRect(500 + r() * 36, 1081 + i * 6, r() * 89, 4)
  }
  for (let [x, y, w] of [
    [604, 215, 55],
    [672, 190, 34],
    [704, 233, 27],
    [551, 189, 24],
    [787, 151, 17],
  ]) {
    c.save()
    c.translate(x, y)
    c.rotate(-0.18)
    c.scale(w / 55, w / 55)
    path('#33274b', 'M0 0 Q17 -2 27 10 Q36 1 56 4 Q35 6 26 17 Q16 3 0 0')
    c.restore()
  }
  c = layer('Orilla')
  const ink = '#131a35'
  polygon(ink, [
    [0, 1043],
    [157, 1115],
    [352, 1229],
    [519, 1273],
    [759, 1220],
    [884, 1158],
    [1001, 1142],
    [1080, 1087],
    [1080, 1350],
    [0, 1350],
  ])
  for (let i = 0; i < 85; i++) {
    const x = r() * 1080
    pine(x, 1340 - Math.abs(x - 550) * 0.35, r() * Math.abs(x - 550) * 0.7 + 75, ink)
  }
  for (let [x, y, h] of [
    [45, 1180, 823],
    [154, 1224, 594],
    [283, 1261, 360],
    [989, 1255, 638],
    [886, 1245, 400],
    [1068, 1240, 730],
  ])
    pine(x, y, h, ink)
  for (let i = 0; i < 140; i++) {
    const x = r() * 1080,
      y = 1400 - Math.abs(x - 523) * 0.4 + r() * 170
    circle(x, y, r() * 4 + 1, r() < 0.5 ? '#ef7266' : '#ffb773')
  }
  layer('Boceto')
}

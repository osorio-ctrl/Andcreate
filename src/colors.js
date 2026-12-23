// HSV wheel controls. The two-dimensional field adjusts saturation and value.
export function colorControls(hex) {
  const [r, g, b] = hex
    .slice(1)
    .match(/../g)
    .map((x) => parseInt(x, 16) / 255)
  const max = Math.max(r, g, b),
    min = Math.min(r, g, b),
    delta = max - min
  let h =
    delta === 0
      ? 0
      : (60 *
          ((max === r ? (g - b) / delta : max === g ? (b - r) / delta + 2 : (r - g) / delta + 4) + 6)) %
        360
  let s = max === 0 ? 0 : delta / max,
    v = max
  const area = document.getElementById('sv'),
    hue = document.getElementById('hueStrip')
  function refresh() {
    area.style.backgroundColor = 'hsl(' + h + ',100%,50%)'
    area.firstChild.style.left = s * 100 + '%'
    area.firstChild.style.top = 100 - v * 100 + '%'
    const channel = (n) => {
      const k = (n + h / 60) % 6
      return Math.round(255 * v * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))))
        .toString(16)
        .padStart(2, '0')
    }
    const color = '#' + channel(5) + channel(3) + channel(1)
    document.getElementById('wheel').value = document.getElementById('hex').value = color
  }
  hue.value = h
  hue.oninput = () => {
    h = Number(hue.value)
    refresh()
  }
  function sample(e) {
    const rect = area.getBoundingClientRect()
    s = Math.min(1, Math.max(0, (e.clientX - rect.x) / rect.width))
    v = 1 - Math.min(1, Math.max(0, (e.clientY - rect.y) / rect.height))
    refresh()
  }
  area.onpointerdown = (e) => {
    area.setPointerCapture(e.pointerId)
    sample(e)
  }
  area.onpointermove = (e) => {
    if (area.hasPointerCapture(e.pointerId)) sample(e)
  }
  refresh()
}

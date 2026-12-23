import { doc, art, canvas, storeFrame, schedule } from './document.js'
import { sequence, compose } from './timeline.js'
import { objFile, drawScene, shapePath, animatedPoint, transform } from './scene.js'
import { zipSync, strToU8, zlibSync } from 'fflate'
import { writePsd } from 'ag-psd'
import {
  Output,
  BufferTarget,
  CanvasSource,
  AudioBufferSource,
  getFirstEncodableVideoCodec,
  getFirstEncodableAudioCodec,
  Mp4OutputFormat,
  WebMOutputFormat,
  MovOutputFormat,
  MkvOutputFormat,
  WavOutputFormat,
  OggOutputFormat,
  AdtsOutputFormat,
  FlacOutputFormat,
  Mp3OutputFormat,
  MpegTsOutputFormat,
} from 'mediabunny'

import { registerAacEncoder } from '@mediabunny/aac-encoder'
import { registerFlacEncoder } from '@mediabunny/flac-encoder'
import { registerMp3Encoder } from '@mediabunny/mp3-encoder'
let loaded = false
function audioCodecs() {
  if (loaded) return
  registerAacEncoder()
  registerFlacEncoder()
  registerMp3Encoder()
  loaded = true
}
const formats = {
  mp4: Mp4OutputFormat,
  webm: WebMOutputFormat,
  mov: MovOutputFormat,
  mkv: MkvOutputFormat,
  ts: MpegTsOutputFormat,
  wav: WavOutputFormat,
  ogg: OggOutputFormat,
  aac: AdtsOutputFormat,
  flac: FlacOutputFormat,
  mp3: Mp3OutputFormat,
}
const video = ['mp4', 'webm', 'mov', 'mkv', 'ts']
const audio = ['wav', 'ogg', 'aac', 'flac', 'mp3']
const mime = {
  obj: 'model/obj',
  webp: 'image/webp',
  svg: 'image/svg+xml',
  bmp: 'image/bmp',
  tiff: 'image/tiff',
  ora: 'image/openraster',
  pdf: 'application/pdf',
  psd: 'image/vnd.adobe.photoshop',
  apng: 'image/apng',
  zip: 'application/zip',
  png2: 'image/png',
}
const xml = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
const raster = (el, type = 'image/png') =>
  new Promise((ok, fail) =>
    el.toBlob((b) => (b && b.type === type ? ok(b) : fail(Error('Formato no disponible'))), type, 0.98),
  )
const bytes = async (c) => new Uint8Array(await (await raster(c)).arrayBuffer())
export function formatsMenu(btn) {
  const group = (title, items) =>
    '<p class="hint">' +
    title +
    '</p><div class="tools-compact">' +
    items
      .map((k) =>
        btn(
          'save:' + k,
          null,
          k === 'png2' ? 'PNG ×2' : k === 'zip' ? 'Secuencia PNG' : k.toUpperCase(),
        ),
      )
      .join('') +
    '</div>'
  return (
    group('Imagen y documento', ['png2', 'webp', 'svg', 'pdf', 'bmp', 'tiff', 'psd', 'ora']) +
    (doc.layers[doc.index].nodes?.some((n) => n.kind === 'model')
      ? btn('save:obj', null, 'OBJ · geometría 3D')
      : '') +
    group('Movimiento', ['apng', 'zip', ...video]) +
    (doc.audio ? group('Audio', audio) : btn('audio', null, 'Añadir sonido')) +
    '<p class="hint">La disponibilidad de los códecs depende del dispositivo. PSD y ORA guardan las capas del fotograma actual.</p>'
  )
}
function svg(w, h) {
  const out = [
    '<svg xmlns="http://www.w3.org/2000/svg" width="' +
      w +
      '" height="' +
      h +
      '" viewBox="0 0 ' +
      w +
      ' ' +
      h +
      '">',
  ]
  const image = (url) => '<image width="' + w + '" height="' + h + '" href="' + url + '"/>'
  if (doc.scene.light > 0) out.push(image(art.toDataURL()))
  else {
    if (doc.background) out.push('<rect width="100%" height="100%" fill="' + doc.background + '"/>')
    for (const l of doc.layers) {
      if (!l.visible) continue
      const [x, y, a, k] = transform(l.motion, w, h, 0)
      out.push(
        '<g opacity="' +
          l.alpha +
          '" style="mix-blend-mode:' +
          (l.mode === 'source-over' ? 'normal' : l.mode) +
          '" transform="translate(' +
          (x + w / 2) +
          ' ' +
          (y + h / 2) +
          ') rotate(' +
          (a * 180) / Math.PI +
          ') scale(' +
          k +
          ') translate(' +
          -w / 2 +
          ' ' +
          -h / 2 +
          ')"><title>' +
          xml(l.name) +
          '</title>',
      )
      if (
        !l.nodes?.length ||
        l.nodes.some(
          (n) =>
            n.radial ||
            n.mirror ||
            n.presetId >= 0 ||
            n.kind === 'erase' ||
            n.kind === 'gradient' ||
            n.kind === 'model' ||
            (n.kind === 'brush' && n.brush !== 0),
        )
      ) {
        out.push(image(l.c.toDataURL()))
      } else {
        if (l.base) out.push(image(l.base))
        for (const n of l.nodes) {
          const attr = ' fill="' + n.color + '" opacity="' + n.opacity / 100 + '"'
          if (n.kind === 'text')
            out.push(
              '<text x="' +
                n.pts[0][0] +
                '" y="' +
                n.pts[0][1] +
                '" text-anchor="middle" dominant-baseline="central" font-size="' +
                n.size +
                '" font-family="' +
                n.font +
                '"' +
                attr +
                '>' +
                xml(n.text) +
                '</text>',
            )
          if (n.kind === 'shape')
            out.push(
              '<path stroke-linecap="round" stroke-linejoin="round" fill="none" stroke="' +
                n.color +
                '" stroke-width="' +
                n.size +
                '" opacity="' +
                n.opacity / 100 +
                '" d="' +
                shapePath(n) +
                '"/>',
            )
          if (n.kind === 'brush') {
            const d = n.pts
              .map((p, i) => {
                const [x, y, r] = animatedPoint(n, p, i, 0),
                  a = 'a' + r + ' ' + r + ' 0 1 0 '
                return 'M' + (x - r) + ' ' + y + a + 2 * r + ' 0' + a + -2 * r + ' 0Z'
              })
              .join('')
            out.push('<path' + attr + ' d="' + d + '"/>')
          }
        }
      }
      out.push('</g>')
    }
  }
  return out.join('') + '</svg>'
}
function bitmap(w, h, tiff) {
  const pix = art.getContext('2d').getImageData(0, 0, w, h).data
  const offset = tiff ? 154 : 54
  const data = new Uint8Array(offset + pix.length),
    v = new DataView(data.buffer)
  const u16 = (i, n) => v.setUint16(i, n, true),
    u32 = (i, n) => v.setUint32(i, n, true)
  if (tiff) {
    data.set([73, 73, 42, 0, 8, 0, 0, 0])
    u16(8, 11)
    const tags = [
      [256, 4, w],
      [257, 4, h],
      [258, 3, 146, 4],
      [259, 3, 1],
      [262, 3, 2],
      [273, 4, offset],
      [277, 3, 4],
      [278, 4, h],
      [279, 4, pix.length],
      [284, 3, 1],
      [338, 3, 2],
    ]
    tags.forEach(([id, type, value, count = 1], i) => {
      const j = 10 + 12 * i
      u16(j, id)
      u16(j + 2, type)
      u32(j + 4, count)
      u32(j + 8, value)
    })
    for (let i = 146; i < 154; i += 2) u16(i, 8)
    data.set(pix, 154)
  } else {
    data.set([66, 77])
    u32(2, data.length)
    u32(10, 54)
    u32(14, 40)
    u32(18, w)
    u32(22, -h)
    u16(26, 1)
    u16(28, 32)
    u32(34, pix.length)
    for (let i = 0; i < pix.length; i += 4) {
      const a = pix[i + 3] / 255
      for (let j = 0; j < 3; j++) data[54 + i + j] = pix[i + 2 - j] * a + 255 * (1 - a)
      data[57 + i] = 255
    }
  }
  return data
}
async function pdf(w, h) {
  const page = canvas(),
    c = page.getContext('2d')
  c.fillStyle = 'white'
  c.fillRect(0, 0, w, h)
  c.drawImage(art, 0, 0)
  const jpeg = new Uint8Array(await (await raster(page, 'image/jpeg')).arrayBuffer())
  const parts = [],
    offsets = [0]
  let count = 0
  function write(x) {
    const b = typeof x === 'string' ? strToU8(x) : x
    parts.push(b)
    count += b.length
  }
  function obj(text, data) {
    const i = offsets.length
    offsets.push(count)
    write(i + ' 0 obj\n' + text)
    if (data) {
      write('\nstream\n')
      write(data)
      write('\nendstream')
    }
    write('\nendobj\n')
  }
  write('%PDF-1.4\n')
  obj('<< /Type /Catalog /Pages 2 0 R >>')
  obj('<< /Type /Pages /Kids [3 0 R] /Count 1 >>')
  obj(
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ' +
      w +
      ' ' +
      h +
      '] /Resources << /XObject << /Im 4 0 R >> >> /Contents 5 0 R >>',
  )
  obj(
    '<< /Type /XObject /Subtype /Image /Width ' +
      w +
      ' /Height ' +
      h +
      ' /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ' +
      jpeg.length +
      ' >>',
    jpeg,
  )
  const ops = 'q ' + w + ' 0 0 ' + h + ' 0 0 cm /Im Do Q'
  obj('<< /Length ' + ops.length + ' >>', ops)
  const start = count
  write('xref\n0 6\n0000000000 65535 f \n')
  for (const n of offsets.slice(1)) write(String(n).padStart(10, '0') + ' 00000 n \n')
  write('trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n' + start + '\n%%EOF\n')
  return new Blob(parts)
}
async function layered(w, h, format) {
  const layers = doc.layers.slice()
  if (doc.background) {
    const c = canvas(),
      g = c.getContext('2d')
    g.fillStyle = doc.background
    g.fillRect(0, 0, w, h)
    layers.unshift({ c, alpha: 1, visible: true, name: 'Fondo', mode: 'source-over' })
  }
  const children = [],
    ora = { mimetype: strToU8('image/openraster') },
    tags = []
  for (const [i, l] of layers.entries()) {
    const temp = canvas()
    drawScene(
      temp.getContext('2d'),
      [{ ...l, alpha: 1, visible: true, mode: 'source-over' }],
      w,
      h,
      null,
      { ...doc.scene, light: 0 },
      0,
      true,
    )
    const blendMode = l.mode === 'source-over' ? 'normal' : l.mode.replaceAll('-', ' ')
    if (format === 'psd')
      children.push({ name: l.name, canvas: temp, opacity: l.alpha, hidden: !l.visible, blendMode })
    else {
      const src = 'data/layer' + i + '.png'
      ora[src] = await bytes(temp)
      tags.unshift(
        '<layer name="' +
          xml(l.name) +
          '" src="' +
          src +
          '" x="0" y="0" opacity="' +
          l.alpha +
          '" composite-op="svg:' +
          (l.mode === 'source-over' ? 'src-over' : l.mode) +
          '" visibility="' +
          (l.visible ? 'visible' : 'hidden') +
          '"/>',
      )
    }
  }
  if (format === 'psd') return writePsd({ width: w, height: h, canvas: art, children })
  ora['mergedimage.png'] = await bytes(art)
  ora['stack.xml'] = strToU8(
    '<image w="' + w + '" h="' + h + '" version="0.0.3"><stack>' + tags.join('') + '</stack></image>',
  )
  return zipSync(ora, { level: 0 })
}
const crcTable = Array.from({ length: 256 }, (_, x) => {
  for (let j = 0; j < 8; j++) x = x & 1 ? 0xedb88320 ^ (x >>> 1) : x >>> 1
  return x
})
function chunk(type, data) {
  const buf = new Uint8Array(12 + data.length),
    v = new DataView(buf.buffer)
  v.setUint32(0, data.length)
  buf.set(strToU8(type), 4)
  buf.set(data, 8)
  let crc = -1
  for (let i = 4; i < buf.length - 4; i++) crc = crcTable[(crc ^ buf[i]) & 255] ^ (crc >>> 8)
  v.setUint32(8 + data.length, ~crc)
  return buf
}
function words(...fields) {
  const a = new Uint8Array(fields.length * 4)
  fields.forEach((v, i) => new DataView(a.buffer).setUint32(i * 4, v))
  return a
}
async function frames(plan, w, h, fmt, notify) {
  const parts = [
    Uint8Array.of(137, 80, 78, 71, 13, 10, 26, 10),
    chunk('IHDR', Uint8Array.of(...words(w, h), 8, 6, 0, 0, 0)),
    chunk('acTL', words(plan.length, 0)),
  ]
  let count = 0,
    total = 0
  const files = {}
  for (const [i, item] of plan.entries()) {
    notify(fmt.toUpperCase() + ' ' + (i + 1) + ' / ' + plan.length)
    const c = await compose(item.frame, w, h, false, item.t)
    if (fmt === 'zip') {
      const buf = await bytes(c)
      files[String(i + 1).padStart(4, '0') + '.png'] = buf
      total += buf.length
    } else {
      const control = new Uint8Array(26)
      control.set(words(count++, w, h))
      const v = new DataView(control.buffer)
      v.setUint16(20, Math.round(item.delay * doc.fps))
      v.setUint16(22, doc.fps)
      parts.push(chunk('fcTL', control))
      const pixels = c.getContext('2d').getImageData(0, 0, w, h).data,
        raw = new Uint8Array(h * (4 * w + 1))
      for (let y = 0; y < h; y++)
        raw.set(pixels.subarray(y * w * 4, (y + 1) * w * 4), y * (w * 4 + 1) + 1)
      const data = zlibSync(raw, { level: 4 })
      if (!i) parts.push(chunk('IDAT', data))
      else {
        const d = new Uint8Array(4 + data.length)
        d.set(words(count++))
        d.set(data, 4)
        parts.push(chunk('fdAT', d))
      }
      total += data.length
    }
    if (total > 96000000) throw Error('Secuencia demasiado grande. Reduce la duración.')
    await new Promise((r) => setTimeout(r, 0))
  }
  if (fmt === 'zip') {
    files['tiempos.json'] = strToU8(JSON.stringify(plan.map((f) => f.delay)))
    return zipSync(files, { level: 0 })
  }
  return new Blob([...parts, chunk('IEND', new Uint8Array())])
}
async function decodeAudio() {
  const ctx = new AudioContext({ sampleRate: 48000 })
  try {
    const buf = Uint8Array.from(atob(doc.audio.split(',')[1]), (c) => c.charCodeAt(0))
    return await ctx.decodeAudioData(buf.buffer)
  } finally {
    await ctx.close()
  }
}
async function media(plan, w, h, fmt, notify) {
  const format = new formats[fmt](),
    target = new BufferTarget(),
    out = new Output({ format, target })
  const el = canvas(w, h),
    ctx = el.getContext('2d')
  let v, a, sound
  if (video.includes(fmt)) {
    const candidates = ['avc', 'vp9', 'vp8', 'av1', 'hevc'].filter((x) =>
      format.getSupportedVideoCodecs().includes(x),
    )
    const codec = await getFirstEncodableVideoCodec(candidates, {
      width: w,
      height: h,
      frameRate: doc.fps,
    })
    if (!codec)
      throw Error(fmt.toUpperCase() + ' no disponible en este dispositivo. Prueba WebM o APNG.')
    v = new CanvasSource(el, { codec, bitrate: Math.max(500000, w * h * 4) })
    out.addVideoTrack(v)
  }
  if (doc.audio) {
    audioCodecs()
    sound = await decodeAudio()
    if (v) {
      const duration = plan.at(-1).seconds + plan.at(-1).delay
      const length = Math.min(sound.length, Math.max(1, Math.round(duration * sound.sampleRate)))
      const clipped = new AudioBuffer({
        numberOfChannels: sound.numberOfChannels,
        length,
        sampleRate: sound.sampleRate,
      })
      for (let i = 0; i < sound.numberOfChannels; i++)
        clipped.copyToChannel(sound.getChannelData(i).subarray(0, length), i)
      sound = clipped
    }
    const codecs = ['aac', 'opus', 'mp3', 'flac', 'pcm-s16', 'pcm-s16be'].filter((x) =>
      format.getSupportedAudioCodecs().includes(x),
    )
    const codec = await getFirstEncodableAudioCodec(codecs, {
      sampleRate: sound.sampleRate,
      numberOfChannels: sound.numberOfChannels,
    })
    if (!codec) throw Error('Códec de audio no disponible. Prueba WAV o WebM.')
    a = new AudioBufferSource({ codec, ...(codec.startsWith('pcm') ? {} : { bitrate: 128000 }) })
    out.addAudioTrack(a)
  }
  if (!a && !v) throw Error('Falta el audio')
  await out.start()
  try {
    const record = async () => {
      if (!v) return
      for (const [i, item] of plan.entries()) {
        notify(fmt.toUpperCase() + ' ' + (i + 1) + ' / ' + plan.length)
        const layer = await compose(item.frame, w, h, false, item.t)
        ctx.fillStyle = doc.background || 'white'
        ctx.fillRect(0, 0, w, h)
        ctx.drawImage(layer, 0, 0)
        await v.add(item.seconds, item.delay)
      }
      v.close()
    }
    await Promise.all([record(), a ? a.add(sound).then(() => a.close()) : null])
    await out.finalize()
    return new Blob([target.buffer], { type: format.mimeType })
  } catch (e) {
    await out.cancel().catch(() => {})
    throw e
  }
}
export async function produce(fmt, notify) {
  storeFrame()
  doc.busy = true
  try {
    const { width: w, height: h } = art
    const ratio = Math.min(1, 1080 / Math.max(w, h)),
      W = Math.max(2, Math.round((w * ratio) / 2) * 2),
      H = Math.max(2, Math.round((h * ratio) / 2) * 2)
    if (Object.hasOwn(formats, fmt)) return await media(sequence(), W, H, fmt, notify)
    let data
    if (fmt === 'webp') return await raster(art, 'image/webp')
    if (fmt === 'png2') {
      if (w * h > 4200000) throw Error('El resultado supera 16,8 megapíxeles')
      const c = canvas(w * 2, h * 2),
        g = c.getContext('2d')
      g.scale(2, 2)
      drawScene(g, doc.layers, w, h, doc.background, doc.scene, 0, true)
      return await raster(c)
    }
    if (fmt === 'obj') data = objFile(doc.layers[doc.index])
    if (fmt === 'svg') data = svg(w, h)
    if (fmt === 'pdf') data = await pdf(w, h)
    if (fmt === 'bmp' || fmt === 'tiff') data = bitmap(w, h, fmt === 'tiff')
    if (fmt === 'psd' || fmt === 'ora') data = await layered(w, h, fmt)
    if (fmt === 'apng' || fmt === 'zip')
      data = await frames(sequence(), Math.round(w * ratio), Math.round(h * ratio), fmt, notify)
    if (!data) throw Error('Formato desconocido')
    return new Blob([data], { type: mime[fmt] })
  } finally {
    doc.busy = false
    schedule()
  }
}

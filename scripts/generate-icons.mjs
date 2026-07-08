// สร้างไอคอน PWA (PNG) แบบไม่ต้องพึ่ง dependency ภายนอก
// วาดพิกเซลเองแล้ว encode เป็น PNG ด้วย zlib ของ node
import { deflateSync } from 'node:zlib'
import { writeFileSync, mkdirSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'

const root = join(dirname(fileURLToPath(import.meta.url)), '..')

const CRC_TABLE = Array.from({ length: 256 }, (_, n) => {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  return c >>> 0
})

function crc32(buf) {
  let c = 0xffffffff
  for (const byte of buf) c = CRC_TABLE[(c ^ byte) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}

function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type, 'ascii'), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}

function encodePng(size, pixelAt) {
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(size, 0)
  ihdr.writeUInt32BE(size, 4)
  ihdr[8] = 8 // bit depth
  ihdr[9] = 6 // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1))
  let offset = 0
  for (let y = 0; y < size; y++) {
    raw[offset++] = 0 // filter: none
    for (let x = 0; x < size; x++) {
      const [r, g, b, a] = pixelAt(x, y)
      raw[offset++] = r
      raw[offset++] = g
      raw[offset++] = b
      raw[offset++] = a
    }
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', deflateSync(raw)),
    chunk('IEND', Buffer.alloc(0)),
  ])
}

const EMERALD = [5, 150, 105, 255]
const WHITE = [255, 255, 255, 255]

// วาดเหรียญ: พื้นเขียว + วงแหวนขาว + แท่งตั้งตรงกลาง (สื่อสัญลักษณ์เงิน ฿)
function makeIcon(size) {
  const cx = size / 2
  const cy = size / 2
  const rOuter = size * 0.34
  const rInner = size * 0.27
  const barW = size * 0.045
  const barH = size * 0.44

  return encodePng(size, (x, y) => {
    const dx = x - cx + 0.5
    const dy = y - cy + 0.5
    const dist = Math.sqrt(dx * dx + dy * dy)
    const inRing = dist <= rOuter && dist >= rInner
    const inBar = Math.abs(dx) <= barW && Math.abs(dy) <= barH / 2
    return inRing || inBar ? WHITE : EMERALD
  })
}

mkdirSync(join(root, 'public'), { recursive: true })
for (const size of [192, 512]) {
  const file = join(root, 'public', `pwa-${size}x${size}.png`)
  writeFileSync(file, makeIcon(size))
  console.log('created', file)
}

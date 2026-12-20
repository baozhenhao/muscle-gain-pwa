import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

const PUBLIC_DIR = path.resolve(process.cwd(), 'public');
fs.mkdirSync(PUBLIC_DIR, { recursive: true });

// Precompute CRC32 table
const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n++) {
  let c = n;
  for (let k = 0; k < 8; k++) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = crcTable[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, 'ascii');
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function writePng(filePath, width, height, rgba) {
  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    raw[y * (stride + 1)] = 0;
    rgba.copy(raw, y * (stride + 1) + 1, y * stride, (y + 1) * stride);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0;
  ihdr[11] = 0;
  ihdr[12] = 0;

  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const png = Buffer.concat([
    sig,
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
  fs.writeFileSync(filePath, png);
}

function sdRoundedBox(px, py, cx, cy, hw, hh, r) {
  const dx = Math.abs(px - cx) - hw + r;
  const dy = Math.abs(py - cy) - hh + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function sdSegment(px, py, ax, ay, bx, by) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h);
}

function blend(dst, idx, r, g, b, a) {
  if (a <= 0) return;
  const alpha = Math.min(1, a);
  const inv = 1 - alpha;
  dst[idx] = Math.round(r * alpha + dst[idx] * inv);
  dst[idx + 1] = Math.round(g * alpha + dst[idx + 1] * inv);
  dst[idx + 2] = Math.round(b * alpha + dst[idx + 2] * inv);
  dst[idx + 3] = 255;
}

function renderIcon(size, maskable = false) {
  const buf = Buffer.alloc(size * size * 4);
  const s = size;
  const aa = 1.5;

  for (let y = 0; y < s; y++) {
    for (let x = 0; x < s; x++) {
      const idx = (y * s + x) * 4;
      const nx = x / s;
      const ny = y / s;

      // Rich emerald -> teal vertical-diagonal gradient background
      const t = Math.max(0, Math.min(1, 0.2 * nx + 0.85 * ny));
      const bgR = Math.round(5 + (13 - 5) * t);
      const bgG = Math.round(150 + (116 - 150) * t);
      const bgB = Math.round(105 + (110 - 105) * t);

      if (maskable) {
        buf[idx] = bgR;
        buf[idx + 1] = bgG;
        buf[idx + 2] = bgB;
        buf[idx + 3] = 255;
      } else {
        const bgDist = sdRoundedBox(x + 0.5, y + 0.5, s / 2, s / 2, s * 0.5, s * 0.5, s * 0.22);
        const bgAlpha = Math.max(0, Math.min(1, 0.5 - bgDist / aa));
        buf[idx] = bgR;
        buf[idx + 1] = bgG;
        buf[idx + 2] = bgB;
        buf[idx + 3] = Math.round(bgAlpha * 255);
        if (buf[idx + 3] === 0) continue;
      }

      // Soft highlight glow top-left
      const glow = Math.max(0, 1 - Math.hypot(nx - 0.25, ny - 0.18) * 1.6);
      if (glow > 0) {
        blend(buf, idx, 110, 231, 183, glow * 0.22);
      }

      // Scale emblem slightly smaller for maskable safe zone
      const sc = maskable ? 0.72 : 0.88;
      const cx = s * 0.5;
      const cy = s * 0.5;
      const px = (x + 0.5 - cx) / (s * sc) + 0.5;
      const py = (y + 0.5 - cy) / (s * sc) + 0.5;

      // Draw crisp upward trend sparkline above dumbbell (symbolizing weight gain)
      const p1 = sdSegment(px, py, 0.26, 0.36, 0.42, 0.30);
      const p2 = sdSegment(px, py, 0.42, 0.30, 0.54, 0.33);
      const p3 = sdSegment(px, py, 0.54, 0.33, 0.72, 0.18);
      const ah1 = sdSegment(px, py, 0.72, 0.18, 0.62, 0.19);
      const ah2 = sdSegment(px, py, 0.72, 0.18, 0.70, 0.28);
      const lineDist = Math.min(p1, p2, p3, ah1, ah2) - 0.026;
      const lineAlpha = Math.max(0, Math.min(1, 0.5 - (lineDist * s * sc) / aa));
      blend(buf, idx, 253, 230, 138, lineAlpha);

      // Draw minimalist dumbbell centered slightly lower
      const dy = 0.62;
      const bar = sdRoundedBox(px, py, 0.5, dy, 0.26, 0.032, 0.016);
      const lOuter = sdRoundedBox(px, py, 0.22, dy, 0.042, 0.125, 0.022);
      const lInner = sdRoundedBox(px, py, 0.31, dy, 0.034, 0.095, 0.018);
      const rInner = sdRoundedBox(px, py, 0.69, dy, 0.034, 0.095, 0.018);
      const rOuter = sdRoundedBox(px, py, 0.78, dy, 0.042, 0.125, 0.022);
      const dDist = Math.min(bar, lOuter, lInner, rInner, rOuter);
      const dAlpha = Math.max(0, Math.min(1, 0.5 - (dDist * s * sc) / aa));
      blend(buf, idx, 255, 255, 255, dAlpha);
    }
  }
  return buf;
}

writePng(path.join(PUBLIC_DIR, 'pwa-192x192.png'), 192, 192, renderIcon(192, false));
writePng(path.join(PUBLIC_DIR, 'pwa-512x512.png'), 512, 512, renderIcon(512, false));
writePng(path.join(PUBLIC_DIR, 'pwa-maskable-512x512.png'), 512, 512, renderIcon(512, true));
writePng(path.join(PUBLIC_DIR, 'apple-touch-icon.png'), 180, 180, renderIcon(180, true));

console.log('Generated PWA icons in', PUBLIC_DIR);

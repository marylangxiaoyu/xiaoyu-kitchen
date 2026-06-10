// 生成「小雨厨房」图标：戴厨师帽的可爱小雨滴（无依赖，纯 node）
// 用法：node make-icons.js
const zlib = require('zlib');
const fs = require('fs');
const path = require('path');

/* ---------- PNG 编码 ---------- */
const crcTable = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
function crc32(buf) {
  let c = 0xffffffff;
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}
function chunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length);
  const body = Buffer.concat([Buffer.from(type), data]);
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(body));
  return Buffer.concat([len, body, crc]);
}
function encodePNG(rgba, w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; // 8-bit RGBA
  const raw = Buffer.alloc((w * 4 + 1) * h);
  for (let y = 0; y < h; y++) {
    raw[y * (w * 4 + 1)] = 0;
    rgba.copy(raw, y * (w * 4 + 1) + 1, y * w * 4, (y + 1) * w * 4);
  }
  return Buffer.concat([
    Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
    chunk('IHDR', ihdr),
    chunk('IDAT', zlib.deflateSync(raw, { level: 9 })),
    chunk('IEND', Buffer.alloc(0)),
  ]);
}

/* ---------- 几何 ---------- */
const hex = s => [parseInt(s.slice(1, 3), 16), parseInt(s.slice(3, 5), 16), parseInt(s.slice(5, 7), 16)];
const circle = (cx, cy, r) => (x, y) => (x - cx) ** 2 + (y - cy) ** 2 <= r * r;
const ellipse = (cx, cy, rx, ry, deg = 0) => {
  const a = -deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  return (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = dx * cos - dy * sin, v = dx * sin + dy * cos;
    return (u / rx) ** 2 + (v / ry) ** 2 <= 1;
  };
};
const rrect = (cx, cy, w, h, r, deg = 0) => {
  const a = -deg * Math.PI / 180, cos = Math.cos(a), sin = Math.sin(a);
  return (x, y) => {
    const dx = x - cx, dy = y - cy;
    const u = Math.abs(dx * cos - dy * sin), v = Math.abs(dx * sin + dy * cos);
    const qx = u - (w / 2 - r), qy = v - (h / 2 - r);
    if (u > w / 2 || v > h / 2) return false;
    if (qx <= 0 || qy <= 0) return true;
    return qx * qx + qy * qy <= r * r;
  };
};
const sparkle = (cx, cy, s) => (x, y) => {
  const t = Math.sqrt(Math.abs(x - cx)) + Math.sqrt(Math.abs(y - cy));
  return t * t <= s;
};

/* 雨滴：圆身 + 向右上翘的尖儿 */
const TIP = { x: 0.555, y: 0.135 }, BODY = { cx: 0.5, cy: 0.60, r: 0.27 };
function drop(x, y) {
  if (circle(BODY.cx, BODY.cy, BODY.r)(x, y)) return true;
  if (y < TIP.y || y > BODY.cy) return false;
  const t = (y - TIP.y) / (BODY.cy - TIP.y);          // 0=尖端 1=圆心
  const cxLine = TIP.x + (BODY.cx - TIP.x) * t * t * (3 - 2 * t); // 中线从尖端弯回圆心
  const halfw = BODY.r * Math.pow(t, 1.5) * 0.98;
  return Math.abs(x - cxLine) <= halfw;
}

/* ---------- 图层（从底到顶） ---------- */
const HAT = -18; // 帽子倾角
const layers = [
  { test: sparkle(0.155, 0.30, 0.040), color: hex('#fbbf24') },
  { test: sparkle(0.85, 0.50, 0.028), color: hex('#fbbf24') },
  { test: sparkle(0.80, 0.17, 0.030), color: hex('#fcd34d') },
  { test: drop, color: hex('#4da8f7') },
  { test: (x, y) => drop(x, y) && !circle(0.5, 0.555, 0.282)(x, y) && y > 0.6, color: hex('#2e8fe3') },
  { test: ellipse(0.395, 0.485, 0.040, 0.066, -24), color: hex('#8fcbfb') },
  { test: ellipse(0.372, 0.652, 0.034, 0.022), color: hex('#fda4af') },
  { test: ellipse(0.628, 0.652, 0.034, 0.022), color: hex('#fda4af') },
  { test: circle(0.425, 0.563, 0.052), color: hex('#ffffff') },
  { test: circle(0.575, 0.563, 0.052), color: hex('#ffffff') },
  { test: circle(0.433, 0.570, 0.026), color: hex('#243a5e') },
  { test: circle(0.567, 0.570, 0.026), color: hex('#243a5e') },
  { test: circle(0.424, 0.561, 0.010), color: hex('#ffffff') },
  { test: circle(0.558, 0.561, 0.010), color: hex('#ffffff') },
  { test: (x, y) => circle(0.5, 0.652, 0.042)(x, y) && y > 0.652, color: hex('#1f3550') },
  { test: (x, y) => ellipse(0.5, 0.688, 0.024, 0.013)(x, y) && y > 0.655, color: hex('#fb7185') },
  // 厨师帽（带一点阴影）
  { test: rrect(0.395, 0.355, 0.31, 0.075, 0.03, HAT), color: hex('#cbd5e1') },
  { test: circle(0.29, 0.288, 0.075), color: hex('#e2e8f0') },
  { test: circle(0.395, 0.252, 0.097), color: hex('#e2e8f0') },
  { test: circle(0.50, 0.288, 0.075), color: hex('#e2e8f0') },
  { test: rrect(0.39, 0.345, 0.31, 0.075, 0.03, HAT), color: hex('#ffffff') },
  { test: circle(0.285, 0.278, 0.075), color: hex('#ffffff') },
  { test: circle(0.39, 0.242, 0.097), color: hex('#ffffff') },
  { test: circle(0.495, 0.278, 0.075), color: hex('#ffffff') },
  // 乙木小绿叶
  { test: ellipse(0.475, 0.165, 0.052, 0.027, -35), color: hex('#4ade80') },
  { test: ellipse(0.475, 0.165, 0.046, 0.006, -35), color: hex('#22c55e') },
];

const bgTop = hex('#e0f2fe'), bgBot = hex('#93c5fd');

function colorAt(x, y) {
  let c = null;
  for (const L of layers) if (L.test(x, y)) c = L.color;
  if (c) return c;
  return [0, 1, 2].map(i => Math.round(bgTop[i] + (bgBot[i] - bgTop[i]) * y));
}

function render(size, ss = 3) {
  const buf = Buffer.alloc(size * size * 4);
  for (let py = 0; py < size; py++) {
    for (let px = 0; px < size; px++) {
      let r = 0, g = 0, b = 0;
      for (let sy = 0; sy < ss; sy++) {
        for (let sx = 0; sx < ss; sx++) {
          const c = colorAt((px + (sx + 0.5) / ss) / size, (py + (sy + 0.5) / ss) / size);
          r += c[0]; g += c[1]; b += c[2];
        }
      }
      const n = ss * ss, i = (py * size + px) * 4;
      buf[i] = Math.round(r / n); buf[i + 1] = Math.round(g / n);
      buf[i + 2] = Math.round(b / n); buf[i + 3] = 255;
    }
  }
  return encodePNG(buf, size, size);
}

const outDir = path.join(__dirname, 'icons');
fs.mkdirSync(outDir, { recursive: true });
for (const size of [1024, 512, 192, 180]) {
  fs.writeFileSync(path.join(outDir, `icon-${size}.png`), render(size, size >= 512 ? 2 : 4));
  console.log(`icon-${size}.png ✓`);
}

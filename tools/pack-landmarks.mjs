import sharp from 'sharp';

const { data, info } = await sharp('art/landmarks.png')
  .ensureAlpha()
  .raw()
  .toBuffer({ resolveWithObject: true });

const W = info.width;
const H = info.height;
const cornerAlpha = data[3];
const cornerRGB = [data[0], data[1], data[2]];
console.log('Corner pixel:', cornerRGB, 'alpha:', cornerAlpha);

const out = Buffer.from(data);
if (cornerAlpha > 200 && cornerRGB[0] > 235 && cornerRGB[1] > 235 && cornerRGB[2] > 235) {
  const visited = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let head = 0;
  let tail = 0;
  const isBg = (idx) => {
    const p = idx * 4;
    const r = out[p], g = out[p + 1], b = out[p + 2], a = out[p + 3];
    if (a < 20) return true;
    const lum = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    return lum > 236 && sat < 22;
  };
  const seed = (x, y) => {
    const idx = y * W + x;
    if (!visited[idx] && isBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };
  for (let x = 0; x < W; x++) {
    seed(x, 0);
    seed(x, H - 1);
    seed(x, 511);
    seed(x, 512);
  }
  for (let y = 0; y < H; y++) {
    seed(0, y);
    seed(W - 1, y);
    seed(511, y);
    seed(512, y);
  }
  while (head < tail) {
    const idx = queue[head++];
    out[idx * 4 + 3] = 0;
    const x = idx % W;
    const y = (idx / W) | 0;
    if (x > 0) { const n = idx - 1; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
    if (x < W - 1) { const n = idx + 1; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
    if (y > 0) { const n = idx - W; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
    if (y < H - 1) { const n = idx + W; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
  }
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = y * W + x;
      const p = idx * 4;
      if (out[p + 3] === 0) continue;
      const lum = (out[p] + out[p + 1] + out[p + 2]) / 3;
      const sat = Math.max(out[p], out[p + 1], out[p + 2]) - Math.min(out[p], out[p + 1], out[p + 2]);
      if (lum > 195 && sat < 38) {
        if (
          out[(idx - 1) * 4 + 3] === 0 ||
          out[(idx + 1) * 4 + 3] === 0 ||
          out[(idx - W) * 4 + 3] === 0 ||
          out[(idx + W) * 4 + 3] === 0
        ) {
          out[p + 3] = Math.max(0, Math.round((255 - lum) * 3));
        }
      }
    }
  }
  console.log('Keyed exterior white pixels:', tail);
}

const halfW = Math.floor(W / 2);
const halfH = Math.floor(H / 2);
const layers = [];
for (let i = 0; i < 4; i++) {
  const qx = (i % 2) * halfW;
  const qy = Math.floor(i / 2) * halfH;
  const quad = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
    .extract({ left: qx, top: qy, width: halfW, height: halfH })
    .png()
    .toBuffer();
  const cellBuf = await sharp(quad)
    .trim({ threshold: 10 })
    .resize(364, 364, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();
  layers.push({ input: cellBuf, left: (i % 2) * 384 + 10, top: Math.floor(i / 2) * 384 + 10 });
}

await sharp({ create: { width: 768, height: 768, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
  .composite(layers)
  .webp({ quality: 94 })
  .toFile('public/landmarks.webp');

console.log('Packed public/landmarks.webp (768x768) cleanly!');

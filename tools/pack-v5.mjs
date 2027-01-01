import sharp from 'sharp';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { copyFileSync } from 'node:fs';

const SRC = 'C:/Users/Josh H-T/.gemini/antigravity/brain/a3c67ca6-21db-4849-8c4f-f756b0d58efa/';
copyFileSync(SRC + 'mars_turrets_sprite_sheet_3x1_1798806628634.jpg', 'art/arsenal-v5a.jpg');
copyFileSync(SRC + 'mars_turrets_sheet_3x1_1798806630420.jpg', 'art/arsenal-v5b.jpg');
copyFileSync(SRC + 'mars2089_road_traps_sheet_1798806629234.jpg', 'art/traps-v5.jpg');
copyFileSync(SRC + 'olympus_sanctum_bg_v3_1798806686453.jpg', 'art/sanctum-open.jpg');

async function keyAndSlice(file, names, cols) {
  const { data, info } = await sharp(file)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const W = info.width;
  const H = info.height;
  const out = Buffer.from(data);
  const visited = new Uint8Array(W * H);
  const queue = new Int32Array(W * H);
  let head = 0, tail = 0;

  const isBg = (idx) => {
    const p = idx * 4;
    const r = out[p], g = out[p + 1], b = out[p + 2], a = out[p + 3];
    if (a < 20) return true;
    const lum = (r + g + b) / 3;
    const sat = Math.max(r, g, b) - Math.min(r, g, b);
    return lum > 230 && sat < 26;
  };
  const seed = (x, y) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const idx = y * W + x;
    if (!visited[idx] && isBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < W; x++) {
    seed(x, 0);
    seed(x, H - 1);
  }
  for (let y = 0; y < H; y++) {
    seed(0, y);
    seed(W - 1, y);
  }
  // Seed interior vertical divider seams between columns so disconnected pockets clear too.
  for (let c = 1; c < cols; c++) {
    const sx = Math.floor((W * c) / cols);
    for (let y = 0; y < H; y++) {
      seed(sx, y);
      seed(sx - 1, y);
      seed(sx + 1, y);
    }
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

  // Soft fringe feathering along dark ink edges to avoid white JPEG halos.
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = y * W + x;
      const p = idx * 4;
      if (out[p + 3] === 0) continue;
      const lum = (out[p] + out[p + 1] + out[p + 2]) / 3;
      const sat = Math.max(out[p], out[p + 1], out[p + 2]) - Math.min(out[p], out[p + 1], out[p + 2]);
      if (lum > 188 && sat < 36) {
        if (
          out[(idx - 1) * 4 + 3] === 0 ||
          out[(idx + 1) * 4 + 3] === 0 ||
          out[(idx - W) * 4 + 3] === 0 ||
          out[(idx + W) * 4 + 3] === 0
        ) {
          out[p + 3] = Math.max(0, Math.round((250 - lum) * 3));
        }
      }
    }
  }

  // Detect exact vertical whitespace gaps separating sprites instead of naive equal thirds.
  const colInk = new Int32Array(W);
  for (let x = 0; x < W; x++) {
    let count = 0;
    for (let y = 0; y < H; y++) if (out[(y * W + x) * 4 + 3] > 20) count++;
    colInk[x] = count;
  }
  const cuts = [0];
  for (let c = 1; c < cols; c++) {
    const expected = Math.floor((W * c) / cols);
    const lo = Math.max(1, expected - Math.floor(W * 0.14));
    const hi = Math.min(W - 2, expected + Math.floor(W * 0.14));
    let bestX = expected, bestVal = Infinity;
    for (let x = lo; x <= hi; x++) {
      if (colInk[x] < bestVal) { bestVal = colInk[x]; bestX = x; }
    }
    // Walk to center of the clear white gap around bestX.
    if (bestVal === 0) {
      let l = bestX, r = bestX;
      while (l > lo && colInk[l - 1] === 0) l--;
      while (r < hi && colInk[r + 1] === 0) r++;
      bestX = Math.floor((l + r) / 2);
    }
    cuts.push(bestX);
  }
  cuts.push(W);

  for (let i = 0; i < cols; i++) {
    const rawSlice = await sharp(out, { raw: { width: W, height: H, channels: 4 } })
      .extract({ left: cuts[i], top: 0, width: cuts[i + 1] - cuts[i], height: H })
      .png()
      .toBuffer();

    await sharp(rawSlice)
      .trim({ threshold: 12 })
      .resize(272, 272, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .extend({ top: 14, bottom: 14, left: 14, right: 14, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 94 })
      .toFile('public/' + names[i] + '.webp');

    console.log('Packed public/' + names[i] + '.webp');
  }
}

await keyAndSlice('art/arsenal-v5a.jpg', ['a14', 'a15', 'a16'], 3);
await keyAndSlice('art/arsenal-v5b.jpg', ['a17', 'a18', 'a19'], 3);
await keyAndSlice('art/traps-v5.jpg', ['d6', 'd7'], 2);

// Pack Olympus Sanctum open battlefield (1672x941).
await sharp('art/sanctum-open.jpg')
  .resize(1672, 941, { fit: 'cover' })
  .webp({ quality: 92 })
  .toFile('public/sanctum-open.webp');
console.log('Packed public/sanctum-open.webp');

// Composite hand-inked gilded-obsidian classic road directly along missions[3].path.
const openBuf = await sharp('public/sanctum-open.webp').png().toBuffer();
const bg = await loadImage(openBuf);
const canvas = createCanvas(1672, 941);
const c = canvas.getContext('2d');
c.drawImage(bg, 0, 0, 1672, 941);
c.lineCap = 'round';
c.lineJoin = 'round';

const pts = [[-40,520],[280,520],[280,235],[670,235],[670,695],[1080,695],[1080,275],[1540,275]];
const tracePath = () => {
  c.beginPath();
  c.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    const prev = pts[i - 1], cur = pts[i], next = pts[i + 1];
    if (next) c.arcTo(cur[0], cur[1], next[0], next[1], 44);
    else c.lineTo(cur[0], cur[1]);
  }
};

// Outer drop shadow & carved gold-obsidian road tiers matching Olympus Sanctum.
c.save(); c.translate(0, 7); tracePath(); c.strokeStyle = 'rgba(20,8,6,0.48)'; c.lineWidth = 114; c.stroke(); c.restore();
tracePath(); c.strokeStyle = '#2d1a14'; c.lineWidth = 108; c.stroke();
tracePath(); c.strokeStyle = '#6f4222'; c.lineWidth = 98; c.stroke();
tracePath(); c.strokeStyle = '#d49a3a'; c.lineWidth = 88; c.stroke();
tracePath(); c.strokeStyle = '#f8e096'; c.lineWidth = 82; c.stroke();
tracePath(); c.strokeStyle = '#73503b'; c.lineWidth = 76; c.stroke();
tracePath(); c.strokeStyle = '#c48d5f'; c.lineWidth = 70; c.stroke();
// Subtle golden center conduit dashed seam.
c.save(); c.setLineDash([28, 22]); tracePath(); c.strokeStyle = 'rgba(255,222,126,0.52)'; c.lineWidth = 5; c.stroke(); c.restore();

// Stone seam cross-bars along straight segments.
for (let i = 1; i < pts.length; i++) {
  const [x1, y1] = pts[i - 1], [x2, y2] = pts[i];
  const len = Math.hypot(x2 - x1, y2 - y1);
  const dx = (x2 - x1) / len, dy = (y2 - y1) / len;
  for (let d = 64; d < len - 44; d += 72) {
    const px = x1 + dx * d, py = y1 + dy * d;
    c.beginPath();
    c.moveTo(px - dy * 34, py + dx * 34);
    c.lineTo(px + dy * 34, py - dx * 34);
    c.strokeStyle = 'rgba(46,24,18,0.28)';
    c.lineWidth = 3;
    c.stroke();
  }
}

await sharp(canvas.toBuffer('image/png'))
  .webp({ quality: 92 })
  .toFile('public/sanctum.webp');
console.log('Packed public/sanctum.webp');

import sharp from 'sharp';
import { copyFileSync } from 'node:fs';

const SRC = 'C:/Users/Josh H-T/.gemini/antigravity/brain/a3c67ca6-21db-4849-8c4f-f756b0d58efa/';
copyFileSync(SRC + 'mars_2089_demon_spritesheet_v2_1798808082953.jpg', 'art/demons-v6a.jpg');
copyFileSync(SRC + 'mars2089_demon_sprites_void_leech_plague_butcher_v2_1798808077282.jpg', 'art/demons-v6b.jpg');
copyFileSync(SRC + 'apex_boss_demons_3x1_1798808065895.jpg', 'art/bosses-v6.jpg');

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
    return lum > 232 && sat < 24;
  };
  const seed = (x, y) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const idx = y * W + x;
    if (!visited[idx] && isBg(idx)) {
      visited[idx] = 1;
      queue[tail++] = idx;
    }
  };

  for (let x = 0; x < W; x++) { seed(x, 0); seed(x, H - 1); }
  for (let y = 0; y < H; y++) { seed(0, y); seed(W - 1, y); }
  for (let c = 1; c < cols; c++) {
    const sx = Math.floor((W * c) / cols);
    for (let y = 0; y < H; y++) { seed(sx, y); seed(sx - 1, y); seed(sx + 1, y); }
  }

  while (head < tail) {
    const idx = queue[head++];
    out[idx * 4 + 3] = 0;
    const x = idx % W, y = (idx / W) | 0;
    if (x > 0) { const n = idx - 1; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
    if (x < W - 1) { const n = idx + 1; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
    if (y > 0) { const n = idx - W; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
    if (y < H - 1) { const n = idx + W; if (!visited[n] && isBg(n)) { visited[n] = 1; queue[tail++] = n; } }
  }

  // Soft fringe feathering along dark ink edges.
  for (let y = 1; y < H - 1; y++) {
    for (let x = 1; x < W - 1; x++) {
      const idx = y * W + x, p = idx * 4;
      if (out[p + 3] === 0) continue;
      const lum = (out[p] + out[p + 1] + out[p + 2]) / 3;
      const sat = Math.max(out[p], out[p + 1], out[p + 2]) - Math.min(out[p], out[p + 1], out[p + 2]);
      if (lum > 188 && sat < 36) {
        if (out[(idx - 1) * 4 + 3] === 0 || out[(idx + 1) * 4 + 3] === 0 || out[(idx - W) * 4 + 3] === 0 || out[(idx + W) * 4 + 3] === 0) {
          out[p + 3] = Math.max(0, Math.round((250 - lum) * 3));
        }
      }
    }
  }

  // Connected-component labeling (8-connectivity) so interlocking claws/wings never cross-slice!
  const labels = new Int32Array(W * H);
  const comps = [];
  let nextLabel = 1;
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const start = y * W + x;
      if (out[start * 4 + 3] <= 20 || labels[start] !== 0) continue;
      const id = nextLabel++;
      let h = 0, t = 0, sumX = 0, sumY = 0;
      let minX = x, maxX = x, minY = y, maxY = y;
      queue[t++] = start;
      labels[start] = id;
      while (h < t) {
        const idx = queue[h++];
        const cx = idx % W, cy = (idx / W) | 0;
        sumX += cx; sumY += cy;
        if (cx < minX) minX = cx; if (cx > maxX) maxX = cx;
        if (cy < minY) minY = cy; if (cy > maxY) maxY = cy;
        for (let dy = -1; dy <= 1; dy++) {
          const ny = cy + dy;
          if (ny < 0 || ny >= H) continue;
          for (let dx = -1; dx <= 1; dx++) {
            if (!dx && !dy) continue;
            const nx = cx + dx;
            if (nx < 0 || nx >= W) continue;
            const n = ny * W + nx;
            if (out[n * 4 + 3] > 20 && labels[n] === 0) {
              labels[n] = id;
              queue[t++] = n;
            }
          }
        }
      }
      comps.push({ id, count: t, cx: sumX / t, cy: sumY / t, minX, maxX, minY, maxY });
    }
  }

  // Top `cols` largest components are the main creature bodies, ordered left-to-right.
  const mainBodies = comps.slice().sort((a, b) => b.count - a.count).slice(0, cols).sort((a, b) => a.cx - b.cx);
  const assign = new Int32Array(nextLabel).fill(-1);
  for (let i = 0; i < mainBodies.length; i++) assign[mainBodies[i].id] = i;

  // Assign every small detached drop/ember/spike component to the closest main body center.
  for (const comp of comps) {
    if (assign[comp.id] !== -1) continue;
    let best = 0, bestDist = Infinity;
    for (let i = 0; i < mainBodies.length; i++) {
      const m = mainBodies[i];
      // Distance to component bbox clamped to main body bbox works much better for wide wings/chains.
      const dx = Math.max(m.minX - comp.cx, 0, comp.cx - m.maxX);
      const dy = Math.max(m.minY - comp.cy, 0, comp.cy - m.maxY);
      const d = Math.hypot(dx, dy);
      if (d < bestDist) { bestDist = d; best = i; }
    }
    assign[comp.id] = best;
  }

  for (let i = 0; i < cols; i++) {
    const slice = Buffer.alloc(W * H * 4);
    for (let idx = 0; idx < W * H; idx++) {
      const lbl = labels[idx];
      if (lbl > 0 && assign[lbl] === i) {
        const p = idx * 4;
        slice[p] = out[p];
        slice[p + 1] = out[p + 1];
        slice[p + 2] = out[p + 2];
        slice[p + 3] = out[p + 3];
      }
    }
    await sharp(slice, { raw: { width: W, height: H, channels: 4 } })
      .trim({ threshold: 12 })
      .resize(278, 278, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .extend({ top: 11, bottom: 11, left: 11, right: 11, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 94 })
      .toFile('public/' + names[i] + '.webp');
    console.log(`Packed public/${names[i]}.webp (body pixels=${mainBodies[i].count}, cx=${Math.round(mainBodies[i].cx)})`);
  }
}

await keyAndSlice('art/demons-v6a.jpg', ['h12', 'h13', 'h14'], 3);
await keyAndSlice('art/demons-v6b.jpg', ['h15', 'h16'], 2);
await keyAndSlice('art/bosses-v6.jpg', ['h17', 'h18', 'h19'], 3);

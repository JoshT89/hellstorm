import sharp from 'sharp';
import { copyFileSync, mkdirSync } from 'node:fs';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const SRC = 'C:/Users/Josh H-T/.gemini/antigravity/brain/a3c67ca6-21db-4849-8c4f-f756b0d58efa/';
const SCRATCH = SRC + 'scratch/';
mkdirSync(SCRATCH, { recursive: true });

copyFileSync(SRC + 'martian_turrets_sheet_1_1798828121869.jpg', 'art/weapons-v7-1.jpg');
copyFileSync(SRC + 'martian_turrets_3x1_sheet_1798828123909.jpg', 'art/weapons-v7-2.jpg');
copyFileSync(SRC + 'turret_spritesheet_blight_redline_barrage_1798828145111.jpg', 'art/weapons-v7-3.jpg');
copyFileSync(SRC + 'martian_turret_sprites_3x1_1798828180139.jpg', 'art/weapons-v7-4.jpg');
copyFileSync(SRC + 'martian_turrets_skybreaker_breach_hammer_1798828178977.jpg', 'art/weapons-v7-5.jpg');
copyFileSync(SRC + 'martian_trap_discs_sheet_1798828179197.jpg', 'art/traps-v7-classic.jpg');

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

  // Also clear enclosed pure-white (#FFFFFF) background loops trapped inside cables/hoses.
  const isPureWhite = (idx) => {
    const p = idx * 4;
    if (out[p + 3] === 0) return false;
    const r = out[p], g = out[p + 1], b = out[p + 2];
    return r >= 244 && g >= 244 && b >= 244 && (Math.max(r, g, b) - Math.min(r, g, b)) <= 8;
  };
  const innerVis = new Uint8Array(W * H);
  for (let i = 0; i < W * H; i++) {
    if (innerVis[i] || !isPureWhite(i)) continue;
    let h = 0, t = 0;
    const members = [];
    innerVis[i] = 1;
    queue[t++] = i;
    while (h < t) {
      const idx = queue[h++];
      members.push(idx);
      const x = idx % W, y = (idx / W) | 0;
      if (x > 0) { const n = idx - 1; if (!innerVis[n] && isPureWhite(n)) { innerVis[n] = 1; queue[t++] = n; } }
      if (x < W - 1) { const n = idx + 1; if (!innerVis[n] && isPureWhite(n)) { innerVis[n] = 1; queue[t++] = n; } }
      if (y > 0) { const n = idx - W; if (!innerVis[n] && isPureWhite(n)) { innerVis[n] = 1; queue[t++] = n; } }
      if (y < H - 1) { const n = idx + W; if (!innerVis[n] && isPureWhite(n)) { innerVis[n] = 1; queue[t++] = n; } }
    }
    if (members.length >= 40) {
      for (const idx of members) {
        out[idx * 4 + 3] = 0;
        // Feather immediate 1px bright border ring of the punched hole.
        const x = idx % W, y = (idx / W) | 0;
        for (const n of [x > 0 ? idx - 1 : -1, x < W - 1 ? idx + 1 : -1, y > 0 ? idx - W : -1, y < H - 1 ? idx + W : -1]) {
          if (n >= 0 && out[n * 4 + 3] > 0) {
            const p = n * 4;
            const lum = (out[p] + out[p + 1] + out[p + 2]) / 3;
            const sat = Math.max(out[p], out[p + 1], out[p + 2]) - Math.min(out[p], out[p + 1], out[p + 2]);
            if (lum > 205 && sat < 24) out[p + 3] = 0;
          }
        }
      }
    }
  }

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

  const mainBodies = comps.slice().sort((a, b) => b.count - a.count).slice(0, cols).sort((a, b) => a.cx - b.cx);
  const assign = new Int32Array(nextLabel).fill(-1);
  for (let i = 0; i < mainBodies.length; i++) assign[mainBodies[i].id] = i;

  for (const comp of comps) {
    if (assign[comp.id] !== -1) continue;
    let best = 0, bestDist = Infinity;
    for (let i = 0; i < mainBodies.length; i++) {
      const m = mainBodies[i];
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
    const outPath = 'public/' + names[i] + '.webp';
    await sharp(slice, { raw: { width: W, height: H, channels: 4 } })
      .trim({ threshold: 12 })
      .resize(278, 278, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .extend({ top: 11, bottom: 11, left: 11, right: 11, background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .webp({ quality: 94 })
      .toFile(outPath);
    console.log(`Packed ${outPath} (body pixels=${mainBodies[i].count}, cx=${Math.round(mainBodies[i].cx)})`);
  }
}

await keyAndSlice('art/weapons-v7-1.jpg', ['a0', 'a1', 'a2'], 3);
await keyAndSlice('art/weapons-v7-2.jpg', ['a3', 'a4', 'a5'], 3);
await keyAndSlice('art/weapons-v7-3.jpg', ['a6', 'a7', 'a8'], 3);
await keyAndSlice('art/weapons-v7-4.jpg', ['a9', 'a10', 'a11'], 3);
await keyAndSlice('art/weapons-v7-5.jpg', ['a12', 'a13'], 2);
await keyAndSlice('art/traps-v7-classic.jpg', ['d0', 'd4', 'd5'], 3);

async function makeSheet(names, cols, outFile) {
  const rows = Math.ceil(names.length / cols);
  const canvas = createCanvas(cols * 300, rows * 300);
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#1a1216';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < names.length; i++) {
    const ox = (i % cols) * 300;
    const oy = Math.floor(i / cols) * 300;
    ctx.strokeStyle = 'rgba(255,255,255,0.14)';
    ctx.lineWidth = 1;
    ctx.font = '10px sans-serif';
    ctx.fillStyle = 'rgba(255,220,170,0.72)';
    for (let g = 50; g < 300; g += 50) {
      ctx.beginPath(); ctx.moveTo(ox + g, oy); ctx.lineTo(ox + g, oy + 300); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(ox, oy + g); ctx.lineTo(ox + 300, oy + g); ctx.stroke();
      ctx.fillText(String(g), ox + g + 2, oy + 11);
      ctx.fillText(String(g), ox + 2, oy + g - 2);
    }
    const img = await loadImage('public/' + names[i] + '.webp');
    ctx.drawImage(img, ox, oy, 300, 300);
    ctx.strokeStyle = 'rgba(255,160,80,0.5)';
    ctx.strokeRect(ox + 0.5, oy + 0.5, 299, 299);
    ctx.font = 'bold 14px sans-serif';
    ctx.fillStyle = '#ffcf70';
    ctx.fillText(names[i], ox + 8, oy + 292);
  }
  await sharp(canvas.toBuffer('image/png')).toFile(outFile);
  console.log('Saved ' + outFile);
}

await makeSheet(['a0','a1','a2','a3','a4','a5','a6','a7','a8','a9','a10','a11','a12','a13'], 5, SCRATCH + 'weapons-v7-check.png');
await makeSheet(['d0','d4','d5'], 3, SCRATCH + 'traps-v7-check.png');

// Dynamic biome atmosphere, volumetric lighting, ground bounce pools,
// Overdrive surge accents, boss pressure eclipse, and cinematic vignette.
import {guns, H, isBoss, W, type Options} from './data';
import {arc, clamp, glow, noise, oval, streak, TAU, type Brush} from './ink';
import type {Run} from './sim';

const {sin, cos, PI} = Math;
const vignetteCache = new WeakMap<Brush, CanvasGradient>();

// Ground-level atmospheric shadows, sweeping facility searchlights, magma floor
// bloom, and additive light bounce pools beneath towers, fires, bosses, and elites.
export function drawGroundAtmosphere(c: Brush, r: Run) {
  const t = r.time;
  c.save();

  if (r.mission === 0) {
    // Redfall Pass: soft drifting Martian dust-cloud shadows + pulsing crevice glow.
    for (let i = 0; i < 4; i++) {
      const span = W + 640;
      const x = ((t * (18 + i * 5) + i * 480) % span) - 320;
      const y = 170 + i * 210 + sin(t * 0.25 + i * 1.9) * 42;
      oval(c, x, y, 270 + (i % 2) * 85, 86 + (i % 3) * 24, 'rgba(32, 9, 12, 0.085)', -0.22);
    }
    const lavaPulse = 0.5 + 0.5 * sin(t * 2.9);
    glow(c, 1591, 40, 290, '#ff4d12', 0.14 + 0.07 * lavaPulse, 0.65);
    glow(c, 56, 867, 260, '#ff420c', 0.12 + 0.06 * lavaPulse, 0.62);
  } else if (r.mission === 1) {
    // Zero Station: sweeping polar searchlight cones + cold cryo-vent ground mist.
    const sweepers: [ox: number, oy: number, baseAngle: number, speed: number, spread: number, len: number][] = [
      [1197, 14, PI * 0.5, 0.36, 0.52, 540],
      [224, 892, -PI * 0.44, 0.29, 0.46, 500],
      [1454, 932, -PI * 0.58, 0.41, 0.48, 520]
    ];
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (const [ox, oy, base, spd, spread, len] of sweepers) {
      const angle = base + sin(t * spd + ox * 0.01) * spread;
      const ex = ox + cos(angle) * len;
      const ey = oy + sin(angle) * len;
      const nx = -sin(angle) * 98;
      const ny = cos(angle) * 98;
      const g = c.createLinearGradient(ox, oy, ex, ey);
      g.addColorStop(0, 'rgba(130, 236, 255, 0.14)');
      g.addColorStop(0.55, 'rgba(72, 198, 240, 0.055)');
      g.addColorStop(1, 'rgba(40, 140, 220, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(ox, oy);
      c.lineTo(ex + nx, ey + ny);
      c.lineTo(ex - nx, ey - ny);
      c.closePath();
      c.fill();
    }
    c.restore();

    for (let i = 0; i < 4; i++) {
      const x = ((t * (22 + i * 6) + i * 420) % (W + 520)) - 260;
      const y = 140 + i * 225 + sin(t * 0.45 + i) * 32;
      glow(c, x, y, 240, '#6ce6ff', 0.065, 0.42);
    }
  } else if (r.mission === 2) {
    // The Maw: pulsing hellfire magma floor bloom radiating from top & bottom cliffs.
    const pulse = 0.5 + 0.5 * sin(t * 3.1);
    const topGlow = c.createLinearGradient(0, 0, 0, 220);
    topGlow.addColorStop(0, `rgba(255, 74, 18, ${(0.22 + 0.09 * pulse).toFixed(3)})`);
    topGlow.addColorStop(1, 'rgba(255, 42, 8, 0)');
    c.fillStyle = topGlow;
    c.fillRect(0, 0, W, 220);

    const botGlow = c.createLinearGradient(0, H, 0, H - 220);
    botGlow.addColorStop(0, `rgba(255, 62, 14, ${(0.22 + 0.09 * pulse).toFixed(3)})`);
    botGlow.addColorStop(1, 'rgba(255, 38, 8, 0)');
    c.fillStyle = botGlow;
    c.fillRect(0, H - 220, W, 220);

    for (let i = 0; i < 4; i++) {
      const x = ((t * (16 + i * 4) + i * 460) % (W + 560)) - 280;
      const y = 260 + i * 165 + cos(t * 0.32 + i) * 36;
      oval(c, x, y, 235, 76, 'rgba(18, 4, 12, 0.11)', 0.18);
    }
  }
  if (r.mission === 3) {
    // Olympus Sanctum: warm sunlit golden aqueduct bounce pools along top & bottom ledges.
    const pulse = 0.5 + 0.5 * sin(t * 2.4);
    glow(c, 380, 72, 260, '#ffcb44', 0.14 + 0.06 * pulse, 0.45);
    glow(c, 1260, 72, 260, '#ffcb44', 0.14 + 0.06 * pulse, 0.45);
    glow(c, 380, H - 72, 260, '#ffcb44', 0.13 + 0.05 * pulse, 0.45);
    glow(c, 1260, H - 72, 260, '#ffcb44', 0.13 + 0.05 * pulse, 0.45);
  }

  // Dynamic ground light bounce pools beneath firing towers.
  for (const tw of r.towers) {
    if (tw.flash > 0 || tw.heat > 0.2) {
      const intensity = Math.max(tw.flash > 0 ? clamp(tw.flash * 4.5) * 0.42 : 0, clamp(tw.heat * 0.22));
      glow(c, tw.x, tw.y + 4, 96, guns[tw.kind].color, intensity, 0.62);
    }
  }

  // Active napalm ground fire pools.
  for (const f of r.fires) {
    const fade = clamp(f.left * 2);
    glow(c, f.x, f.y, 165, '#ff4c0e', 0.26 * fade, 0.65);
  }

  // Boss & Elite ground bounce illumination.
  for (const e of r.enemies) {
    if (e.hp <= 0) continue;
    if (isBoss(e.kind)) {
      const col = e.kind === 9 ? '#ff7c1f' : e.kind === 10 ? '#ffd048' : e.kind === 17 ? '#e61a38' : e.kind === 18 ? '#8ef224' : e.kind === 19 ? '#ffb830' : '#ff223a';
      glow(c, e.x, e.y + 6, 155, col, 0.24 + 0.08 * sin(t * 5.2 + e.id), 0.54);
    } else if (e.elite) {
      glow(c, e.x, e.y + 4, 92, '#ffbe2b', 0.22, 0.56);
    }
  }

  c.restore();
}

// High-layer volumetric sunbeams, polar aurora curtains, hell-lightning pulses,
// Overdrive kinetic surge, boss pressure eclipse, vignette, and impact flash.
export function drawAirAtmosphere(c: Brush, r: Run, impactFlash: number, opts: Options) {
  const t = r.time;
  c.save();

  if (r.mission === 0) {
    // Three subtle diagonal warm amber-apricot volumetric Martian god-rays.
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const drift = sin(t * 0.14 + i * 2.1) * 48;
      const x0 = 140 + i * 510 + drift;
      const width = 145 + (i % 2) * 55;
      const alpha = 0.055 + 0.025 * sin(t * 0.28 + i * 1.6);
      const g = c.createLinearGradient(x0, 0, x0 + 360, H);
      g.addColorStop(0, `rgba(255, 198, 132, ${alpha.toFixed(3)})`);
      g.addColorStop(0.65, `rgba(255, 134, 68, ${(alpha * 0.45).toFixed(3)})`);
      g.addColorStop(1, 'rgba(255, 96, 40, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x0, 0);
      c.lineTo(x0 + width, 0);
      c.lineTo(x0 + width + 420, H);
      c.lineTo(x0 + 420, H);
      c.closePath();
      c.fill();
    }
    c.restore();

    // Layered fast Martian dust-wind ribbons.
    for (let i = 0; i < 12; i++) {
      const spd = 210 + noise(i * 19 + 3) * 190;
      const u = (noise(i * 71) + t * spd / W) % 1;
      const x = u * (W + 300) - 150;
      const y = noise(i * 37 + 9) * H;
      const len = 65 + noise(i * 23) * 95;
      c.globalAlpha = sin(u * PI) * 0.14;
      streak(c, x, y, x + len, y + len * 0.09, '#ffd09c', 1.8);
    }
    c.globalAlpha = 1;
  } else if (r.mission === 1) {
    // Shimmering polar aurora curtains (cyan/teal/indigo translucent waves).
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 3; i++) {
      const x0 = 180 + i * 480 + sin(t * 0.22 + i * 1.8) * 60;
      const sway = cos(t * 0.31 + i) * 70;
      const col = i === 1 ? 'rgba(98, 255, 224, 0.068)' : i === 2 ? 'rgba(130, 152, 255, 0.055)' : 'rgba(64, 224, 255, 0.068)';
      const g = c.createLinearGradient(x0, 0, x0 + 260 + sway, H * 0.85);
      g.addColorStop(0, col);
      g.addColorStop(0.55, col.replace(/0\.\d+\)/, '0.025)'));
      g.addColorStop(1, 'rgba(64, 224, 255, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x0, 0);
      c.lineTo(x0 + 210, 0);
      c.lineTo(x0 + 360 + sway, H);
      c.lineTo(x0 + 120 + sway, H);
      c.closePath();
      c.fill();
    }
    c.restore();

    // Blizzard squall streaks with occasional icy sparkle glints.
    for (let i = 0; i < 20; i++) {
      const spd = 290 + noise(i * 11 + 5) * 260;
      const u = (noise(i * 43) + t * spd / W) % 1;
      const x = u * (W + 240) - 120;
      const y = (noise(i * 29 + 3) * H + u * 210) % H;
      const len = 24 + noise(i * 17) * 44;
      c.globalAlpha = sin(u * PI) * 0.24;
      streak(c, x, y, x - len, y - len * 0.42, '#e8fbff', 1.4);
      if (i % 5 === 0) {
        c.globalAlpha = Math.max(0, sin(t * 7 + i)) * 0.36;
        oval(c, x, y, 2.2, 2.2, '#ffffff');
      }
    }
    c.globalAlpha = 1;
  } else if (r.mission === 2) {
    // The Maw: drifting glowing ash & cinder storm + periodic distant crimson hell-lightning.
    for (let i = 0; i < 16; i++) {
      const spd = 110 + noise(i * 13) * 140;
      const u = (noise(i * 59) + t * spd / H) % 1;
      const x = (noise(i * 41) * W + u * 180 + sin(t * 1.4 + i) * 32) % W;
      const y = H * (1 - u);
      c.globalAlpha = sin(u * PI) * 0.32;
      oval(c, x, y, 2 + noise(i * 7) * 2.5, 4 + noise(i * 19) * 3, i % 3 === 0 ? '#ff6a22' : '#ffcf70', 0.45);
    }
    c.globalAlpha = 1;

    // Periodic deterministic distant crimson hell-lightning sky pulse (~every 7-11s).
    const bucket = Math.floor(t / 8.5);
    const localT = t - bucket * 8.5;
    const triggerAt = 1.5 + noise(bucket * 97 + 13) * 5.2;
    const d = Math.abs(localT - triggerAt);
    if (d < 0.22) {
      const flash = (1 - d / 0.22) ** 2 * 0.14;
      c.fillStyle = `rgba(255, 58, 36, ${flash.toFixed(3)})`;
      c.fillRect(0, 0, W, H);
    }
  }
  if (r.mission === 3) {
    // Olympus Sanctum: diagonal golden temple god-rays & floating sunlit gold dust motes.
    c.save();
    c.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 4; i++) {
      const drift = sin(t * 0.16 + i * 1.9) * 52;
      const x0 = 90 + i * 420 + drift;
      const g = c.createLinearGradient(x0, 0, x0 + 300, H);
      g.addColorStop(0, 'rgba(255, 224, 130, 0.068)');
      g.addColorStop(0.55, 'rgba(255, 190, 82, 0.025)');
      g.addColorStop(1, 'rgba(255, 160, 40, 0)');
      c.fillStyle = g;
      c.beginPath();
      c.moveTo(x0, 0);c.lineTo(x0 + 135, 0);c.lineTo(x0 + 460, H);c.lineTo(x0 + 300, H);
      c.closePath();c.fill();
    }
    c.restore();
    for (let i = 0; i < 18; i++) {
      const u = (noise(i * 61 + 5) + t * (0.04 + 0.05 * noise(i * 19))) % 1;
      const x = (noise(i * 37) * W + sin(t * 0.8 + i) * 28) % W;
      const y = H * (1 - u);
      c.globalAlpha = sin(u * PI) * 0.34;
      oval(c, x, y, 2.2, 2.2, '#ffe896');
    }
    c.globalAlpha = 1;
  }

  // Overdrive Surge Mode: golden-amber kinetic perimeter glow & speed-accent edge streaks.
  if (r.boost > 0) {
    const pulse = 0.5 + 0.5 * sin(t * 12);
    const g = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.34, W * 0.5, H * 0.5, W * 0.62);
    g.addColorStop(0, 'rgba(255, 195, 60, 0)');
    g.addColorStop(1, `rgba(255, 168, 32, ${(0.18 + 0.08 * pulse).toFixed(3)})`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);

    for (let i = 0; i < 10; i++) {
      const side = i % 2 === 0 ? 0 : W;
      const dir = i % 2 === 0 ? 1 : -1;
      const y = ((i * 97 + t * 210) % (H - 80)) + 40;
      const len = 36 + (i % 3) * 24;
      c.globalAlpha = 0.24 + 0.16 * pulse;
      streak(c, side, y, side + dir * len, y - 6, '#ffe078', 2.4);
    }
    c.globalAlpha = 1;
  }

  // Boss Pressure Eclipse: ominous boss-colored corner vignette while a boss lives.
  const boss = r.enemies.find(e => isBoss(e.kind) && e.hp > 0);
  if (boss) {
    const pulse = 0.5 + 0.5 * sin(t * 4.5);
    const col = boss.kind === 9 ? '255, 108, 28' : boss.kind === 10 ? '235, 164, 38' : boss.kind === 17 ? '217, 20, 43' : boss.kind === 18 ? '134, 232, 34' : boss.kind === 19 ? '255, 184, 48' : '228, 16, 42';
    const g = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.32, W * 0.5, H * 0.5, W * 0.6);
    g.addColorStop(0, `rgba(${col}, 0)`);
    g.addColorStop(1, `rgba(${col}, ${(0.17 + 0.07 * pulse).toFixed(3)})`);
    c.fillStyle = g;
    c.fillRect(0, 0, W, H);
    arc(c, boss.x, boss.y + 4, 62 + pulse * 14, `rgba(${col}, 0.28)`, 2.5, 0, TAU, 0.56);
  }

  // Subtle permanent cinematic comic-panel edge vignette grounding the board.
  let vig = vignetteCache.get(c);
  if (!vig) {
    vig = c.createRadialGradient(W * 0.5, H * 0.5, H * 0.42, W * 0.5, H * 0.5, W * 0.66);
    vig.addColorStop(0, 'rgba(10, 5, 8, 0)');
    vig.addColorStop(1, 'rgba(10, 5, 8, 0.28)');
    vignetteCache.set(c, vig);
  }
  c.fillStyle = vig;
  c.fillRect(0, 0, W, H);

  // Brief golden-white impact flash on orbital strikes, mines, and boss kills.
  if (impactFlash > 0) {
    const strength = impactFlash * (opts.shake ? 0.22 : 0.11);
    const fGrad = c.createRadialGradient(W * 0.5, H * 0.5, 40, W * 0.5, H * 0.5, W * 0.62);
    fGrad.addColorStop(0, `rgba(255, 244, 200, ${strength.toFixed(3)})`);
    fGrad.addColorStop(1, `rgba(255, 140, 48, ${(strength * 0.55).toFixed(3)})`);
    c.fillStyle = fGrad;
    c.fillRect(0, 0, W, H);
  }

  c.restore();
}

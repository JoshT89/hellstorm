// Persistent war-torn battlefield decal layer.
// Stamps blast craters, frost rime, acid etchings, plasma scorches, slag scars,
// and buckshot pockmarks onto a half-resolution offscreen canvas so every battle
// leaves visible marks across the Martian ground with near-zero per-frame cost.
import {H, W} from './data';
import {noise, TAU, type Brush} from './ink';

export type ScorchKind = 'blast' | 'frost' | 'acid' | 'plasma' | 'slag' | 'buckshot';

const SCALE = 0.5;
const SW = Math.round(W * SCALE);
const SH = Math.round(H * SCALE);

export class ScorchLayer {
  private canvas?: HTMLCanvasElement;
  private ctx?: Brush | null;

  private ensure(): Brush | null {
    if (this.ctx !== undefined) return this.ctx;
    if (typeof document === 'undefined') {
      this.ctx = null;
      return null;
    }
    const canvas = document.createElement('canvas');
    canvas.width = SW;
    canvas.height = SH;
    canvas.addEventListener?.('contextrestored', () => {
      this.canvas = undefined;
      this.ctx = undefined;
    });
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      this.ctx = null;
      return null;
    }
    this.canvas = canvas;
    this.ctx = ctx;
    return ctx;
  }

  clear() {
    const c = this.ensure();
    if (!c) return;
    c.clearRect(0, 0, SW, SH);
  }

  // Gently fade older battle scars when a new wave starts so the ground stays
  // richly scarred without turning into solid black mud over long endless runs.
  weather() {
    const c = this.ensure();
    if (!c) return;
    c.save();
    c.globalCompositeOperation = 'destination-out';
    c.fillStyle = 'rgba(0,0,0,0.16)';
    c.fillRect(0, 0, SW, SH);
    c.restore();
  }

  stamp(x: number, y: number, kind: ScorchKind, radius: number, seed: number) {
    const c = this.ensure();
    if (!c || radius <= 0) return;
    const cx = x * SCALE;
    const cy = y * SCALE;
    const r = radius * SCALE;

    c.save();
    c.translate(cx, cy);
    c.lineCap = 'round';
    c.lineJoin = 'round';

    switch (kind) {
      case 'blast': {
        // Layered charred obsidian soot pool + warm ember-char inner ring + jagged cracks.
        c.scale(1, 0.72);
        const g = c.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
        g.addColorStop(0, 'rgba(18, 9, 8, 0.56)');
        g.addColorStop(0.55, 'rgba(38, 16, 12, 0.36)');
        g.addColorStop(0.84, 'rgba(72, 26, 14, 0.16)');
        g.addColorStop(1, 'rgba(30, 12, 10, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();

        // Warm ember-char inner lip
        c.strokeStyle = 'rgba(145, 52, 16, 0.24)';
        c.lineWidth = Math.max(1.2, r * 0.09);
        c.beginPath();
        c.arc(0, 0, r * 0.38, 0, TAU);
        c.stroke();

        // Jagged radial crack spokes
        c.strokeStyle = 'rgba(14, 6, 6, 0.44)';
        const spokes = 6 + Math.floor(noise(seed) * 4);
        for (let i = 0; i < spokes; i++) {
          const a = (i / spokes) * TAU + (noise(seed + i * 7) - 0.5) * 0.45;
          const len = r * (0.55 + noise(seed + i * 19) * 0.42);
          const mid = len * 0.52;
          const bend = (noise(seed + i * 31) - 0.5) * 0.32;
          c.lineWidth = 0.8 + noise(seed + i * 13) * 1.4;
          c.beginPath();
          c.moveTo(Math.cos(a) * r * 0.16, Math.sin(a) * r * 0.16);
          c.lineTo(Math.cos(a + bend) * mid, Math.sin(a + bend) * mid);
          c.lineTo(Math.cos(a) * len, Math.sin(a) * len);
          c.stroke();
        }

        // Scattered grit flecks around rim
        c.fillStyle = 'rgba(22, 10, 9, 0.42)';
        for (let i = 0; i < 8; i++) {
          const a = noise(seed + 100 + i) * TAU;
          const d = r * (0.62 + noise(seed + 120 + i) * 0.42);
          const sz = 1 + noise(seed + 140 + i) * 2.1;
          c.beginPath();
          c.ellipse(Math.cos(a) * d, Math.sin(a) * d, sz, sz * 0.68, a, 0, TAU);
          c.fill();
        }
        break;
      }
      case 'frost': {
        // Translucent crystalline cyan-white frost rime patch + crisp ice hairlines.
        c.scale(1, 0.66);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(182, 246, 255, 0.24)');
        g.addColorStop(0.55, 'rgba(84, 206, 242, 0.15)');
        g.addColorStop(1, 'rgba(60, 180, 230, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();

        c.strokeStyle = 'rgba(220, 252, 255, 0.34)';
        c.lineWidth = 1;
        const rays = 6;
        for (let i = 0; i < rays; i++) {
          const a = (i / rays) * TAU + noise(seed) * 0.8;
          const len = r * (0.58 + noise(seed + i * 11) * 0.34);
          const ex = Math.cos(a) * len;
          const ey = Math.sin(a) * len;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(ex, ey);
          const bx = Math.cos(a) * len * 0.62;
          const by = Math.sin(a) * len * 0.62;
          c.moveTo(bx, by);
          c.lineTo(bx + Math.cos(a + 0.62) * r * 0.2, by + Math.sin(a + 0.62) * r * 0.2);
          c.moveTo(bx, by);
          c.lineTo(bx + Math.cos(a - 0.62) * r * 0.2, by + Math.sin(a - 0.62) * r * 0.2);
          c.stroke();
        }
        break;
      }
      case 'acid': {
        // Dark olive-lime etched corrosion ring with pockmarked acid bubbles.
        c.scale(1, 0.66);
        const g = c.createRadialGradient(0, 0, r * 0.1, 0, 0, r);
        g.addColorStop(0, 'rgba(42, 62, 10, 0.34)');
        g.addColorStop(0.65, 'rgba(116, 178, 12, 0.22)');
        g.addColorStop(1, 'rgba(116, 178, 12, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();

        c.strokeStyle = 'rgba(182, 240, 32, 0.26)';
        c.lineWidth = 1.4;
        c.beginPath();
        c.arc(0, 0, r * 0.68, 0, TAU);
        c.stroke();

        for (let i = 0; i < 6; i++) {
          const a = noise(seed + i * 17) * TAU;
          const d = r * (0.2 + noise(seed + i * 23) * 0.56);
          const br = 1.6 + noise(seed + i * 29) * 3.2;
          c.fillStyle = 'rgba(34, 48, 8, 0.42)';
          c.beginPath();
          c.arc(Math.cos(a) * d, Math.sin(a) * d, br, 0, TAU);
          c.fill();
          c.strokeStyle = 'rgba(196, 255, 58, 0.28)';
          c.lineWidth = 0.8;
          c.stroke();
        }
        break;
      }
      case 'plasma': {
        // Ionized violet/cyan burn ring with hairline static forks.
        const cyan = seed % 2 === 0;
        c.scale(1, 0.68);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(20, 12, 28, 0.42)');
        g.addColorStop(0.55, cyan ? 'rgba(42, 185, 220, 0.18)' : 'rgba(162, 52, 232, 0.18)');
        g.addColorStop(1, 'rgba(0, 0, 0, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.arc(0, 0, r, 0, TAU);
        c.fill();

        c.strokeStyle = cyan ? 'rgba(120, 240, 255, 0.3)' : 'rgba(220, 130, 255, 0.3)';
        c.lineWidth = 1.2;
        c.beginPath();
        c.arc(0, 0, r * 0.62, 0, TAU);
        c.stroke();

        for (let i = 0; i < 4; i++) {
          const a = (i / 4) * TAU + noise(seed + i) * 1.4;
          const mid = r * 0.48;
          const end = r * 0.92;
          c.lineWidth = 0.9;
          c.beginPath();
          c.moveTo(0, 0);
          c.lineTo(Math.cos(a + 0.22) * mid, Math.sin(a + 0.22) * mid);
          c.lineTo(Math.cos(a) * end, Math.sin(a) * end);
          c.stroke();
        }
        break;
      }
      case 'slag': {
        // Glowing-edge charred heat scar along the lane.
        c.scale(1, 0.68);
        const rot = noise(seed) * Math.PI;
        c.rotate(rot);
        const g = c.createRadialGradient(0, 0, 0, 0, 0, r);
        g.addColorStop(0, 'rgba(20, 8, 6, 0.42)');
        g.addColorStop(0.55, 'rgba(186, 62, 16, 0.18)');
        g.addColorStop(1, 'rgba(90, 22, 10, 0)');
        c.fillStyle = g;
        c.beginPath();
        c.ellipse(0, 0, r * 1.2, r * 0.72, 0, 0, TAU);
        c.fill();
        break;
      }
      case 'buckshot': {
        // Scattered peppered scorch pockmarks in a tight spray.
        const count = 9;
        for (let i = 0; i < count; i++) {
          const a = noise(seed + i * 13) * TAU;
          const d = r * Math.sqrt(noise(seed + i * 37));
          const pr = 1.6 + noise(seed + i * 41) * 2.8;
          c.fillStyle = 'rgba(24, 11, 8, 0.36)';
          c.beginPath();
          c.ellipse(Math.cos(a) * d, Math.sin(a) * d * 0.68, pr, pr * 0.72, a, 0, TAU);
          c.fill();
          c.fillStyle = 'rgba(220, 110, 32, 0.16)';
          c.beginPath();
          c.arc(Math.cos(a) * d, Math.sin(a) * d * 0.68, pr * 0.45, 0, TAU);
          c.fill();
        }
        break;
      }
    }

    c.restore();
  }

  draw(c: Brush) {
    if (!this.canvas || !this.ctx) return;
    c.drawImage(this.canvas, 0, 0, W, H);
  }
}

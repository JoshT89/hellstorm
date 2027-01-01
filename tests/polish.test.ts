import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas, loadImage, Path2D } from '@napi-rs/canvas';
import { foes, waveThreats } from '../game/data';
import { drawDemon } from '../game/demons';
import { Gore, fluidOf } from '../game/gore';
import { evaluateReaction } from '../game/reactions';
import { Run, type Unit } from '../game/sim';

test('all 20 demon kinds animate cleanly across stride phases on canvas', async () => {
  Object.assign(globalThis, {
    Path2D,
    document: { createElement: () => Object.assign(createCanvas(1, 1), { addEventListener() {} }) }
  });
  const canvas = createCanvas(320, 320);
  const c = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;

  for (let k = 0; k < foes.length; k++) {
    const img = await loadImage(`public/h${k}.webp`);
    const sample = (dist: number, time: number) => {
      c.clearRect(0, 0, 320, 320);
      const u: Unit = {
        id: k + 1, kind: k, hp: foes[k].hp, max: foes[k].hp,
        x: 160, y: 245, dist, face: 1, slow: 0, burn: 0, burnDps: 0,
        acid: 0, flash: 0, age: time, pulse: 0, spawned: true,
        shield: k === 15 ? 1 : 0, aegis: k === 19 ? 1 : 0
      };
      drawDemon(c, u, img as unknown as HTMLImageElement, time, false);
      const data = c.getImageData(0, 0, 320, 320).data;
      let opaque = 0;
      const hash: number[] = [];
      for (let i = 3; i < data.length; i += 4) {
        if (data[i] > 60) opaque++;
        if (i % 97 === 3) hash.push(data[i]);
      }
      return { opaque, sig: hash.join(',') };
    };
    const a = sample(0, 0.1);
    const b = sample(34, 0.35);
    assert.ok(a.opaque > 1200, `${foes[k].name} rendered too few pixels (${a.opaque})`);
    assert.ok(b.opaque > 1200, `${foes[k].name} rendered too few pixels mid-stride (${b.opaque})`);
    assert.notEqual(a.sig, b.sig, `${foes[k].name} did not animate between stride phases`);
  }
});

test('weapon reactions emit bespoke VFX and SFX cues', () => {
  const r = new Run(3, false, 1);
  const make = (kind: number) => r.spawn(kind, 100);

  assert.equal(evaluateReaction(make(12), 14).vfx, 'cauterize');
  assert.equal(evaluateReaction(make(12), 14).sfx, 'sear');

  assert.equal(evaluateReaction(make(14), 1).vfx, 'thermal');
  assert.equal(evaluateReaction(make(14), 1).sfx, 'shatter');

  assert.equal(evaluateReaction(make(15), 0).vfx, 'shield');
  assert.equal(evaluateReaction(make(15), 0).sfx, 'shatter');

  assert.equal(evaluateReaction(make(16), 6).vfx, 'purify');
  assert.equal(evaluateReaction(make(16), 6).sfx, 'sear');

  const azrael = make(19);
  azrael.aegis = 1;
  assert.equal(evaluateReaction(azrael, 14).vfx, 'aegis');
  assert.equal(evaluateReaction(azrael, 14).sfx, 'shatter');
});

test('waveThreats prioritizes tactical tags and caps at 3', () => {
  assert.deepEqual(
    waveThreats([[0, 20]]).map(b => b.label),
    ['SWARM']
  );
  assert.deepEqual(
    waveThreats([[19, 1], [13, 4], [16, 2], [2, 3]]).map(b => b.label),
    ['BOSS', 'AIR', 'SHIELD']
  );
  assert.deepEqual(
    waveThreats([[16, 2], [14, 2], [4, 2]]).map(b => b.label),
    ['REGEN', 'ARMOUR', 'SWARM']
  );
});

test('all 6 distinct demon blood colors and explosive organ/bone deaths render cleanly', () => {
  Object.assign(globalThis, {
    Path2D,
    document: { createElement: () => Object.assign(createCanvas(1, 1), { addEventListener() {} }) }
  });
  const seen = new Set(foes.map((_, k) => fluidOf(k)));
  assert.deepEqual(Array.from(seen).sort(), ['bile', 'blood', 'gold', 'magma', 'soul', 'void']);

  const canvas = createCanvas(480, 480);
  const c = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  const sigs = new Set<string>();
  for (const kind of [0, 4, 3, 5, 8, 10]) {
    const gore = new Gore();
    gore.kill(240, 240, kind, 2, 0, 0);
    c.clearRect(0, 0, 480, 480);
    gore.drawGround(c, 0.14);
    gore.drawAir(c, 0.14);
    const data = c.getImageData(0, 0, 480, 480).data;
    let opaque = 0, rSum = 0, gSum = 0, bSum = 0;
    for (let i = 0; i < data.length; i += 4) {
      if (data[i + 3] > 80) {
        opaque++;
        rSum += data[i]; gSum += data[i + 1]; bSum += data[i + 2];
      }
    }
    assert.ok(opaque > 20000, `${foes[kind].name} death burst produced too few pixels (${opaque})`);
    sigs.add(`${Math.round(rSum / opaque / 15)},${Math.round(gSum / opaque / 15)},${Math.round(bSum / opaque / 15)}`);
  }
  assert.equal(sigs.size, 6, 'expected 6 visually distinct blood color palettes across demons');
});

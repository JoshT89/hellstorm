import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createCanvas } from '@napi-rs/canvas';
import config from '../next.config';
import { sanitizeProfile } from '../game/career';
import { defaults, W, H } from '../game/data';
import { drawAirAtmosphere, drawGroundAtmosphere } from '../game/atmosphere';
import { Run } from '../game/sim';

test('sanitizeProfile strips prototype/unknown keys and clamps invalid values', () => {
  const malicious = JSON.parse(`{
    "__proto__": {"polluted": true},
    "constructor": {"bad": 1},
    "unknownKey": "evil",
    "stars": [99, -4, "oops", 2.9],
    "best": [1e9, null, -5, 12],
    "difficulty": 99,
    "intel": -50,
    "totalKills": 420.8,
    "options": {"sound": "yes", "music": false, "classical": true, "extra": true},
    "research": {"ordnance_dmg": 99, "fake_node": 5, "cmd_bunker": -2},
    "career": {"deck": [0, 0, 999, -1, 1, "x", 2], "waves": -10, "licences": [14, 14, 99]}
  }`);
  const clean = sanitizeProfile(malicious);

  assert.equal(({} as Record<string, unknown>).polluted, undefined);
  assert.equal('unknownKey' in clean, false);
  assert.deepEqual(clean.stars, [3, 0, 0, 2]);
  assert.deepEqual(clean.best, [1e7, 0, 0, 12]);
  assert.equal(clean.difficulty, 2);
  assert.equal(clean.intel, 0);
  assert.equal(clean.totalKills, 420);
  assert.equal(clean.options.sound, true);
  assert.equal(clean.options.music, false);
  assert.equal(clean.options.classical, true);
  assert.equal('extra' in clean.options, false);
  assert.equal(clean.research.ordnance_dmg, 3);
  assert.equal('fake_node' in clean.research, false);
  assert.equal('cmd_bunker' in clean.research, false);
  assert.ok(clean.career);
  assert.deepEqual(clean.career!.deck, [0, 1, 2]);
  assert.equal(clean.career!.waves, 0);
  assert.deepEqual(clean.career!.licences, [14]);
});

test('sanitizeProfile safely handles primitives and null', () => {
  for (const bad of [null, undefined, 42, 'str', []]) {
    const p = sanitizeProfile(bad);
    assert.deepEqual(p.stars, [0, 0, 0, 0]);
    assert.equal(p.difficulty, 1);
  }
});

test('next.config.ts disables poweredByHeader and sets all 5 security headers', async () => {
  assert.equal(config.poweredByHeader, false);
  assert.equal(typeof config.headers, 'function');
  const rules = await config.headers!();
  assert.ok(rules.length > 0);
  const map = new Map(rules[0].headers.map(h => [h.key, h.value]));
  for (const key of [
    'Content-Security-Policy',
    'X-Content-Type-Options',
    'X-Frame-Options',
    'Referrer-Policy',
    'Permissions-Policy'
  ]) {
    assert.ok(map.get(key), `missing security header: ${key}`);
  }
});

test('atmosphere renders all 4 missions cleanly without Olympus Sanctum red Maw bleed', () => {
  Object.assign(globalThis, {
    document: { createElement: () => Object.assign(createCanvas(1, 1), { addEventListener() {} }) }
  });
  const canvas = createCanvas(W, H);
  const c = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;
  for (let m = 0; m < 4; m++) {
    const r = new Run(m, false, 1);
    r.time = 2.5;
    c.clearRect(0, 0, W, H);
    drawGroundAtmosphere(c, r);
    drawAirAtmosphere(c, r, 0, defaults);
    if (m === 3) {
      // Top-center sky/cliff strip on Olympus Sanctum should be warm golden/dark, not heavy Maw red.
      const px = c.getImageData(W / 2, 10, 1, 1).data;
      assert.ok(px[0] <= 120 || px[1] >= px[0] * 0.65, `unexpected heavy red bleed on Olympus Sanctum: [${px.join(',')}]`);
    }
  }
});

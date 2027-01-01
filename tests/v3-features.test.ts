import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas} from '@napi-rs/canvas';
import {defaults,guns,H,W} from '../game/data';
import {drawAirAtmosphere,drawGroundAtmosphere} from '../game/atmosphere';
import {ScorchLayer} from '../game/scorch';
import {AMMO,CORE,MINE,REPAIR,cardInsight,category} from '../game/frontier';
import type {FrontierPlan} from '../game/frontier-plan';
import {awardIntel,computeResearch,nextCost,spentIntel,type ResearchLevels} from '../game/research';
import {sites} from '../game/route';
import {Run,stats} from '../game/sim';
import {Stage} from '../game/stage';
import {flight} from '../game/travel';

test('Mars Command Research bonuses apply cleanly to Run, towers, road cap and rerolls', () => {
  const levels: ResearchLevels = {
    ordnance_dmg: 2,
    ordnance_blast: 2,
    ordnance_ap: 2,
    eng_road: 3,
    eng_link: 2,
    eng_salvage: 2,
    cmd_bunker: 3,
    cmd_uplink: 2,
    cmd_logistics: 2
  };
  const b = computeResearch(levels);
  assert.equal(b.bunkerBonus, 6);
  assert.equal(b.roadCapBonus, 3);
  assert.equal(b.extraRerolls, 1);
  assert.ok(spentIntel(levels) > 0);
  assert.equal(nextCost(levels, 'eng_road'), null);
  assert.ok(awardIntel({cleared: 8, kills: 120, won: true, stars: 3, difficulty: 1, endless: false, reclaimed: 2}) > 100);

  const base = new Run(0, false, 1, true, true, 19);
  const boosted = new Run(0, false, 1, true, true, 19, levels);
  assert.equal(boosted.maxLives, 26);
  assert.equal(boosted.lives, 26);
  assert.equal(boosted.money, base.money + 70);
  assert.equal((boosted.plan as FrontierPlan).budget, (base.plan as FrontierPlan).budget + 1);
  assert.equal(boosted.frontier!.bonusDraws, 1);

  // Place a rear Hellfire behind the starter Shredder to activate Fire-Control Link!
  assert.ok(boosted.frontier!.choose(2, 8));
  const anchor = boosted.tower(18)!;
  const mortar = boosted.tower(8)!;
  assert.ok(anchor.linkedPair && mortar.linkedPair);
  assert.ok(stats(anchor).power > stats(base.tower(18)!).power);
  assert.ok(stats(anchor).delay < stats(base.tower(18)!).delay);

  // Verify freshReroll consumes extraRerolls on next wave drop
  boosted.begin();
  boosted.queue = [];
  boosted.step(1 / 60);
  boosted.step(1.3);
  assert.equal(boosted.frontier!.bonusDraws, 1);
  assert.ok(boosted.frontier!.freshReroll());
  assert.equal(boosted.frontier!.bonusDraws, 0);
  assert.ok(!boosted.frontier!.freshReroll());
});

test('extending the Frontier road reclaims Martian landmarks and activates magma fissures', () => {
  const r = new Run(0, false, 1, true, true, 7, {eng_salvage: 1});
  const f = r.frontier!;
  const p = f.plan;
  assert.equal(f.landmarks.length, 4);
  assert.equal(f.reclaimedCount, 0);
  assert.ok(f.choose(1, 16));

  // Push road northwest toward cell 4 (Magma Fissure) and 11 (Drill Rig #4)
  r.wave = 5;
  assert.ok(p.edit());
  for (const tile of [25, 24, 14]) p.pave(tile); // 14 is blocked; go around via 25,24,23,13
  assert.ok(p.pave(23) && p.pave(13) && p.lock());
  const fissure = f.landmarks.find(l => l.cell === 4)!;
  const salvage = f.landmarks.find(l => l.cell === 11)!;
  assert.ok(fissure.reclaimed, 'Magma fissure should be reclaimed when within revealed zone');
  assert.ok(salvage.reclaimed, 'Mining rig should be reclaimed when road reaches D2');
  assert.ok(f.reclaimedCount >= 2);
  assert.ok(r.money >= 50 + 75 + 40, 'Salvage landmark + reclamation research should award credits');

  // Verify active magma fissure scorches passing ground demons
  r.begin();
  r.towers.forEach(t => t.cooldown = 99);
  const pos = sites[4];
  const victim = r.spawn(0);
  victim.x = pos.x;
  victim.y = pos.y + 40;
  const hpBefore = victim.hp;
  f.tickLandmarks(0.5);
  assert.ok(victim.hp < hpBefore && victim.burn > 0);
});

test('boss battlefield mutations create terrain scars and EMP-stun nearby Frontier turrets', () => {
  const r = new Run(0, false, 1, true, true, 23);
  const f = r.frontier!;
  assert.ok(f.choose(1, 17));
  r.begin();
  r.queue = [{kind: 0, at: 999}];
  r.towers.forEach(t => t.cooldown = 99);

  // Spawn The Warden right near the starter Shredder & Frostbite and trigger its seismic charge at 3.8s
  const warden = r.spawn(9, 120);
  assert.ok(r.alert && r.alert.title === 'The Warden');
  warden.age = 3.79;
  r.advance(warden, 0.05);
  assert.ok(r.scars.some(s => s.kind === 'fault'), 'Warden should tear a magma fault scar');
  assert.ok(r.towers.some(t => (t.stun ?? 0) > 0), 'Warden should briefly EMP-stun nearest Frontier turret');

  // Spawn Malachar and push below 55% HP to trigger Rift Cataclysm
  const malachar = r.spawn(11, 20);
  malachar.hp = malachar.max * 0.5;
  r.advance(malachar, 0.05);
  assert.ok(malachar.mutated, 'Malachar should trigger Rift Cataclysm below 55% HP');
  assert.ok(r.scars.some(s => s.kind === 'crater'), 'Malachar should leave a hellfire crater');
});

test('supply drop categories and live insights cover Weapons, Engineering and Technology', () => {
  const r = new Run(0, false, 1, true, true, 5);
  assert.equal(category(0), 'weapons');
  assert.equal(category(2), 'weapons');
  assert.equal(category(MINE), 'engineering');
  assert.equal(category(AMMO), 'technology');
  assert.equal(category(CORE), 'technology');
  assert.equal(category(REPAIR), 'technology');
  for (const id of [0, 1, 2, 5, MINE, AMMO, CORE, REPAIR]) {
    const text = cardInsight(r, id);
    assert.ok(text.length > 8, `Expected useful insight for card ${id}`);
  }
  assert.equal(guns.length, 20);
});

test('demons targeted lethally by Barrage keep moving naturally until missiles impact', () => {
  const r = new Run(0, false, 1);
  const stage = (r.listener = new Stage());
  stage.audible = false;
  r.money = 500;
  assert.ok(r.build(0, 8)); // Barrage
  r.begin();
  r.queue = [{kind: 0, at: 999}];
  const target = r.spawn(0, 180);
  target.hp = 40; // Lethal to a single Barrage missile
  const startDist = target.dist;
  const startX = target.x;

  r.fire(r.towers[0]);
  assert.equal(target.hp, 0);

  // Advance halfway through missile flight — demon MUST keep striding forward!
  const steps = Math.floor((flight[8] * 0.65) * 60);
  for (let i = 0; i < steps; i++) {
    r.advanceEffects(1 / 60);
    stage.update(r, false);
  }
  const midUnits: number[] = [];
  stage.dying(u => midUnits.push(u.dist));
  assert.equal(midUnits.length, 1, 'Doomed demon should remain visible while Barrage missile is in flight');
  assert.ok(target.dist > startDist + 10, `Expected demon to keep moving during Barrage flight (${startDist} -> ${target.dist})`);
  assert.ok(target.x > startX + 8, 'Visual x position should continue advancing along road');

  // Finish flight — missile impacts and demon disappears cleanly
  for (let i = 0; i < 20; i++) {
    r.advanceEffects(1 / 60);
    stage.update(r, false);
  }
  const afterImpact: number[] = [];
  stage.dying(u => afterImpact.push(u.id));
  assert.equal(afterImpact.length, 0);
});

test('rapid kills increment the Carnage Streak and track bestStreak', () => {
  const r = new Run(0, false, 1);
  r.begin();
  r.queue = [{kind: 0, at: 999}];
  for (let i = 0; i < 6; i++) {
    const e = r.spawn(0, 100 + i * 5);
    r.hit(e, 9999);
  }
  assert.equal(r.streak, 6);
  assert.equal(r.bestStreak, 6);
  r.advanceEffects(2.0);
  assert.equal(r.streak, 0);
  assert.equal(r.bestStreak, 6);
});

test('ScorchLayer stamps persistent decals, weathers cleanly, and biome atmosphere renders all missions', () => {
  const prevDoc = (globalThis as {document?: unknown}).document;
  (globalThis as {document?: unknown}).document = {
    createElement: () => Object.assign(createCanvas(1, 1), {addEventListener() {}})
  };
  try {
    const scorch = new ScorchLayer();
    const canvas = createCanvas(W, H);
    const ctx = canvas.getContext('2d') as unknown as CanvasRenderingContext2D;

    scorch.stamp(320, 420, 'blast', 88, 1);
    scorch.stamp(480, 420, 'frost', 64, 2);
    scorch.stamp(640, 420, 'acid', 68, 3);
    scorch.stamp(800, 420, 'plasma', 42, 4);
    scorch.stamp(960, 420, 'slag', 34, 5);
    scorch.stamp(1120, 420, 'buckshot', 52, 6);
    scorch.draw(ctx);

    const beforeWeather = ctx.getImageData(250, 360, 140, 120).data.some((v, i) => i % 4 === 3 && v > 20);
    assert.ok(beforeWeather, 'Expected persistent blast scorch pixels on canvas');

    scorch.weather();
    ctx.clearRect(0, 0, W, H);
    scorch.draw(ctx);
    const afterWeather = ctx.getImageData(250, 360, 140, 120).data.some((v, i) => i % 4 === 3 && v > 15);
    assert.ok(afterWeather, 'Expected weathered scorch decal to remain visible');

    scorch.clear();
    ctx.clearRect(0, 0, W, H);
    scorch.draw(ctx);
    const afterClear = ctx.getImageData(250, 360, 140, 120).data.some((v, i) => i % 4 === 3 && v > 0);
    assert.ok(!afterClear, 'Expected cleared ScorchLayer to leave zero alpha pixels');

    // Verify ground + air biome atmosphere across all 3 missions with Overdrive & Boss active.
    for (const mission of [0, 1, 2]) {
      const r = new Run(mission, false, 1, true, true, 11);
      r.begin();
      r.boost = 5;
      r.spawn(9 + mission, 160);
      r.advanceEffects(0.4);
      ctx.clearRect(0, 0, W, H);
      drawGroundAtmosphere(ctx, r);
      drawAirAtmosphere(ctx, r, 0.7, defaults);
      const rendered = ctx.getImageData(0, 0, 220, 220).data.some((v, i) => i % 4 === 3 && v > 0);
      assert.ok(rendered, `Expected atmosphere pixels for mission ${mission}`);
    }
  } finally {
    if (prevDoc === undefined) delete (globalThis as {document?: unknown}).document;
    else (globalThis as {document?: unknown}).document = prevDoc;
  }
});

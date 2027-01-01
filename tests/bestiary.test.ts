import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bossIds,foes,isAir,isBoss} from '../game/data';
import {Run,stats} from '../game/sim';
import {evaluateReaction} from '../game/reactions';

test('bestiary has 20 demons, 6 distinct bosses, and 2 airborne horrors',()=>{
  assert.equal(foes.length,20);
  assert.deepEqual(bossIds,[9,10,11,17,18,19]);
  for(const id of bossIds)assert.ok(isBoss(id),foes[id].name);
  assert.ok(!isBoss(12)&&!isBoss(16));
  assert.ok(isAir(3)&&isAir(13)&&!isAir(15));
});

test('Broodmother takes bonus fire damage and spawns Mawlings only if uncauterized',()=>{
  const cold=new Run(0,false,1);
  cold.build(0,0);
  const b1=cold.spawn(12,215);
  cold.hit(b1,b1.max*2,cold.towers[0]);
  assert.equal(cold.enemies.filter(e=>e.kind===7&&e.spawned).length,2);

  const hot=new Run(0,false,1);
  hot.build(0,4);
  const b2=hot.spawn(12,215);
  assert.equal(evaluateReaction(b2,4).mult,1.6);
  b2.burn=2;
  hot.hit(b2,b2.max*2,hot.towers[0]);
  assert.equal(hot.enemies.filter(e=>e.kind===7&&e.spawned).length,0);
});

test('Dread Shrieker is airborne and weak to Arc coil & Valkyrie Bay',()=>{
  const r=new Run(0,false,1);
  r.build(0,2); // Hellfire (ground only)
  r.build(1,3); // Arc coil
  const s=r.spawn(13,215);
  r.hit(s,500,r.towers[0]);
  assert.equal(s.hp,s.max);
  assert.equal(evaluateReaction(s,3).mult,1.5);
  assert.equal(evaluateReaction(s,19).mult,1.5);
});

test('Brimstone Hulk resists fire and suffers catastrophic Thermal Shock from Ice',()=>{
  const r=new Run(0,false,1);
  r.build(0,4); // Scorcher (fire)
  r.build(1,1); // Frostbite (ice)
  const h=r.spawn(14,215);
  assert.equal(evaluateReaction(h,4).mult,0.35);
  r.hit(h,100,r.towers[1]);
  assert.ok(h.acid>0&&(h.brittle??0)>0);
  assert.equal(evaluateReaction(h,1).mult,2.2);
});

test('Void Leech blocks energy beams until Kinetic or Acid shatters its Null Shield',()=>{
  const r=new Run(0,false,1);
  r.money=1000;
  assert.ok(r.build(0,7)); // Redline (energy)
  assert.ok(r.build(1,15)); // Harpoon (kinetic)
  const l=r.spawn(15,215);
  assert.equal(l.shield,1);
  l.hp=l.max-50;
  const rxEnergy=evaluateReaction(l,7);
  assert.equal(rxEnergy.mult,0.45);
  assert.ok((rxEnergy.heal??0)>0);
  r.hit(l,50,r.towers[1]); // Harpoon shatters shield
  assert.equal(l.shield,0);
  assert.ok((l.shieldDown??0)>0);
  assert.equal(evaluateReaction(l,7).mult,1);
});

test('Plague Butcher regenerates flesh until purified by Acid or Solar',()=>{
  const r=new Run(0,false,1);
  r.build(0,6); // Blight (acid)
  const p=r.spawn(16,215);
  p.hp=p.max-200;
  const before=p.hp;
  r.advance(p,1);
  assert.ok(p.hp>before);
  r.hit(p,50,r.towers[0]); // Purify
  assert.ok((p.antiHeal??0)>0);
  const afterPurify=p.hp;
  r.advance(p,.5);
  assert.equal(p.hp,afterPurify);
});

test('new bosses execute devour, adaptive molt, and shatterable Eclipse Aegis reactions',()=>{
  // Goremaw (17): devours nearby minion unless seared
  const r1=new Run(0,false,1);
  const g=r1.spawn(17,240),prey=r1.spawn(0,220);
  g.hp=g.max*.6;g.pulse=5;
  r1.advance(g,.05);
  assert.equal(prey.hp,0);
  assert.ok(g.hp>g.max*.6);
  assert.equal(evaluateReaction(g,14).mult,1.45);

  // Vexis (18): flips weakness on molt at 50% HP
  const r2=new Run(0,false,1);
  const v=r2.spawn(18,215);
  assert.equal(evaluateReaction(v,6).mult,1.5);
  assert.equal(evaluateReaction(v,1).mult,1);
  v.hp=v.max*.4;
  r2.advance(v,.05);
  assert.ok(v.molted);
  assert.equal(evaluateReaction(v,6).mult,0.65);
  assert.equal(evaluateReaction(v,1).mult,1.55);

  // Azrael (19): Eclipse Aegis blocks heavy shells, shatters against beams/arcs/Sunlance
  const r3=new Run(0,false,1);
  r3.build(0,14); // Sunlance
  const a=r3.spawn(19,215);
  a.hp=a.max*.6;
  r3.advance(a,.05);
  assert.ok((a.aegis??0)>0);
  assert.equal(evaluateReaction(a,5).mult,0.4);
  const pre=a.hp;
  r3.hit(a,stats(r3.towers[0]).power,r3.towers[0]);
  assert.equal(a.aegis,0);
  assert.ok((a.stagger??0)>0&&(a.brittle??0)>0);
  assert.ok(pre-a.hp>stats(r3.towers[0]).power+300);
});

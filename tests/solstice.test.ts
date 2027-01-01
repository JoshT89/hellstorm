import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,guns,missions} from '../game/data';
import {PURGE_GRID} from '../game/grid';
import {CHRONO,PYRE,dropSprite} from '../game/frontier';
import {migrate,bank} from '../game/career';
import {Run,stats} from '../game/sim';
import {FrontierPlan} from '../game/frontier-plan';

test('all 6 new weapons (14..19) execute distinct mechanics and evolutions',()=>{
  assert.equal(guns.length,20);
  // 14: Sunlance bonus vs burning foes
  {
    const r=new Run(0,false,1);
    r.build(0,14);const t=r.towers[0];
    const normal=r.spawn(8,215),burning=r.spawn(8,215);
    normal.hp=normal.max=2000;burning.hp=burning.max=2000;burning.burn=3;
    r.fire(t);
    assert.ok(burning.max-burning.hp>(normal.max-normal.hp)*1.3);
  }
  // 15: Harpoon ignores armour & yanks ground foes backward
  {
    const r=new Run(0,false,1);
    r.build(0,15);const t=r.towers[0];
    const tank=r.spawn(8,215);tank.hp=tank.max=2000;
    const beforeDist=tank.dist;
    r.fire(t);
    assert.equal(tank.max-tank.hp,stats(t).power);
    assert.ok(tank.dist<beforeDist);
  }
  // 16: Magma Vat spawns persistent burning lava pool
  {
    const r=new Run(0,false,1);
    r.build(0,16);const t=r.towers[0];
    r.spawn(8,215);
    r.fire(t);
    assert.equal(r.fires.length,1);
    assert.ok((r.fires[0].left??0)>3);
  }
  // 17: Prism Disc bounces across multiple targets and shatters chilled foes
  {
    const r=new Run(0,false,1);
    r.build(0,17);const t=r.towers[0];
    const pack=[215,205,195,185].map(d=>{const e=r.spawn(0,d);e.hp=e.max=1000;return e});
    pack[0].slow=2;
    r.fire(t);
    assert.ok(pack.every(e=>e.hp<e.max));
    assert.ok(pack[0].max-pack[0].hp>pack[1].max-pack[1].hp);
  }
  // 18: War Drum damages enemies and energizes adjacent allied towers
  {
    const r=new Run(0,false,1);
    r.build(0,18);r.build(1,0);
    const drum=r.towers[0],ally=r.towers[1];
    ally.x=drum.x+100;ally.y=drum.y;
    const baseDelay=stats(ally).delay;
    r.spawn(0,215);
    r.fire(drum);
    assert.ok((ally.auraTimer??0)>0);
    assert.ok(stats(ally).delay<baseDelay);
  }
  // 19: Valkyrie Bay strikes multiple flyers/runners with bonus damage
  {
    const r=new Run(0,false,1);
    r.build(0,19);const t=r.towers[0];
    const flier=r.spawn(3,215),runner=r.spawn(1,210);
    flier.hp=flier.max=1000;runner.hp=runner.max=1000;
    r.fire(t);
    assert.ok(flier.hp<flier.max&&runner.hp<runner.max);
    assert.ok(Math.abs((flier.max-flier.hp)-stats(t).power*1.35)<.01);
  }
});

test('Chrono Well and Solar Pyre traps work on ground, air & stop Blood Priest healing',()=>{
  assert.equal(dropSprite(CHRONO),6);
  assert.equal(dropSprite(PYRE),7);
  const r=new Run(0,false,1,true,true),f=r.frontier!,pad=f.minePads[0];
  f.deck=[CHRONO];
  assert.ok(f.choose(CHRONO,pad));
  const wraith=r.spawn(5,136);
  f.checkMines(.2);
  assert.ok((wraith.stasis??0)>0&&(wraith.brittle??0)>0&&wraith.hp<wraith.max);

  const r2=new Run(0,false,1,true,true),f2=r2.frontier!,pad2=f2.minePads[0];
  f2.deck=[PYRE];
  assert.ok(f2.choose(PYRE,pad2));
  const flyer=r2.spawn(3,136),priest=r2.spawn(6,136);
  priest.pulse=2.5;
  f2.checkMines(.2);
  assert.ok(flyer.hp<flyer.max&&flyer.acid>0);
  assert.ok(f2.inActivePyre(priest));
  const injured=r2.spawn(0,136);injured.hp=10;
  r2.advance(priest,.05);
  assert.equal(injured.hp,10);
});

test('Olympus Sanctum (mission 3) works and migrates 3-map legacy profiles cleanly',()=>{
  assert.equal(missions.length,4);
  assert.equal(missions[3].name,'Olympus Sanctum');
  const legacy={...fresh,stars:[3,2,1],best:[10,8,6],routeBest:[9,7,5],frontierBest:[12,10,8],career:undefined};
  const updated=migrate(legacy);
  assert.deepEqual(updated.stars,[3,2,1,0]);
  assert.deepEqual(updated.career!.tour,[0,0,0,0]);
  const r=new Run(3,false,1,true,true);
  assert.equal(r.map.name,'Olympus Sanctum');
  assert.ok(r.frontier!.plan.ready);
});

test('upgraded Frontier road builder offers 3-tile tactical shapes (U-Turn / S-Bend / Long Straight)',()=>{
  const r=new Run(0,false,1,true,true,1);
  const f=r.frontier!,p=f.plan;
  f.claimed=true;
  r.wave=2; // 4 banked tiles
  assert.ok(p.edit());
  const labels=p.pieceGroups();
  assert.ok(labels.includes('Straight'));
  assert.ok(labels.includes('Bend'));
  assert.ok(labels.includes('Long Straight')||labels.includes('U-Turn')||labels.includes('S-Bend'));
  p.selectGroup(labels[0]);
  assert.ok(p.piece&&p.preview.length>0);
});

test('Divine Purge mode uses 14x8 grid, all 20 weapons, and connecting to Divine Light destroys the gate',()=>{
  const r=new Run(0,false,1,true,true,1,undefined,undefined,true);
  const f=r.frontier!,p=f.plan as FrontierPlan;
  assert.equal(p.grid,PURGE_GRID);
  assert.equal(p.grid.sites.length,112);
  assert.ok(p.divineLight>=0);
  // Opening hand showcases new V.5.0 weapons (Sunlance, Prism Disc, War Drum).
  assert.deepEqual(f.deck,[14,17,18]);
  assert.ok(f.choose(14,[...p.free.keys()].find(i=>f.canPlace(14,i))!));
  // Earn enough waves to pave straight to the Divine Light.
  r.wave=6;
  assert.ok(p.edit());
  assert.ok(p.budget>=p.road.length+p.lightDistance);
  // Spawn an enemy to verify purge obliterates it.
  r.enemies.push(r.spawn(8,100));
  assert.ok(p.pave(p.divineLight));
  assert.ok(p.lock());
  assert.ok(r.purging);
  assert.equal(r.enemies.filter(e=>e.hp>0).length,0);
  for(let i=0;i<160&&!r.complete;i++)r.step(1/60);
  assert.equal(r.phase,'victory');
  const reward=bank(fresh,{mission:0,difficulty:1,endless:false,mode:'purge',won:true,stars:3,kills:10,cleared:6,reclaimed:0,guns:[14]});
  assert.equal(reward.save.purgeBest![0],6);
  assert.ok(reward.gains.intel>=90);
});

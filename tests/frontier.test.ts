import {test} from 'node:test';
import assert from 'node:assert/strict';
import {foes,guns,isBoss,missions} from '../game/data';
import {AMMO,CORE,MINE,REPAIR,SAW,SNARE,CHRONO,PYRE,isTrap} from '../game/frontier';
import {sites} from '../game/route';
import {Run,stats} from '../game/sim';

function start(mission=0,seed=17,endless=false){
  const r=new Run(mission,endless,1,true,true,seed);
  const f=r.frontier!;
  return {r,f,p:f.plan};
}

// Skip combat when exercising successive hands. Let the run itself issue
// the next drop so a missing wave transition cannot pass these checks.
function nextDrop(r:Run){
  r.begin();
  assert.equal(r.phase,'wave');
  r.queue=[];
  r.step(1/60);
  assert.ok(r.frontier!.flying);
  r.step(1.2);
  assert.ok(r.frontier!.drafting&&!r.frontier!.flying);
}

test('every initial drop offers three usable weapons and exactly one free placement',()=>{
  for(const mission of missions.keys())for(const kind of [1,2,3]){
    const {r,f,p}=start(mission);
    r.money=0;
    assert.equal(r.towers.length,1);
    assert.deepEqual(f.deck,[1,2,3]);
    const mount=[...p.free.keys()].find(i=>f.canPlace(kind,i))!;
    assert.ok(Number.isInteger(mount));
    assert.ok(!f.choose(kind,p.end)&&!f.choose(AMMO)&&!r.build(mount,0));
    r.begin();
    assert.equal(r.wave,0);
    assert.ok(f.choose(kind,mount)&&f.ready);
    assert.equal(r.tower(mount)?.kind,kind);
    assert.ok(!f.redraw()&&!f.choose(kind,mount));
    assert.ok(!r.build([...p.free.keys()][0],1));
    r.sell(r.tower(mount)!);
    assert.equal(r.towers.length,2);
    assert.equal(r.money,0);
  }
});

test('free redraw offers new options, preserves both hands and resets on level up',()=>{
  const {r,f}=start(),copy=start();
  const original=f.deck.slice(),credits=r.money;
  assert.ok(f.redraw()&&copy.f.redraw()&&f.rerolled);
  const alternate=f.deck.slice();
  assert.deepEqual(alternate,copy.f.deck);
  assert.ok(alternate.every(id=>!original.includes(id)));
  assert.ok(f.redraw()&&!f.rerolled);
  assert.deepEqual(f.deck,original);
  assert.ok(f.redraw());
  assert.deepEqual(f.deck,alternate);
  assert.ok(f.redraw());
  assert.equal(r.money,credits);
  assert.ok(f.choose(1,16));
  nextDrop(r);
  assert.ok(!f.rerolled&&f.deck.includes(MINE));
  assert.equal(f.level,2);
});

test('drafts stay playable as an endless board fills every mount and mine slot',()=>{
  for(const mission of missions.keys())for(const seed of [0,1,0xffffffff]){
    const {r,f,p}=start(mission,seed,true);
    // Isolate draft exhaustion from gate burn and its repair drops.
    Object.defineProperty(f,'pressure',{value:0});
    // Keep the starter road. Each weapon creates a new opportunity for
    // rear mounts, then all that remains is in-place tech.
    for(let turn=0;turn<=sites.length;turn++){
      const sitesFor=(kind:number)=>isTrap(kind)?f.minePads:[...p.free.keys()].filter(i=>p.allows(i,kind));
      const pool=[...guns.keys(),MINE,SAW,CHRONO,PYRE,...(r.groups.some(g=>g[0]===3)?[SNARE]:[])].filter(id=>sitesFor(id).length);
      for(let hand=0;hand<2;hand++){
        assert.equal(new Set(f.deck).size,f.deck.length);
        assert.equal(f.deck.length,Math.min(3,pool.length+2));
        for(const id of f.deck){
          if(id===AMMO||id===CORE)continue;
          assert.ok(sitesFor(id).some(i=>f.canPlace(id,i)),`unusable card ${id} on map ${mission}`);
        }
        if(pool.length)assert.ok(f.deck.some(id=>pool.includes(id)));
        if(!hand)assert.ok(f.redraw());
      }
      const pick=f.deck.find(id=>pool.includes(id));
      if(pick===undefined){
        assert.equal(p.free.size,0);
        assert.deepEqual(f.minePads,[]);
        assert.ok(f.choose(AMMO)&&f.ready);
        break;
      }
      assert.ok(f.choose(pick,sitesFor(pick)[0]));
      nextDrop(r);
    }
    assert.ok(f.ammo>0);
  }
});

test('a live wave advances XP, pauses for the supply flight and waits for a human choice',()=>{
  const {r,f}=start();
  assert.equal(f.level,1);
  assert.ok(f.choose(1,17));
  r.begin();
  assert.equal(f.progress,0);
  assert.ok(!f.redraw()&&!f.relocate(r.towers[0]));
  let progress=0;
  for(let i=0;i<60*45&&r.phase==='wave';i++){
    r.step(1/60,true);
    if(r.phase==='wave'){
      assert.ok(f.progress>=progress&&f.progress<=1);
      progress=f.progress;
    }
  }
  assert.ok(progress>0);
  assert.equal(r.cleared,1);
  assert.ok(f.flying&&f.drafting);
  assert.equal(f.progress,0);
  const mine=f.minePads[0],countdown=r.countdown;
  assert.ok(!f.redraw()&&!f.choose(MINE,mine));
  r.step(10,true);
  assert.ok(!f.flying&&f.drafting);
  assert.equal(r.countdown,countdown);
  assert.ok(f.choose(MINE,mine));
  r.step(countdown+.1,true);
  assert.equal(r.wave,2);
  assert.equal(f.level,2);
});

test('split enemies grant no extra XP or bounty but must still be cleared',()=>{
  const {r,f}=start();
  assert.ok(f.choose(3,17));
  r.begin();
  r.queue=[{kind:4,at:0},{kind:0,at:.5}];
  r.total=2;
  r.step(.01);
  const money=r.money;
  r.hit(r.enemies[0],10000);
  r.step(.01);
  assert.ok(r.enemies.length===2&&r.enemies.every(e=>e.spawned));
  assert.equal(f.progress,.5);
  for(const child of r.enemies)r.hit(child,10000);
  r.step(.01);
  assert.equal(f.progress,.5);
  assert.equal(r.money,money+foes[4].bounty);
});

test('sabot rounds and flux cores apply to existing and future guns, including upgrades',()=>{
  const {r,f}=start();
  const starter=r.towers[0];
  for(const id of [AMMO,CORE,AMMO]){
    f.deck=[id];
    assert.ok(f.choose(id)&&!f.choose(id));
    nextDrop(r);
  }
  assert.equal(stats(starter).power,Math.round(guns[0].damage*1.4));
  assert.equal(stats(starter).delay,guns[0].delay/1.18);
  assert.ok(!r.needsMod);
  f.deck=[1];
  assert.ok(f.choose(1,16));
  const ice=r.tower(16)!;
  assert.ok(r.upgrade(ice,2));
  assert.equal(stats(ice).power,Math.round(guns[1].damage*1.4));
  assert.equal(stats(ice).delay,guns[1].delay/1.45/1.18);
  const victim=r.spawn(0);
  r.fire(ice);
  assert.equal(victim.hp,victim.max-stats(ice).power);
  assert.equal(ice.damage,stats(ice).power);
  r.hit(victim,10000,ice);
  assert.equal(ice.damage,victim.max);
});

test('critical integrity guarantees a repair option and repairs never exceed the bunker cap',()=>{
  const {r,f}=start();
  assert.ok(f.choose(3,16));
  r.lives=12;
  r.charge=[12,23];
  nextDrop(r);
  assert.ok(f.deck.includes(REPAIR)&&f.choose(REPAIR));
  assert.deepEqual(r.charge,[0,0]);
  assert.equal(r.lives,18);
  nextDrop(r);
  f.deck=[REPAIR];
  assert.ok(f.choose(REPAIR));
  assert.equal(r.lives,20);
  nextDrop(r);
  assert.ok(!f.deck.includes(REPAIR));
});

test('relocation preserves the gun, blocks unsupported artillery and suspends auto waves',()=>{
  const {r,f,p}=start();
  const anchor=r.towers[0];
  assert.ok(f.choose(2,8));
  assert.ok(!f.relocate(anchor)&&!f.moving);
  nextDrop(r);
  f.deck=[1];
  assert.ok(f.choose(1,16));
  const mortar=r.tower(8)!;
  r.money=500;
  assert.ok(r.upgrade(mortar,1));
  const money=r.money,remaining=r.countdown;
  assert.ok(f.relocate(mortar)&&!f.ready);
  assert.ok(!f.move(16)&&!f.move(17)&&!r.upgrade(mortar));
  r.begin();
  r.step(10,true);
  assert.equal(r.wave,1);
  assert.equal(r.countdown,remaining);
  assert.ok(f.move(6)&&!f.move(15));
  assert.equal(r.tower(6),mortar);
  assert.equal(r.tower(8),undefined);
  assert.deepEqual([mortar.x,mortar.y,mortar.level,mortar.path],[sites[6].x,sites[6].y,2,1]);
  assert.equal(p.links.get(6)?.via,16);
  assert.equal(r.money,money);
  assert.ok(f.relocate(anchor)&&f.move(36));
});

test('Hellfire ignores Nightwings even during mixed packs, cluster blasts and napalm fires',()=>{
  for(const evolution of [0,1,2]){
    const {r,f}=start();
    assert.ok(f.choose(2,8));
    const mortar=r.tower(8)!;
    if(evolution){
      r.money=1000;
      assert.ok(r.upgrade(mortar)&&r.upgrade(mortar,evolution));
    }
    r.begin();
    r.towers[0].cooldown=10;
    const air=r.spawn(3,140);
    air.slow=2;
    r.fire(mortar);
    assert.equal(mortar.cooldown,0);
    assert.equal(r.fires.length,0);
    const ground=r.spawn(8,136);
    r.fire(mortar);
    assert.ok(mortar.cooldown>0&&ground.hp<ground.max);
    assert.equal(air.hp,air.max);
    const afterImpact=ground.hp;
    r.step(.02);
    if(evolution===1)assert.ok(ground.hp<afterImpact);
    assert.equal(air.hp,air.max);
    r.fire(r.towers[0]);
    assert.ok(air.hp<air.max);
  }
});

test('spike mines hit ground packs once per wave, spare fliers and track actual damage',()=>{
  const {r,f,p}=start();
  const pad=f.minePads[0],at=r.route.find(pt=>pt.x===sites[pad].x&&pt.y===sites[pad].y)!.dist;
  f.deck=[MINE];
  assert.ok(!f.choose(MINE,p.end)&&!f.choose(MINE,p.map.goal));
  assert.ok(f.choose(MINE,pad)&&!f.minePads.includes(pad));
  r.begin();
  r.towers[0].cooldown=10;
  const air=r.spawn(3,at);
  r.step(.01);
  assert.equal(f.spent.size,0);
  const weak=r.spawn(0,at),tank=r.spawn(8,at+100),far=r.spawn(0,at+210);
  r.step(.01);
  assert.equal(weak.hp,0);
  assert.equal(tank.hp,tank.max-480);
  assert.equal(air.hp,air.max);
  assert.equal(far.hp,far.max);
  assert.equal(f.mineDamage,480+weak.max);
  const late=r.spawn(0,at);
  r.step(.01);
  assert.equal(late.hp,late.max);
  assert.equal(r.effects.filter(fx=>fx.type==='mine').length,1);
  r.enemies=[];
  r.queue=[];
  r.step(.01);
  assert.equal(f.spent.size,0);
  r.step(1.2);
  f.deck=[MINE,CORE];
  assert.ok(!f.choose(MINE,pad)&&f.choose(CORE));
  r.begin();
  const again=r.spawn(0,at);
  r.step(.01);
  assert.ok(f.spent.has(pad)&&again.hp===0);
});

test('ambushes use the forecast breach every fourth wave and keep bosses at the gate',()=>{
  for(const wave of [3,4,5,8,20]){
    const {r,f}=start(0,0,true);
    assert.ok(f.choose(3,16));
    r.wave=wave-1;
    const breach=f.ambush;
    assert.equal(!!breach,wave%4===0);
    r.begin();
    assert.equal(f.ambush,breach);
    for(const [i,entry] of r.queue.entries()){
      const flank=breach&&!isBoss(entry.kind)&&i%3===1;
      assert.equal(entry.dist,flank?breach.dist:0);
    }
    if(wave===4){
      const second=r.queue[1];
      r.step(second.at+.001);
      assert.ok(r.enemies.some(e=>e.dist>=breach!.dist));
      assert.ok(r.enemies.some(e=>e.dist<breach!.dist));
    }
  }
});

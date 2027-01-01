import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Run,stats} from '../game/sim';
import {fresh,guns} from '../game/data';
import {operations,prepare} from '../game/career';
import {MINE,SNARE,SAW,CHRONO,PYRE,AMMO,CORE,REPAIR,dropSprite} from '../game/frontier';

test('Skybreaker prioritises air and bursts across the flock, then fires at ground targets',()=>{
  const r=new Run(0,false,1);
  assert.ok(r.build(0,12));
  const t=r.towers[0],power=stats(t).power;
  const tank=r.spawn(8,260),one=r.spawn(3,218),two=r.spawn(3,176);
  t.target=1;
  r.fire(t);
  assert.equal(tank.hp,tank.max);
  for(const e of [one,two])assert.equal(e.hp,e.max-2*power);
  r.enemies=[tank];
  r.fire(t);
  assert.ok(tank.hp<tank.max);
});

test('Breach Hammer checks its ground cone and close-range bonus',()=>{
  const r=new Run(0,false,1);
  assert.ok(r.build(0,13));
  const t=r.towers[0];
  const [near,far,side,air]=[0,0,0,3].map((k,i)=>{
    const e=r.spawn(k,210-i);
    e.hp=e.max=1000;e.x=t.x+(i===2?0:i===1?200:150);e.y=t.y+(i===2?150:0);
    return e;
  });
  r.fire(t);
  assert.equal(near.max-near.hp,stats(t).power*1.6);
  assert.equal(far.max-far.hp,stats(t).power);
  assert.equal(side.hp,side.max);
  assert.equal(air.hp,air.max);
});

test('road traps ignore the wrong targets, persist for later troops and reset between waves',()=>{
  for(const id of [SNARE,SAW]){
    const r=new Run(0,false,1,true,true),f=r.frontier!,pad=f.minePads[0];
    f.deck=[id];
    assert.ok(f.choose(id,pad));
    assert.ok(!f.minePads.includes(pad));
    const air=id===SNARE;
    const wrong=r.spawn(air?8:3,136);
    f.checkMines(.1);
    assert.ok(!f.spent.has(pad));
    const first=r.spawn(air?3:8,136);
    f.checkMines(.2);
    assert.equal(first.max-first.hp,air?17:25);
    assert.equal(first.slow>0,air);
    assert.equal(wrong.hp,wrong.max);
    const next=r.spawn(air?3:8,136);
    f.checkMines(.2);
    assert.ok(next.hp<next.max);
    f.checkMines(5);
    assert.ok(f.spent.has(pad)&&!f.activeTraps.has(pad));
    f.next();
    assert.ok(!f.spent.has(pad));
    assert.equal(f.traps.get(pad),id);
  }
});

test('Skybreaker evolutions separate wide flak from a second targeted round',()=>{
  for(const path of [1,2]){
    const r=new Run(0,false,1,true,true);
    assert.ok(r.frontier!.choose(1,17));
    const tower=r.towers[0];
    tower.kind=12;
    r.money=1000;
    assert.ok(r.upgrade(tower,1)&&r.upgrade(tower,path));
    const flock=[275,250,125].map(dist=>r.spawn(3,dist));
    for(const e of flock)e.hp=e.max=2000;
    r.fire(tower);
    const dmg=stats(tower).power*2;
    assert.deepEqual(flock.map(e=>e.max-e.hp),path===1?[dmg,dmg,dmg]:[dmg,dmg*2,0]);
  }
});

test('Breach Hammer can trade knockback for armour penetration',()=>{
  for(const path of [1,2]){
    const r=new Run(0,false,1,true,true),f=r.frontier!;
    f.deck=[13];
    assert.ok(f.choose(13,17));
    const tower=r.tower(17)!;
    r.money=1000;
    assert.ok(r.upgrade(tower,1)&&r.upgrade(tower,path));
    const e=r.spawn(8,136);
    r.fire(tower);
    assert.equal(e.dist,path===1?71:136);
    assert.ok(Math.abs(e.max-e.hp-stats(tower).power*1.6*(path===1?.55:1))<.01);
  }
});

test('each new mission loans its turret and offers the matching trap after wave one',()=>{
  assert.equal(MINE,guns.length);
  assert.deepEqual([MINE,SNARE,SAW,CHRONO,PYRE,AMMO,CORE,REPAIR].map(dropSprite),[0,4,5,6,7,1,2,3]);
  for(const [kind,id] of [[12,SNARE],[13,SAW]]){
    const i=operations.findIndex(o=>o.gun===kind);
    const r=new Run(operations[i].map,false,0,true,true,2,{},prepare(fresh,i));
    const f=r.frontier!;
    assert.equal(f.deck[0],kind);
    assert.ok(f.choose(kind,[...f.plan.free.keys()].find(p=>f.canPlace(kind,p))));
    r.begin();r.queue=[];r.step(.02);f.skipFlight();
    assert.ok(f.deck.includes(id));
    assert.ok(f.choose(id,f.minePads[0]));
  }
});

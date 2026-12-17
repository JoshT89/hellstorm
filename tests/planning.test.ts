import {test} from "node:test";
import assert from "node:assert/strict";
import {guns,missions} from "../game/data";
import {Run,distance,stats} from "../game/sim";

function redfall(){
  const r=new Run(0,false,1,true);
  const p=r.plan!;
  assert.ok(p.pave(p.map.goal));
  assert.ok(p.lock());
  return {r,p};
}

test("each map requires a confirmed route before building or starting a wave",()=>{
  for(const m of missions.keys()){
    const r=new Run(m,false,1,true),p=r.plan!;
    assert.deepEqual(p.road,p.map.start);
    assert.ok(!p.lock()&&!p.cancel());
    r.begin();
    assert.equal(r.wave,0);
    p.highlight(p.map.goal);
    assert.deepEqual(p.road,p.map.start);
    const preview=p.preview;
    assert.ok(p.pave(p.map.goal));
    assert.ok(p.ready);
    r.begin();
    assert.equal(r.wave,0);
    assert.ok(!r.build(10,0));
    assert.ok(p.lock());
    assert.deepEqual(r.route,preview);
    assert.ok(p.free.size>0);
    r.begin();
    assert.equal(r.wave,1);
    assert.ok(!p.edit()&&!p.reset()&&!p.undo()&&!p.pave(3));
  }
});

test("a two-tile bend can be previewed, undone and confirmed for actual movement",()=>{
  const {r,p}=redfall();
  const original=p.road.slice(),straight=r.route;
  assert.ok(p.edit());
  assert.ok(p.detours.has(11));
  p.highlight(11);
  const preview=p.preview;
  assert.ok(p.pave(11));
  assert.equal(p.road.length,original.length+2);
  assert.equal(r.route,straight);
  assert.ok(p.undo());
  assert.deepEqual(p.road,original);
  assert.ok(p.pave(11)&&p.lock());
  assert.deepEqual(r.route,preview);
  assert.ok(r.route.at(-1)!.dist>straight.at(-1)!.dist);
  r.begin();
  const bend=r.route.find(point=>point.y<400)!;
  const demon=r.spawn(0,bend.dist);
  assert.deepEqual([demon.x,demon.y],[bend.x,bend.y]);
});

test("a reroute that strands existing guns cannot be confirmed and cancel restores all links",()=>{
  const {r,p}=redfall();
  assert.ok(r.build(12,0)&&r.build(2,2));
  const original=p.road.slice(),route=r.route,links=new Map(p.links),money=r.money;
  assert.ok(p.edit()&&p.reset());
  assert.ok(!r.upgrade(r.tower(12)!));
  assert.ok(!p.pave(12));
  // Bend below C3 so C2 no longer touches the road and C1 loses its anchor.
  for(const tile of [31,34,24,29])assert.ok(p.pave(tile));
  assert.ok(p.finished&&!p.ready);
  assert.deepEqual(p.disconnected.map(t=>t.pad),[12,2]);
  assert.ok(!p.lock());
  assert.ok(p.cancel());
  assert.deepEqual(p.road,original);
  assert.equal(r.route,route);
  assert.deepEqual(p.links,links);
  assert.equal(r.money,money);
});

test("only a linked rear site can deploy Longshot and selling its sole anchor is blocked",()=>{
  const {r,p}=redfall();
  const start=r.money;
  assert.ok(!r.build(10,5)&&!r.build(0,5)&&!r.build(0,0));
  assert.equal(r.money,start);
  assert.ok(r.build(10,0));
  assert.deepEqual(p.free.get(0),{type:"rear",via:10});
  assert.ok(!r.build(0,0)&&r.build(0,5));
  const anchor=r.tower(10)!,sniper=r.tower(0)!,spent=r.money;
  assert.ok(!p.canSell(anchor));
  r.sell(anchor);
  assert.equal(r.money,spent);
  assert.equal(r.tower(10),anchor);
  r.begin();
  const target=r.spawn(0,775);
  assert.ok(distance(target,sniper)>guns[5].range);
  r.fire(sniper);
  assert.ok(target.hp<target.max);
  r.sell(sniper);
  assert.ok(p.canSell(anchor));
  r.sell(anchor);
  assert.equal(r.towers.length,0);
  assert.ok(!p.free.has(0));
});

test("a mortar ignores a demon on a nearby bend and acquires a distant one",()=>{
  const {r,p}=redfall();
  assert.ok(p.edit()&&p.pave(11)&&p.lock());
  assert.ok(r.build(10,0)&&r.build(0,2));
  const mortar=r.tower(0)!;
  const {min,range}=stats(mortar);
  assert.ok(min>0&&range>min);
  r.begin();
  const closest=r.route.find(point=>distance(point,mortar)<min)!;
  const near=r.spawn(0,closest.dist);
  r.fire(mortar);
  assert.equal(near.hp,near.max);
  assert.equal(mortar.cooldown,0);
  const far=r.spawn(0,220);
  assert.ok(distance(far,mortar)>=min&&distance(near,far)>105);
  r.fire(mortar);
  assert.equal(near.hp,near.max);
  assert.ok(far.hp<far.max&&mortar.cooldown>0);
});

test("planning refunds the full upgrade cost only before the first wave",()=>{
  const {r}=redfall();
  const start=r.money;
  for(const beforeWave of [true,false]){
    assert.ok(r.build(10,0));
    const t=r.tower(10)!;
    assert.ok(r.upgrade(t,2));
    if(!beforeWave)r.begin();
    const refund=beforeWave?t.cost:Math.floor(t.cost*.8);
    assert.equal(r.refund(t),refund);
    r.sell(t);
    r.sell(t);
    assert.equal(r.money,start-t.cost+refund);
  }
});

test("route editing holds automatic waves and the new budget survives cancellation",()=>{
  const {r,p}=redfall();
  const initial=p.budget;
  assert.ok(r.build(10,0)&&r.build(0,2));
  r.begin();
  for(let i=0;i<60*40&&r.phase==="wave";i++)r.step(1/60,true);
  assert.equal(r.cleared,1);
  assert.ok(p.edit());
  assert.equal(p.budget,initial+2);
  const remaining=r.countdown;
  assert.ok(remaining>0);
  r.step(remaining+1,true);
  assert.equal(r.wave,1);
  assert.equal(r.countdown,remaining);
  assert.ok(p.cancel());
  r.step(remaining+.1,true);
  assert.equal(r.wave,2);
});

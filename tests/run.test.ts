import {test} from "node:test";
import assert from "node:assert/strict";
import {Run,stats} from "../game/sim";
import {bossIds,guns,foes,isBoss,missions} from "../game/data";
import {play} from "../tools/balance";

test("all campaign maps are beatable on all three settings without external currency",()=>{
  for(let m=0;m<missions.length;m++)for(let d=0;d<3;d++){
    // The Maw needs anti-air coverage; Olympus Sanctum brings Sunlance to counter Goremaw, Butchers & Azrael.
    const {r,log}=play(m,d,[2,1,3,6,m===3?14:m===2?5:2,7,5,11],true,1);
    assert.equal(r.phase,"victory","map "+m+" difficulty "+d+" lives / towers / money "+log.join(" "));
    assert.equal(r.cleared,r.map.waves.length);
    assert.ok(r.money>=0&&r.stars>0);
  }
});

test("the campaign includes all demons, and every tower can attack",()=>{
  const seen=new Set(missions.flatMap(m=>m.waves.flatMap(groups=>groups.map(g=>g[0]))));
  assert.equal(seen.size,foes.length);
  for(const [i] of guns.entries()){
    const r=new Run(0,false,1);
    assert.equal(r.build(0,i),true);
    const e=r.spawn(0,215);
    r.fire(r.towers[0]);
    assert.ok(e.hp<e.max,guns[i].name);
  }
});

test("upgrading cannot duplicate credits or change an existing branch",()=>{
  const r=new Run(0,false,1);
  assert.ok(r.build(2,0));
  assert.ok(!r.build(2,0)&&!r.build(1,11));
  const t=r.towers[0],base=stats(t);
  assert.ok(r.upgrade(t,2));
  assert.ok(stats(t).range>base.range&&stats(t).delay<base.delay);
  assert.ok(r.upgrade(t,1));
  assert.equal(t.path,2);
  assert.ok(!r.upgrade(t));
  const payout=stats(t).refund,money=r.money;
  r.sell(t);r.sell(t);
  assert.equal(r.money,money+payout);
  assert.equal(r.towers.length,0);
});

test("strike cooldown uses combat time, and a mod is offered only once",()=>{
  const r=new Run(0,false,1);
  assert.ok(!r.activate(0,{x:200,y:442}));
  r.begin();
  const e=r.spawn(0,200);
  assert.ok(r.activate(0,e));
  assert.ok(!r.activate(0,e));
  assert.equal(r.kills,1);
  r.wave=3;r.queue=[];r.step(.01);
  assert.ok(r.needsMod);
  const before=r.money;
  r.step(15,true);
  assert.equal(r.phase,"build");
  r.install(1);r.install(1);r.install(2);
  assert.equal(r.money,before+150);
  assert.equal(r.mod,1);
  r.step(6,true);
  assert.equal(r.number,4);
  assert.equal(r.charge[0],35.99);
});

test("an undefended bunker falls and the run stops accepting commands",()=>{
  const r=new Run(0,false,1);
  r.begin();
  for(let i=0;i<12000&&!r.complete;i++)r.step(1/60,true);
  assert.equal(r.phase,"defeat");
  assert.equal(r.lives,0);
  assert.ok(!r.build(0,0));
  r.begin();
  assert.equal(r.phase,"defeat");
});

test("endless mode keeps generating valid packs and cycles through bosses",()=>{
  const r=new Run(0,true,1);
  for(let wave=1;wave<=50;wave++){
    r.wave=wave-1;
    const groups=r.groups;
    assert.ok(groups.every(([type,count])=>!!foes[type]&&count>=1));
    assert.equal(groups.some(([type])=>isBoss(type)),wave%5===0);
    if(wave%5===0)assert.equal(groups[1][0],bossIds[(wave/5-1)%bossIds.length]);
  }
});

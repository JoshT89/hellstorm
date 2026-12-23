import {test} from 'node:test';
import assert from 'node:assert/strict';
import {bank,career,migrate,prepare,unlocked,type Checkpoint} from '../game/career';
import {fresh,guns} from '../game/data';
import {evolutions,tour} from '../game/expedition';
import {boostPercent} from '../game/frontier';
import {Run,stats} from '../game/sim';
import {sites} from '../game/route';

function start(seed=17){
  const r=new Run(0,false,1,true,true,seed,undefined,prepare(fresh));
  const f=r.frontier!;
  const pad=[...f.plan.free.keys()].find(i=>f.canPlace(1,i))!;
  assert.ok(f.choose(1,pad));
  return {r,f,p:f.plan};
}

test('a fork previews without payment, pays once and sends real units through two lanes',()=>{
  const {r,p}=start();
  r.wave=1;
  assert.ok(p.edit());
  const credits=r.money;
  p.cycleFork();
  assert.ok(p.forkPreview);
  assert.equal(r.money,credits);
  assert.ok(p.confirmPiece());
  assert.ok(r.money>=credits+100);
  assert.equal(p.road.length,6);
  assert.ok(p.fork);
  assert.ok(p.bypass[0].dist>0);
  assert.equal(p.bypass.at(-1)!.dist,r.route.at(-1)!.dist);
  assert.ok(!p.confirmPiece());
  r.begin();
  assert.equal(r.queue.filter(q=>q.bypass).length,Math.floor(r.queue.length/3));
  const short=r.spawn(0,0,false,true);
  const long=r.spawn(0);
  assert.equal(short.x,long.x);
  assert.equal(short.y,long.y);
  assert.ok(short.dist>long.dist);
  for(let n=0;n<500&&short.hp;n++){
    r.advance(short,1/60);
    r.advance(long,1/60);
  }
  assert.equal(short.hp,0);
  assert.ok(long.hp>0);
});

test('gate burn stops automatic launch and can end an unextended run',()=>{
  const {r,f}=start();
  r.wave=2;
  r.lives=2;
  assert.equal(f.pressure,2);
  r.step(6,true);
  assert.equal(r.phase,'build');
  r.begin();r.queue=[];r.step(.02);
  assert.equal(r.lives,0);
  assert.equal(r.phase,'defeat');
  assert.match(r.defeatHint,/Extend to 6 tiles before wave 3/);
  assert.equal(r.cleared,2);
});

test('defeat identifies the leaking demon and a counter',()=>{
  const {r}=start();
  r.begin();r.lives=1;
  r.spawn(3,r.route.at(-1)!.dist-1);
  r.step(.05);
  assert.equal(r.phase,'defeat');
  assert.match(r.defeatHint,/Nightwing.*fly over mines/);
});

test('survey replaces a draft and lets a road extension prevent gate burn',()=>{
  const {r,f,p}=start();
  r.wave=2;f.next();r.step(1.2);
  const money=r.money,stock=p.budget;
  assert.ok(f.survey());
  assert.equal(p.budget,stock+2);
  assert.equal(r.money,money+65);
  assert.ok(!f.survey()&&!f.choose(f.deck[0]));
  assert.ok(p.confirmPiece());
  assert.equal(f.pressure,0);
});

test('risk forecasts an extra group, pays on survival and resets next wave',()=>{
  const {r,f}=start();
  const count=r.groups.reduce((n,g)=>n+g[1],0);
  const money=r.money;
  f.risk=true;
  r.begin();
  assert.equal(r.queue.length,count+f.bounty[1]);
  r.queue=[];r.step(.01);
  assert.equal(r.money,money+32+95);
  assert.equal(f.risk,false);
});

test('seeded elite forecasts match combat and command perks are applied once',()=>{
  const variants=new Set<number>();
  for(let seed=1;seed<=20;seed++){
    const r=new Run(0,false,1,true,true,seed,undefined,{...prepare(fresh),rank:4});
    const f=r.frontier!;
    assert.equal(f.plan.budget,5);
    assert.equal(r.money,80);
    r.wave=2;f.claimed=true;
    const variant=f.variant;
    variants.add(variant);
    r.begin();
    assert.equal(r.queue.filter(q=>q.elite===variant+1).length,1);
    const elite=r.spawn(0,0,false,false,variant+1);
    const money=r.money;
    r.charge=[8,3];
    r.hit(elite,9999);
    assert.deepEqual(r.charge,[3,0]);
    assert.equal(r.money,money+31);
    for(let n=0;n<2;n++)r.advance(r.spawn(0,r.route.at(-1)!.dist-1),.1);
    assert.equal(r.lives,r.maxLives-1);
  }
  assert.equal(variants.size,3);
});

test('all guns keep their first upgrade and fire either evolution',()=>{
  assert.equal(evolutions.length,guns.length);
  for(const kind of guns.keys())for(const path of [1,2]){
    const {r}=start();
    const t=r.towers[0];
    t.kind=kind;r.money=10000;
    assert.ok(r.upgrade(t,2)&&r.upgrade(t,path));
    assert.equal(t.path,2);
    assert.equal(t.evolution,path);
    const e=r.spawn(8);
    e.x=t.x-(kind===2?300:150);e.y=t.y;
    const other=r.spawn(0);
    other.x=e.x-20;other.y=e.y;
    r.fire(t);
    assert.ok(e.hp<e.max||other.hp<other.max,guns[kind].name);
    if(kind===2)assert.equal(r.fires.length,path===1?1:0);
  }
});

test('crossfire, straight-lane artillery and chilled shell bonuses are measurable',()=>{
  const {r,p}=start();
  const t=r.towers[0];
  p.road=[17,27,28,29];
  r.refreshSynergies();
  assert.ok(t.crossfire);
  assert.ok(stats(t).delay<stats({...t,crossfire:false}).delay);
  const mortar=new Run(0,false,1,true,true,2);
  assert.ok(mortar.frontier!.choose(2,8));
  const gun=mortar.tower(8)!;
  assert.ok(gun.sightline);
  const e=mortar.spawn(0);
  e.slow=1;
  mortar.hit(e,20,gun);
  assert.equal(e.max-e.hp,25);
  assert.equal(boostPercent(3,20),45);
  assert.equal(boostPercent(3,18),41);
  assert.deepEqual({x:gun.x,y:gun.y},sites[8]);
});

test('legacy decks keep earned guns and new profiles use the new thresholds',()=>{
  const old={...fresh,totalKills:70,career:{...career(fresh),licences:undefined,deck:[6,2,3,0,4,5]}};
  const updated=migrate(old);
  assert.ok(unlocked(updated,6));
  assert.equal(prepare(updated).deck[0],6);
  assert.ok(!unlocked({...migrate(fresh),totalKills:70},6));
  assert.deepEqual(migrate(updated),updated);
});

test('return tours have their own medals and first clear Intel',()=>{
  const r=new Run(1,false,1,true,true,3,undefined,prepare(fresh,undefined,true));
  assert.equal(r.map.name,tour[1].name);
  assert.equal(r.map.waves.length,10);
  const result:Checkpoint={tour:true,mission:1,difficulty:1,endless:false,mode:'frontier',
    won:true,stars:2,kills:130,cleared:10,reclaimed:0,guns:[0]};
  const first=bank(fresh,result);
  const again=bank(first.save,result);
  assert.equal(first.gains.promotion,'Sergeant');
  assert.equal(first.save.career!.tour![1],2);
  assert.equal(first.save.stars[1],0);
  assert.equal(first.gains.intel-again.gains.intel,80);
});

test('early salvage signal is seed-specific and pays only once across checkpoints',()=>{
  const {r,f,p}=start(1);
  assert.equal(f.onMission?.cell,31);
  assert.notEqual(start(2).f.onMission?.cell,31);
  for(const cell of [24,22]){
    r.wave++;
    assert.ok(p.edit()&&p.pave(cell)&&p.lock());
  }
  assert.ok(f.contractWon&&!f.onMission);
  const check:Checkpoint={mission:0,difficulty:1,endless:false,mode:'frontier',won:false,
    stars:0,kills:10,cleared:3,reclaimed:f.reclaimedCount,guns:[0],contractWon:f.contractWon};
  const first=bank(fresh,check);
  assert.equal(first.gains.intel-bank(fresh,{...check,contractWon:false}).gains.intel,30);
  assert.equal(bank(first.save,check,check).gains.intel,0);
  const late=start(1);
  late.r.wave=6;
  assert.equal(late.f.onMission,undefined);
});

test('skip flyover opens the same hand without launching a wave',()=>{
  const {r,f}=start();
  r.begin();r.queue=[];r.step(.02);
  assert.ok(f.flying);
  const hand=f.deck.slice();
  f.skipFlight();r.step(4,true);
  assert.deepEqual(f.deck,hand);
  assert.ok(f.drafting&&!f.flying);
  assert.equal(r.phase,'build');
});

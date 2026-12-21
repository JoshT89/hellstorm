import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fresh,guns,missions} from '../game/data';
import {bank,career,operations,prepare,starter,unlocked,type Checkpoint} from '../game/career';
import {Run,stats} from '../game/sim';
import {playFrontier} from '../tools/frontier-balance';
import {awardIntel} from '../game/research';

const standard:Checkpoint={mission:0,difficulty:1,mode:'frontier',won:false,stars:0,cleared:1,kills:15,reclaimed:0,guns:[0,0,1],endless:true};
test('checkpoint rewards are incremental across waves, including a final defeat',()=>{
  const first=bank(fresh,standard);
  const next={...standard,cleared:2,kills:25,reclaimed:1};
  const second=bank(first.save,next,standard);
  assert.deepEqual(second.gains.unlocks,[10]);
  const final={...next,kills:29};
  const third=bank(second.save,final,next);
  assert.equal(third.save.intel,awardIntel(final));
  assert.equal(third.save.totalKills,29);
  assert.equal(third.save.career!.waves,2);
  assert.equal(third.save.career!.salvage,1);
  assert.equal(third.save.career!.mastery[0],2);
  assert.equal(third.save.frontierBest[0],2);
  assert.equal(fresh.intel,0);
  assert.deepEqual(bank(third.save,final,final).save,third.save);
});

test('first challenge win awards its weapon and one bonus, leaving story progress unchanged',()=>{
  for(const [i,op] of operations.entries()){
    const run={...standard,mission:op.map,operation:i,won:true,stars:3,endless:false};
    const first=bank(fresh,run);
    assert.deepEqual(first.gains.unlocks,[op.gun]);
    assert.equal(first.save.career!.medals[i],3);
    assert.deepEqual(first.save.stars,[0,0,0]);
    assert.equal(first.gains.intel,awardIntel(run)+60);
    assert.equal(bank(first.save,run).gains.intel,awardIntel(run));
    assert.equal(unlocked({...fresh,totalKills:op.kills},op.gun),true);
  }
});

test('loadouts are validated, deck order matters and advanced weapons stay out of the starter pool',()=>{
  const bad=career({...fresh,career:{...career(fresh),deck:[9,1,1,99]}});
  assert.deepEqual(bad.deck,starter);
  for(let seed=1;seed<18;seed++){
    const r=new Run(0,false,1,true,true,seed,{},prepare(fresh));
    const f=r.frontier!;
    assert.deepEqual(f.deck,[1,2,3]);
    assert.ok(f.redraw());
    assert.ok(f.deck.every(id=>starter.includes(id)||id>=guns.length));
    assert.ok(f.deck.every(id=>![1,2,3].includes(id)));
  }
  const profile={...fresh,totalKills:500,career:{...career(fresh),deck:[7,11,10,2,0,1]}};
  assert.deepEqual(new Run(0,false,1,true,true,1,{},prepare(profile)).frontier!.deck,[7,11,10]);
});

test('mastery affects the next deployment and can be switched off',()=>{
  const save=bank(fresh,{...standard,cleared:16}).save;
  const r=new Run(0,false,1,true,true,2,{},prepare(save));
  assert.ok(stats(r.towers[0]).power>guns[0].damage);
  assert.deepEqual(prepare({...save,useResearch:false}).mastery,[]);
});

test('all six operations lend their weapon, support the starting deck and can be cleared',()=>{
  for(const [i,op] of operations.entries()){
    const loadout=prepare(fresh,i);
    const r=new Run(op.map,false,0,true,true,1,{},loadout);
    assert.equal(r.frontier!.deck[0],op.gun);
    assert.equal(new Set(loadout.deck).size,6);
    assert.equal(r.map.waves.length,op.groups.length);
    const result=playFrontier(op.map,0,1,true,loadout);
    assert.equal(result.phase,'victory',op.name);
  }
});
test('every campaign map can be beaten using a starter deck and no research',()=>{
  for(const [i,map] of missions.entries()){
    const result=playFrontier(i,1,1,true,prepare(fresh));
    assert.equal(result.phase,'victory',map.name);
  }
});
test('road preview cycles before commitment and one confirm installs the shown curve',()=>{
  const r=new Run(0,false,1,true,true,3,{},prepare(fresh));
  const f=r.frontier!,p=f.plan;
  assert.ok(f.choose(2,8));
  r.begin();
  for(let i=0;i<3500&&(r.phase==='wave'||f.flying);i++)r.step(1/60);
  assert.ok(f.choose(f.deck[0],[...p.free.keys()].find(i=>f.canPlace(f.deck[0],i))));
  assert.ok(p.edit());
  p.previewPiece(0);
  const before=p.road;
  p.cycle();
  assert.equal(p.road,before);
  const expected=p.preview;
  assert.ok(p.confirmPiece());
  assert.deepEqual(r.route,expected);
  assert.equal(p.editing,false);
});

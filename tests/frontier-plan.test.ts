import {test} from 'node:test';
import assert from 'node:assert/strict';
import {Run} from '../game/sim';
import {adjacent,sites} from '../game/route';
import {FrontierPlan} from '../game/frontier-plan';
import {MINE} from '../game/frontier';

function start(mission=0){
  const r=new Run(mission,false,1,true,true,7);
  const p=r.plan,f=r.frontier!;
  assert.ok(p instanceof FrontierPlan);
  return {r,p,f};
}

test('Frontier opens with a playable four-tile road and every mount in sight',()=>{
  for(const m of [0,1,2]){
    const {r,p}=start(m);
    assert.ok(p.ready&&!p.editing&&!p.edit());
    assert.equal(p.road.length,4);
    assert.equal(p.end,p.road[0]);
    assert.deepEqual(r.route[0],{...sites[p.end],dist:0});
    assert.equal(p.road.at(-1),p.map.goal);
    assert.equal(r.route.at(-1)!.x,p.map.exit.x);
    assert.ok(p.revealed.size<sites.length);
    assert.ok(p.free.size>0);
    for(const i of [...p.links.keys(),...p.free.keys(),...p.road])assert.ok(p.revealed.has(i));
  }
});

test('edits wait for the drop and relocation and hold automatic waves',()=>{
  const {r,p,f}=start();
  r.wave=1;
  assert.ok(!p.edit());
  f.deck=[1];
  assert.ok(f.choose(1,16));
  assert.ok(f.relocate(r.tower(16)!));
  assert.ok(!p.edit());
  assert.ok(f.move(36));
  assert.ok(p.edit());
  r.step(6,true);
  assert.equal(r.phase,'build');
  assert.ok(!f.relocate(r.tower(36)!));
  assert.ok(p.cancel());
  r.begin();
  assert.equal(r.phase,'wave');
  assert.equal(p.budget,6);
  assert.ok(!p.edit());
});

test('banked tiles, previews, trimming, undo and cancel preserve the last confirmed lane',()=>{
  const {r,p,f}=start();
  r.wave=2;f.claimed=true;
  const base=p.road.slice(),first=r.route,initial=p.revealed.size;
  assert.ok(p.edit());
  assert.equal(p.budget,8);
  p.highlight(23);
  const preview=p.preview;
  assert.ok(p.pave(23));
  assert.equal(p.end,23);
  assert.ok(p.revealed.size>initial);
  assert.ok(p.pave(25)&&!p.pave(27));
  assert.ok(p.undo()&&p.reset()&&p.undo());
  assert.equal(r.route,first);
  assert.ok(p.cancel());
  assert.deepEqual(p.road,base);
  assert.equal(p.revealed.size,initial);
  assert.ok(p.edit()&&p.pave(23)&&p.lock());
  assert.deepEqual(r.route,preview);
  assert.deepEqual(p.map.entry,sites[23]);
  assert.equal(p.budget-p.road.length,1);
  assert.ok(p.edit()&&!p.pave(24)&&!p.pave(21)&&p.pave(22)&&p.lock());
  assert.ok(!p.edit());
  const demon=r.spawn(0);
  assert.deepEqual([demon.x,demon.y],[sites[22].x,sites[22].y]);
});

test('growth never drives a new road through a tower or up against artillery',()=>{
  const {r,p,f}=start();
  f.deck=[1];
  assert.ok(f.choose(1,16));
  r.wave=1;f.claimed=false;f.deck=[2];
  assert.ok(f.choose(2,15));
  assert.ok(p.edit());
  assert.deepEqual(p.moves,[36]);
  assert.ok(!p.pave(16)&&!p.pave(25)&&!p.pave(14));
  assert.ok(p.pave(35)&&p.lock());
  assert.equal(p.links.get(15)?.via,16);
  assert.equal(p.disconnected.length,0);
});

test('blocked portals can fold a road edge around two free tiles and keep mines',()=>{
  const {r,p,f}=start(2);
  f.deck=[MINE];
  assert.ok(f.choose(MINE,28));
  r.wave=2;
  assert.ok(p.edit()&&p.pave(7)&&p.pave(9)&&p.lock());
  const previous=p.road.slice();
  r.wave=3;
  assert.ok(p.expandable&&p.edit());
  assert.equal(p.moves.length,0);
  assert.ok(p.detours.size>0);
  const tile=[...p.detours.keys()][0];
  p.highlight(tile);
  const preview=p.preview;
  assert.ok(p.pave(tile)&&p.lock());
  assert.deepEqual(r.route,preview);
  assert.equal(p.road.length,previous.length+2);
  assert.deepEqual(p.road.filter(i=>previous.includes(i)),previous);
  assert.ok(f.mines.every(i=>p.road.includes(i)));
});

test('all offered rotations preview the road they build and the bank caps at 24',()=>{
  for(const m of [0,1,2]){
    const {r,p,f}=start(m);
    f.claimed=true;
    for(r.wave=1;r.wave<12;r.wave++){
      if(!p.expandable)break;
      assert.ok(p.edit());
      const choices=p.pieces.slice();
      assert.ok(choices.length>0);
      for(const [i,piece] of choices.entries()){
        p.previewPiece(i);
        const preview=p.preview;
        p.previewPiece(-1);
        assert.deepEqual(p.preview,[]);
        assert.ok(p.addPiece(i));
        assert.deepEqual(p.line,preview);
        assert.deepEqual(p.road,piece.tiles);
        assert.equal(p.links.size,r.towers.length);
        assert.equal(new Set(p.road).size,p.road.length);
        for(let j=1;j<p.road.length;j++)assert.ok(adjacent(p.road[j]).includes(p.road[j-1]));
        assert.ok(p.undo());
      }
      assert.ok(!p.addPiece(-1)&&p.addPiece(0)&&p.lock());
    }
    r.wave=100;
    assert.equal(p.budget,24);
    assert.equal(p.road.length,24);
    assert.ok(!p.expandable);
  }
});

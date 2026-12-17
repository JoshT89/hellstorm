import {test} from "node:test";
import assert from "node:assert/strict";
import {adjacent,extend,layout,limit,sites,trace,validate} from "../game/route";

test("road cells are square, cannot wrap across rows and unlock two more per wave",()=>{
  assert.equal(sites.length,50);
  assert.deepEqual(sites[0],{x:180,y:198});
  assert.deepEqual(sites[49],{x:1404,y:742});
  assert.deepEqual(adjacent(9).sort((a,b)=>a-b),[8,19]);
  assert.deepEqual(adjacent(10).sort((a,b)=>a-b),[0,11,20]);
  assert.deepEqual(adjacent(50),[]);
  for(const m of [0,1,2]){
    assert.equal(limit(m,0),14+m*2);
    assert.equal(limit(m,1),16+m*2);
    assert.equal(limit(m,70),24);
    const {start,goal}=layout(m);
    const road=extend(m,start,goal,limit(m,0));
    assert.ok(road&&validate(m,road,limit(m,0)));
    assert.deepEqual(road.slice(0,2),start);
  }
});

test("waypoints continue straight when possible and edits never mutate a previous draft",()=>{
  const {start,goal}=layout(0);
  const direct=extend(0,start,goal,14);
  assert.deepEqual(direct,[20,21,22,23,24,25,26,27,28,29]);
  const first=extend(0,start,3,14)!;
  const second=extend(0,first,7,14)!;
  const third=extend(0,second,27,14)!;
  const road=extend(0,third,goal,14)!;
  assert.deepEqual(start,[20,21]);
  assert.deepEqual(first,[20,21,22,23,13,3]);
  assert.deepEqual(road,[20,21,22,23,13,3,4,5,6,7,17,27,28,29]);
  assert.ok(validate(0,road,14));
  assert.equal(extend(0,road,39,24),null);
  assert.equal(extend(0,second,25,14),null);
  const revised=extend(0,first,goal,14,[7]);
  assert.ok(revised&&validate(0,revised,14,[7]));
  assert.notDeepEqual(revised,road);
  assert.deepEqual(road.slice(7,10),[5,6,7]);
});

test("the planner checks the exit and tries another approach when a bend would seal it",()=>{
  const {start}=layout(0);
  assert.equal(extend(0,start,22,24,[12,23,32]),null);
  assert.equal(extend(0,start,23,24,[13,24,33]),null);
  assert.equal(extend(0,start,19,24,[9,18]),null);
  assert.equal(extend(0,start,11,10),null);
  assert.equal(extend(0,start,40,14),null);
  assert.deepEqual(extend(0,start,12,14,[2,13]),[20,21,11,12]);
  const draft=extend(0,start,29,14,[25]);
  assert.ok(draft&&validate(0,draft,14,[25]));
  assert.ok(!draft.includes(25));
});

test("draft and final validation reject blockers, towers, swaps, shortcuts and repeated cells",()=>{
  const {start,goal,blocked}=layout(0);
  const road=extend(0,start,goal,14)!;
  for(const cell of [start[0],start[1],...blocked,50,-1,8.5]){
    assert.equal(extend(0,start,cell,24),null);
  }
  assert.equal(extend(0,start,goal,24,[goal]),null);
  assert.equal(extend(0,[20,21,22],goal,24,[22]),null);
  assert.equal(extend(0,[20,21,23],goal,24),null);
  assert.ok(!validate(0,road,9));
  assert.ok(!validate(0,road,14,[26]));
  assert.ok(!validate(0,road.slice(1),14));
  assert.ok(!validate(0,road.slice(0,-1),14));
  assert.ok(!validate(0,[20,21,11,12,13,14,15,25,26,27,28,29],14));
  assert.ok(!validate(0,[20,21,22,21,...road.slice(2)],14));
  assert.ok(!validate(0,[20,21,31,30,29],14));
  assert.ok(!validate(0,[...road,19,29],14));
});

test("every offered first waypoint leaves a valid connection with the same budget",()=>{
  for(const mission of [0,1,2]){
    const {start,goal}=layout(mission);
    for(const occupied of [[],[6,22,38]])for(const wave of [0,3]){
      const budget=limit(mission,wave);
      for(const i of sites.keys()){
        const draft=extend(mission,start,i,budget,occupied);
        if(!draft)continue;
        assert.equal(draft.at(-1),i);
        const route=i===goal?draft:extend(mission,draft,goal,budget,occupied);
        assert.ok(route&&validate(mission,route,budget,occupied));
      }
    }
  }
});

test("the drawing and simulation polyline measures five samples per rounded corner",()=>{
  const {start,entry,goal,exit}=layout(0);
  const straight=trace(0,extend(0,start,goal,14)!);
  assert.equal(straight.length,12);
  assert.deepEqual(straight[0],{...entry,dist:0});
  assert.deepEqual(straight.at(-1),{...exit,dist:1580});
  const path=trace(0,[20,21,11,12]);
  assert.equal(path.length,15);
  assert.deepEqual(path[2],{x:280,y:470,dist:320});
  assert.deepEqual([path[7].x,path[7].y],[316,434]);
  assert.deepEqual([path[8].x,path[8].y],[316,370]);
  assert.deepEqual([path[13].x,path[13].y],[352,334]);
  assert.deepEqual([path[14].x,path[14].y],[452,334]);
  for(let i=1;i<path.length;i++){
    const a=path[i-1],b=path[i];
    assert.ok(b.dist>a.dist);
    assert.equal(b.dist,a.dist+Math.hypot(b.x-a.x,b.y-a.y));
  }
});

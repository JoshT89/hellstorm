import {test} from "node:test";
import assert from "node:assert/strict";
import {guns} from "../game/data";
import {layout} from "../game/route";
import {accepts,artillery,assignments,link,supported} from "../game/supply";

const straight=[20,21,22,23,24,25,26,27,28,29];
const front={pad:10,kind:0};
const mortar={pad:0,kind:2};

test("only Hellfire, Longshot and Barrage use rear placements",()=>{
  assert.deepEqual(artillery.map(k=>guns[k].name),["Hellfire","Longshot","Barrage"]);
  for(const k of guns.keys()){
    assert.equal(accepts(k,"front"),!artillery.includes(k));
    assert.equal(accepts(k,"rear"),artillery.includes(k));
  }
  for(const k of [-1,.1,guns.length])assert.ok(!accepts(k,"front")&&!accepts(k,"rear"));
});

test("open sites exclude roads, blocked terrain, existing towers and diagonal links",()=>{
  assert.deepEqual(link(0,straight,[],10),{type:"front",via:20});
  assert.equal(link(0,straight,[front],10),null);
  assert.equal(link(0,[20,21],[],12),null);
  assert.equal(link(0,[19],[],20),null);
  for(const pad of [-1,9.5,50,20,...layout(0).blocked])assert.equal(link(0,straight,[],pad),null);
  // A source at index zero is valid.
  assert.deepEqual(link(1,[0,1],[],10),{type:"front",via:0});
});

test("a rear weapon needs a valid front gun and cannot relay farther",()=>{
  assert.equal(link(0,straight,[],0),null);
  assert.deepEqual(link(0,straight,[front],0),{type:"rear",via:10});
  assert.equal(link(0,straight,[front,mortar],1),null);
  assert.equal(link(0,straight,[{pad:10,kind:5}],0),null);
  assert.equal(link(0,straight,[{pad:14,kind:0}],4),null);
  assert.ok(supported(0,straight,[mortar,front]));
  assert.ok(!supported(0,straight,[front,front]));
  assert.ok(!supported(0,straight,[{pad:10,kind:-1}]));
  assert.ok(!supported(0,straight,[front,{pad:0,kind:3}]));
});

test("a sale can switch anchors but must leave at least one front connection",()=>{
  const road=[20,21,22,12,2,3,4,5,15,25,26,27,28,29];
  const backup={pad:1,kind:4};
  assert.ok(supported(0,road,[mortar,front,backup]));
  for(const remaining of [front,backup]){
    assert.deepEqual(assignments(0,road,[mortar,remaining]).get(0),{type:"rear",via:remaining.pad});
  }
  assert.ok(!supported(0,road,[mortar]));
});

test("reroutes cannot put a rear gun on the front or isolate a front gun",()=>{
  const bend=[20,21,11,1,2,3,4,5,6,7,8,9,19,29];
  assert.ok(supported(0,bend,[front]));
  assert.deepEqual(link(0,bend,[front],0),{type:"front",via:1});
  assert.ok(!supported(0,bend,[front,mortar]));
  assert.ok(supported(0,straight,[{pad:32,kind:1}]));
  assert.ok(!supported(0,bend,[{pad:32,kind:1}]));
});

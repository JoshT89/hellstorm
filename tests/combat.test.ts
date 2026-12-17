import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {Run, stats, type CombatListener} from "../game/sim";
import {guns, foes} from "../game/data";
import {flight} from "../game/travel";
import bank from "../game/sfx-index.json";

function battle() {
  const run=new Run(0,false,1);
  const volleys:Parameters<CombatListener["volley"]>[]=[];
  const wounds:Parameters<CombatListener["wound"]>[]=[];
  const creatures:Parameters<CombatListener["creature"]>[]=[];
  run.listener={
    volley:(...args)=>volleys.push(args),
    wound:(...args)=>wounds.push(args),
    creature:(...args)=>creatures.push(args),
  };
  run.begin();
  run.queue=[{kind:0,at:60}]; // Keep wave-clear bonuses out of bounty checks.
  return {run,volleys,wounds,creatures};
}

test("arc jumps, homing volleys and twin shots report the actual hit order",()=>{
  for(const [kind,order] of [[3,[4,0,1,2]],[8,[4,3,1,2]],[11,[4,3]],[11,[0,0]]] as const){
    const {run,volleys,wounds}=battle();
    run.build(0,kind);
    const tower=run.towers[0];
    const pack=(order[0]===0?[215]:[175,195,185,200,215]).map(d=>run.spawn(2,d));
    run.step(.125);
    const targets=order.map(i=>pack[i]);
    assert.deepEqual(volleys,[[tower,targets,stats(tower).range,.125]],guns[kind].name);
    assert.deepEqual(wounds.map(([unit])=>unit),targets);
  }
});

test("a lethal blast resolves once on the firing tick, before visual impact",()=>{
  const {run,wounds,volleys}=battle();
  run.build(0,2);
  const tower=run.towers[0], victim=run.spawn(0,215), money=run.money;
  run.step(.0625);
  assert.ok(flight[tower.kind]>0);
  assert.equal(volleys[0][3],.0625);
  assert.equal(run.enemies.length,0);
  run.hit(victim,100,tower);
  assert.deepEqual(wounds,[[victim,tower,1,foes[0].bounty,.0625,false]]);
  assert.equal(run.money,money+foes[0].bounty);
  assert.equal(tower.kills,1);
});

test("a summon emits a skill and a spawn at four seconds, with no bounty for the minion",()=>{
  const {run,creatures,wounds}=battle();
  const boss=run.spawn(10);
  for(let i=0;i<31;i++)run.step(.125);
  assert.deepEqual(creatures,[[boss,"spawn",0]]);
  run.step(.125);
  const hound=run.enemies[1];
  assert.ok(hound.spawned&&hound.kind===1);
  assert.deepEqual(creatures.slice(1),[[boss,"skill",4],[hound,"spawn",4]]);
  run.hit(hound,hound.max);
  assert.deepEqual(wounds,[[hound,undefined,1,0,4,false]]);
});

test("burn ticks stay silent until a fatal tick reports a single death",()=>{
  const {run,wounds}=battle();
  run.build(0,4);
  const victim=run.spawn(0,215);
  run.fire(run.towers[0]);
  assert.equal(wounds.length,1);
  victim.hp=victim.burnDps*.1;
  run.step(.0625);
  assert.equal(wounds.length,1);
  run.step(.0625);
  assert.equal(wounds.length,2);
  assert.deepEqual(wounds[1].slice(3),[foes[0].bounty,.125,true]);
  assert.equal(run.kills,1);
});

test("battle sound cues cover every combatant and fit the mono PCM sprite",()=>{
  const wav=readFileSync("public/battle.wav");
  assert.equal(wav.toString("ascii",0,4),"RIFF");
  assert.equal(wav.toString("ascii",8,16),"WAVEfmt ");
  assert.deepEqual([20,22,34].map(i=>wav.readUInt16LE(i)),[1,1,16]);
  assert.equal(wav.readUInt32LE(24),bank.rate);
  assert.equal(wav.toString("ascii",36,40),"data");
  assert.equal(wav.readUInt32LE(40),bank.frames*2);
  assert.equal(wav.length,44+bank.frames*2);
  assert.equal(flight.length,guns.length);
  let end=0;
  for(const layer of ["fire","impact","spawn","death","skill"] as const){
    assert.equal(bank[layer].length,layer==="fire"||layer==="impact"?guns.length:foes.length);
    for(const [kind,clip] of bank[layer].entries()){
      if(layer==="impact"&&flight[kind]===0){assert.equal(clip.length,0);continue}
      const [length,...starts]=clip;
      assert.ok(length>0&&starts.length>0,layer+" "+kind);
      for(const start of starts){
        assert.ok(start>=end&&start+length<=bank.frames);
        end=start+length;
        assert.ok(wav.subarray(44+start*2,44+end*2).some(byte=>byte!==0));
      }
    }
  }
});

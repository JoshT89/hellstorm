import {test} from "node:test";
import assert from "node:assert/strict";
import {isBoss,levels,missions} from "../game/data";
import {square} from "../game/planning";
import {sites} from "../game/route";
import {Run} from "../game/sim";

// Reproducible player inputs. A purchase waits until the next planning phase
// if there aren't enough credits, and no route needs extra unlocked tiles.
const strategies:{bends:string[];order:[string,number][]}[]=[
  {
    bends:["B2","D2","D4","F4","F3","J3"],
    order:[["C4",1],["C5",2],["C3",3]]
  },
  {
    bends:["D1","D3","C3","C5","J5"],
    order:[["C2",1],["F4",0],["F3",2],["D4",3],["E2",6],["F2",2]]
  },
  {
    bends:["B3","D3","D1","H1","H4","J4","J2"],
    // Cover the Nightwings with Longshot and corrosion while Hellfire handles the ground lane.
    order:[["C2",1],["G4",6],["F4",2],["I3",3],["G5",5],["F2",6],["E3",7]]
  },
  {
    bends:["B2","C2","C1","F1","F3","I3","I1","J1"],
    order:[["G2",1],["E2",6],["H2",7],["G1",18],["H1",11],["C3",15]]
  }
];
const labels=sites.map((_,i)=>square(i));

for(const [m,mission] of missions.entries()){
  test(mission.name+" can be cleared on player-built roads at every difficulty",()=>{
    const {bends,order}=strategies[m];
    for(const [difficulty,level] of levels.entries()){
      const r=new Run(m,false,difficulty,true);
      for(const name of bends)assert.ok(r.plan!.pave(labels.indexOf(name)),name);
      assert.ok(r.plan!.lock());
      let next=0;
      for(let tick=0;tick<60000&&!r.complete;tick++){
        if(r.phase==="build"){
          if(r.needsMod)r.install(0);
          while(next<order.length){
            const [name,weapon]=order[next];
            if(!r.build(labels.indexOf(name),weapon))break;
            next++;
          }
          if(next===order.length){
            for(const tier of [1,2])for(const tower of r.towers){
              if(tower.level===tier)r.upgrade(tower,1);
            }
          }
          r.begin();
        }
        const lead=r.enemies.reduce((a,b)=>a.dist>b.dist?a:b,r.enemies[0]);
        if(lead){
          if((r.enemies.length>=8||isBoss(lead.kind))&&lead.dist>500)r.activate(1);
          if(lead.dist>r.route.at(-1)!.dist*.74)r.activate(0,lead);
        }
        r.step(1/60);
      }
      assert.equal(r.phase,"victory",level+" wave "+r.wave);
      assert.equal(r.cleared,mission.waves.length);
      assert.equal(next,order.length);
      assert.equal(r.plan!.disconnected.length,0);
    }
  });
}

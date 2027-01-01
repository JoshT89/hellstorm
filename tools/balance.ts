import {isBoss} from "../game/data";
import {Run} from "../game/sim";
const pads=[
  [2,4,3,7,8,10,0,5,6,1,9,11],
  [3,2,1,6,7,8,4,5,9,0,10,11],
  [2,4,6,1,3,5,0,7,8,9,10,11],
  [2,5,6,4,7,8,9,10,1,0,3,11]
];
export function play(mission:number,difficulty:number,order:number[],useAbilities:boolean,mod=0) {
 const r=new Run(mission,false,difficulty);
 const log:string[]=[];
 let ix=0,steps=0;
 while(!r.complete&&steps++<60000){
  if(r.phase==="build"){
    if(r.needsMod)r.install(mod);
    while(ix<order.length&&r.build(pads[mission][ix],order[ix]))ix++;
    if(ix===order.length){
      for(let pass=1;pass<=2;pass++)for(const t of r.towers)if(t.level===pass)r.upgrade(t);
    }
    r.begin();
  }
  const front=r.enemies.reduce((a,b)=>a.dist>b.dist?a:b,r.enemies[0]);
  if(front&&useAbilities){
    if((r.enemies.length>=8||isBoss(front.kind))&&front.dist>500)r.activate(1);
    if(front.dist>r.route.at(-1)!.dist*.74)r.activate(0,front);
  }
  r.step(1/60);
  if(r.phase!=="wave")log.push([r.lives,ix,r.money].join('/'));
 }
 return {r,log}
}
if(process.argv[1]?.includes('balance')){
 for(const order of [[0,1,2,3,5,7,11,6],[11,11,11,11,11],[0,0,0,0,0,0,0,0,0,0],[2,1,3,5,7,11,6],[5,0,2,7,3,11,1,6]]){
  console.log("Loadout",order.join("-"))
  for(let m=0;m<3;m++)console.log(m,play(m,1,order,false).log.join("  "));
 }
}

// Reproducible input-only playthroughs. Run with tsx tools/frontier-balance.ts [seedCount].
import {Run,distance,stats} from '../game/sim';
import type {Loadout} from '../game/career';
import {isBoss,levels,missions} from '../game/data';
import {adjacent,sites} from '../game/route';
import {radius,minimum} from '../game/planning';
import {isTrap,AMMO,CORE,REPAIR} from '../game/frontier';

function best<T>(options:T[],score:(item:T)=>number){
  return options.map(item=>({item,value:score(item)})).sort((a,b)=>b.value-a.value)[0].item;
}

function choose(r:Run,strong:boolean){
  const f=r.frontier!,p=f.plan;
  // The careful player checks both hands and starts collecting damage
  // upgrades once the formation has enough guns to benefit from them.
  const original=f.deck.slice();
  const ids=original.slice();
  if(strong&&f.redraw())ids.push(...f.deck);
  const id=strong?best(ids,k=>{
    if(k===REPAIR)return r.lives<8?12:0;
    if(k===AMMO||k===CORE)return r.towers.length>=5?10:2;
    if(isTrap(k))return 3;
    if(k===1&&!r.towers.some(t=>t.kind===1)&&r.wave>0)return 8;
    return [4,3,6,8,4,9,7,10,9,6,5,11,9,8,10,8,9,9,8,10][k];
  }):ids[0];
  if(!f.deck.includes(id))f.redraw();
  if(id>=AMMO)return f.choose(id);
  if(isTrap(id))return f.choose(id,f.minePads.at(-1));
  const pad=best([...p.free.keys()].filter(i=>f.canPlace(id,i)),i=>{
    const range=radius(id,true),inner=minimum(id,true);
    const coverage=p.road.filter(j=>{
      const d=distance(sites[i],sites[j]);
      return d<=range&&d>=inner;
    }).length;
    return coverage-(strong&&adjacent(p.end).includes(i)?.75:0);
  });
  return f.choose(id,pad);
}

function plan(r:Run,strong:boolean){
  if(!choose(r,strong))throw Error('No legal card');
  const p=r.frontier!.plan;
  if(p.edit()){
    // First available shape vs folding back toward existing guns.
    const index=strong?best([...p.pieces.keys()],i=>{
      const {tiles}=p.pieces[i];
      const escape=adjacent(tiles[0]).some(t=>!tiles.includes(t)&&!p.map.blocked.includes(t)&&!r.tower(t));
      let score=escape?2:0;
      for(const a of tiles.filter(j=>!p.road.includes(j)))for(const tower of r.towers){
        const {range,min}=stats(tower),d=distance(tower,sites[a]);
        if(d>=min&&d<=range)score++;
      }
      return score;
    }):0;
    if(!p.addPiece(index)||!p.lock())throw Error('Could not place road');
  }
  const order=r.towers.slice();
  if(strong)order.sort((a,b)=>(b.damage??0)-(a.damage??0));
  for(const t of order){
    if(strong&&[5,7].includes(t.kind))t.target=1;
    if(t.level<3&&r.upgrade(t,strong&&t.kind===1?2:1)&&!strong)break;
  }
  r.begin();
  if(r.phase!=='wave')throw Error('Could not launch');
}

export function playFrontier(mission:number,difficulty:number,seed:number,strong=true,loadout?:Loadout){
  const r=new Run(mission,false,difficulty,true,true,seed,undefined,loadout);
  for(let i=0;i<60000&&!r.complete;i++){
    if(r.phase==='build'&&!r.frontier!.flying)plan(r,strong);
    // Check powers at human reaction speed, saving overdrive for the boss.
    if(i%18===0&&r.enemies.length){
      const leader=r.enemies.reduce((a,b)=>a.dist>b.dist?a:b);
      const danger=leader.dist/r.route.at(-1)!.dist;
      if(danger>(strong?.78:.90))r.activate(0,leader);
      if(r.enemies.some(e=>isBoss(e.kind)&&e.dist>250)||
        strong&&r.enemies.length>=6&&danger>.5&&!r.queue.some(e=>isBoss(e.kind)))r.activate(1);
    }
    r.step(1/60);
  }
  if(!r.complete)console.warn('Stalled',mission,difficulty,seed,'wave',r.wave,
    r.towers.map(t=>t.kind),r.enemies.slice(0,4).map(e=>[e.kind,e.hp,e.dist]));
  return r;
}

if(process.argv[1]?.endsWith('frontier-balance.ts')){
  const count=Number(process.argv[2]??10);
  for(const strong of [false,true])for(const [d,level] of levels.entries()){
    for(const [m,map] of missions.entries()){
      const runs=Array.from({length:count},(_,s)=>playFrontier(m,d,s+1,strong));
      const wins=runs.filter(r=>r.phase==='victory');
      console.log(strong?'Expert':'Normal',level,map.name,wins.length+'/'+count,
        runs.map(r=>!r.complete?'stall':r.lives?'+'+r.lives:'w'+r.wave).join(' '));
    }
  }
}

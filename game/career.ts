import {defaults,fresh,guns,missions,type Group,type Options,type Profile} from './data';
import {awardIntel,researchNodes,type ResearchLevels} from './research';
import {rank,ranks} from './expedition';

export const starter=[1,2,3,0,4,5];
export type Career={deck:number[]; mastery:number[]; medals:number[]; waves:number; salvage:number; tour?:number[]; licences?:number[]};
export type Loadout={deck:number[]; mastery:number[]; operation?:number; tour?:boolean; rank?:number};
export const tiers=[3,8,16];
export const proficiency=(count=0)=>tiers.filter(v=>count>=v).length;

type Operation={
  name:string; map:number; gun:number; kills:number; rule:string; groups:Group[][];
  speed?:number; ambush?:boolean; cap?:number; boss?:number; air?:boolean; blackout?:boolean;
};
export const operations:Operation[]=[
  {name:'Hellhound sprint',map:0,gun:10,kills:24,speed:1.28,
    rule:'Runners move 28% faster. Turn the road around your blades.',
    groups:[[[0,7,.7],[1,3]],[[1,12,.56]],[[7,6],[1,8,.45]],[[0,14,.32],[1,10,.4]],[[7,10,.5],[1,18,.38]]]},
  {name:'Iron convoy',map:1,gun:6,kills:140,cap:10,
    rule:'Ten road tiles maximum. Strip armour and focus the heavy column.',
    groups:[[[0,8],[2,1]],[[2,3],[0,6]],[[2,5],[4,3]],[[8,2],[2,6]],[[2,6],[6,2],[8,2]],[[8,5,1.2],[2,6],[4,5]]]},
  {name:'Split signal',map:2,gun:9,kills:320,ambush:true,
    rule:'Two portals every wave. Hold the bunker against flanking packs.',
    groups:[[[0,8,.74]],[[0,6],[1,5]],[[4,3],[0,9]],[[2,3],[7,7]],[[6,3],[0,14,.35],[1,7]],[[4,7],[7,12,.44],[2,5]]]},
  {name:'Black sky',map:1,gun:8,kills:510,air:true,
    rule:'Nightwings swarm the station. Flying demons are immune to mortars and mines.',
    groups:[[[3,5,.85]],[[3,9],[1,4]],[[0,9,.5],[3,8]],[[2,4],[3,11]],[[3,12,.56],[6,2],[1,7]],[[3,18,.49],[2,5],[3,8]]]},
  {name:'Dark current',map:0,gun:7,kills:740,blackout:true,
    rule:'Orbital strike and Overdrive are offline. Survive on turret fire alone.',
    groups:[[[0,8]],[[2,3],[0,8]],[[5,8],[3,5]],[[1,9],[2,4]],[[4,5],[6,3],[7,7]],[[8,4],[5,11],[7,10]],[[2,8],[6,3],[8,4],[3,12]]]},
  {name:'Throne of ash',map:2,gun:11,kills:1000,boss:.61,
    rule:'Three weakened bosses. Every second wave brings a siege. One boss through ends the run.',
    groups:[[[0,10],[1,3]],[[0,9],[9,1]],[[2,4],[1,9]],[[4,4],[10,1],[0,7]],[[3,9],[6,3],[7,7]],[[8,2],[11,1],[5,8]]]},
  {name:'Broken halo',map:0,gun:12,kills:90,air:true,
    rule:'Nightwings dive beneath the radar. Take Skybreaker and set a Sky Snare over the road.',
    groups:[[[3,6,.8]],[[3,8,.48],[0,6]],[[2,2],[3,11,.38]],[[3,8],[1,7],[3,6]],
      [[6,3],[3,17,.38],[2,6,.6],[3,9,.36]],[[8,3,.7],[3,19,.3],[7,11,.45],[3,14,.35]]]},
  {name:'Meat grinder',map:1,gun:13,kills:240,
    rule:'Hold the switchback against tight packs. Place Breach Hammer on a bend and Hell Saw on the road.',
    groups:[[[0,10,.55]],[[1,7,.45],[0,8,.38]],[[2,3],[0,11,.3]],[[4,5],[1,8,.4]],
      [[4,5],[7,8,.38],[2,6],[5,8,.36]],[[8,7,.56],[6,4],[4,7,.4],[5,15,.3],[7,12,.28]]]},
  {name:'Solar verdict',map:3,gun:14,kills:45,
    rule:'Scorch the caldera approach. Sunlance punishes burning packs in Olympus Sanctum.',
    groups:[[[0,8,.62]],[[0,9,.45],[1,4]],[[2,2],[0,10,.42]],[[4,3],[1,7,.4]],[[2,4],[6,2],[0,10,.4]]]},
  {name:'Iron tow',map:0,gun:15,kills:70,
    rule:'Armoured brutes march straight for the bunker. Reel them back with Harpoon.',
    groups:[[[2,2],[0,6]],[[2,3],[1,5]],[[8,1],[2,3],[0,8]],[[2,5],[6,2]],[[8,3],[2,4],[1,8]]]},
  {name:'Crucible line',map:3,gun:16,kills:120,
    rule:'Hold the rim with persistent magma pools. Watch crowds dissolve along the bend.',
    groups:[[[0,9,.52]],[[1,7,.45],[0,9,.4]],[[4,3],[0,10,.38]],[[7,8,.42],[2,3]],[[4,4],[2,5],[1,10,.38]]]},
  {name:'Glass choir',map:1,gun:17,kills:190,
    rule:'Chain crystalline ricochets across tight clusters and shatter frozen packs.',
    groups:[[[0,10,.48]],[[1,6,.44],[3,5]],[[2,3],[0,11,.38]],[[3,8,.44],[7,6]],[[2,4],[3,9,.4],[1,9]]]},
  {name:'War cadence',map:2,gun:18,kills:290,
    rule:'Anchor your line with War Drum to accelerate every neighbouring turret.',
    groups:[[[0,8,.55]],[[1,6],[2,2]],[[4,3],[0,10,.4]],[[7,7],[6,2],[2,3]],[[8,2],[4,4],[1,10]]]},
  {name:'Wing command',map:3,gun:19,kills:420,
    rule:'Intercept fast flyers and runners with twin autonomous Valkyrie drones.',
    groups:[[[3,6,.68]],[[3,8,.48],[1,5]],[[0,9,.4],[3,9]],[[2,3],[3,11,.42]],[[3,12,.4],[6,2],[1,9]]]}
];

function padArray(arr:number[]|undefined,len:number){
  return Array.from({length:len},(_,i)=>arr?.[i]??0);
}
function isPlainObject(v:unknown):v is Record<string,unknown>{
  return typeof v==='object'&&v!==null&&!Array.isArray(v);
}
function clampInt(v:unknown,min:number,max:number,fallback=0){
  return typeof v==='number'&&Number.isFinite(v)?Math.min(max,Math.max(min,Math.floor(v))):fallback;
}
function cleanNumArray(v:unknown,len:number,max:number){
  const src=Array.isArray(v)?v:[];
  return Array.from({length:len},(_,i)=>clampInt(src[i],0,max,0));
}
function cleanGunList(v:unknown){
  if(!Array.isArray(v))return [];
  const seen=new Set<number>();
  for(const item of v){
    if(typeof item==='number'&&Number.isInteger(item)&&item>=0&&item<guns.length)seen.add(item);
  }
  return Array.from(seen);
}
export function sanitizeProfile(raw:unknown):Profile{
  if(!isPlainObject(raw))return migrate({...fresh,options:{...defaults}});
  const n=missions.length;
  const rawOpts=isPlainObject(raw.options)?raw.options:{};
  const options:Options={...defaults};
  for(const key of Object.keys(defaults) as (keyof Options)[]){
    if(Object.prototype.hasOwnProperty.call(rawOpts,key)&&typeof rawOpts[key]==='boolean'){
      options[key]=rawOpts[key];
    }
  }
  const research:ResearchLevels={};
  if(isPlainObject(raw.research)){
    for(const node of researchNodes){
      if(Object.prototype.hasOwnProperty.call(raw.research,node.id)){
        const r=clampInt(raw.research[node.id],0,node.maxRank,0);
        if(r>0)research[node.id]=r;
      }
    }
  }
  let sanitizedCareer:Career|undefined;
  if(isPlainObject(raw.career)){
    const rc=raw.career;
    sanitizedCareer={
      deck:cleanGunList(rc.deck).slice(0,6),
      mastery:cleanNumArray(rc.mastery,guns.length,1e6),
      medals:cleanNumArray(rc.medals,operations.length,1e6),
      waves:clampInt(rc.waves,0,1e7,0),
      salvage:clampInt(rc.salvage,0,1e7,0),
      tour:cleanNumArray(rc.tour,n,3),
      licences:cleanGunList(rc.licences)
    };
  }
  const clean:Profile={
    stars:cleanNumArray(raw.stars,n,3),
    best:cleanNumArray(raw.best,n,1e7),
    routeBest:cleanNumArray(raw.routeBest,n,1e7),
    frontierBest:cleanNumArray(raw.frontierBest,n,1e7),
    purgeBest:cleanNumArray(raw.purgeBest,n,1e7),
    frontier:typeof raw.frontier==='boolean'?raw.frontier:fresh.frontier,
    custom:typeof raw.custom==='boolean'?raw.custom:fresh.custom,
    purge:typeof raw.purge==='boolean'?raw.purge:fresh.purge,
    options,
    difficulty:clampInt(raw.difficulty,0,2,fresh.difficulty),
    intel:clampInt(raw.intel,0,1e7,0),
    research,
    useResearch:typeof raw.useResearch==='boolean'?raw.useResearch:fresh.useResearch,
    totalKills:clampInt(raw.totalKills,0,1e8,0),
    career:sanitizedCareer
  };
  return migrate(clean);
}
export function migrate(s:Profile):Profile{
  const n=missions.length;
  const base={...s,stars:padArray(s.stars,n),best:padArray(s.best,n),routeBest:padArray(s.routeBest,n),frontierBest:padArray(s.frontierBest,n),purgeBest:padArray(s.purgeBest,n)};
  if(base.career?.licences)return {...base,career:{...base.career,tour:padArray(base.career.tour,n)}};
  const prior=[24,60,110,170,260,380];
  const licences=operations.slice(0,6).filter((_,i)=>base.totalKills>=prior[i]).map(o=>o.gun);
  return {...base,career:{...career(base),deck:base.career?.deck??starter,licences}};
}
export const unlocked=(s:Profile,i:number)=>starter.includes(i)||s.career?.licences?.includes(i)||operations.some((op,j)=>
  op.gun===i&&(s.totalKills>=op.kills||!!s.career?.medals[j]));
export function career(s:Profile):Career{
  const c=s.career;
  const deck=Array.from(new Set([...(c?.deck??[]),...starter])).filter(i=>unlocked(s,i)).slice(0,6);
  return {deck,mastery:guns.map((_,i)=>c?.mastery[i]??0),medals:operations.map((_,i)=>c?.medals[i]??0),
    waves:c?.waves??0,salvage:c?.salvage??0,tour:padArray(c?.tour,missions.length),licences:c?.licences??[]};
}
export function prepare(s:Profile,operation?:number,tour=false):Loadout{
  const {deck,mastery}=career(s);
  const loan=operation===undefined?undefined:operations[operation]?.gun;
  if(loan!==undefined){
    const i=deck.indexOf(loan);
    if(i>=0)deck.splice(i,1);
    deck.unshift(loan);
    deck.length=6;
  }
  return {deck,mastery:s.useResearch?mastery:[],operation,tour,rank:s.useResearch?rank(s.career?.waves??0):0};
}

export type Checkpoint={mission:number; difficulty:number; operation?:number; tour?:boolean; endless:boolean; mode:'frontier'|'custom'|'classic'|'purge';
  won:boolean; stars:number; kills:number; cleared:number; reclaimed:number; guns:number[];contractWon?:boolean};
export type Gains={intel:number;unlocks:number[];promotions:number[];promotion?:string;goal:string};
export function goal(s:Profile){
  const op=operations.filter(o=>!unlocked(s,o.gun)).sort((a,b)=>a.kills-b.kills)[0];
  if(op)return guns[op.gun].name+' · '+(op.kills-s.totalKills)+' kills or win '+op.name;
  const next=ranks[rank(s.career?.waves??0)+1];
  return next?next.name+' · '+(next.waves-(s.career?.waves??0))+' waves left':'Commander · All weapons unlocked';
}
// Score cumulative stats once per run by banking the difference between
// checkpoints. A defeat after a cleared wave gives only its additional kills.
export function bank(s:Profile,run:Checkpoint,prev?:Checkpoint):{save:Profile;gains:Gains}{
  const n=missions.length;
  const c=career(s);
  const next={...s,career:c,stars:padArray(s.stars,n),best:padArray(s.best,n),routeBest:padArray(s.routeBest,n),frontierBest:padArray(s.frontierBest,n),purgeBest:padArray(s.purgeBest,n)};
  const waves=run.cleared-(prev?.cleared??0);
  c.waves+=waves;
  c.salvage+=run.reclaimed-(prev?.reclaimed??0);
  next.totalKills+=run.kills-(prev?.kills??0);
  let intel=awardIntel(run)-(prev?awardIntel(prev):0);
  if(run.contractWon&&!prev?.contractWon)intel+=30;
  const promotions:number[]=[];
  for(const id of new Set(run.guns)){
    const before=proficiency(c.mastery[id]);
    c.mastery[id]+=waves;
    if(proficiency(c.mastery[id])>before)promotions.push(id);
  }
  const m=run.mission;
  if(run.mode==='purge'){
    if(run.won){
      if(!next.purgeBest[m])intel+=90;
      next.purgeBest[m]=next.purgeBest[m]?Math.min(next.purgeBest[m],Math.max(1,run.cleared)):Math.max(1,run.cleared);
    }
  }else if(run.operation!==undefined){
    if(run.won){
      if(!c.medals[run.operation])intel+=60;
      c.medals[run.operation]=Math.max(c.medals[run.operation],run.stars);
    }
  }else if(run.tour){
    if(run.won){
      if(!c.tour![m])intel+=80;
      c.tour![m]=Math.max(c.tour![m],run.stars);
    }
  }else if(run.endless){
    const scores=run.mode==='frontier'?next.frontierBest:run.mode==='custom'?next.routeBest:next.best;
    scores[m]=Math.max(scores[m],run.cleared);
  }else if(run.won)next.stars[m]=Math.max(next.stars[m],run.stars);
  next.intel+=intel;
  const unlocks=operations.map(op=>op.gun).filter(id=>!unlocked(s,id)&&unlocked(next,id));
  const promotion=rank(c.waves)>rank(c.waves-waves)?ranks[rank(c.waves)].name:undefined;
  return {save:next,gains:{intel,unlocks,promotions,promotion,goal:goal(next)}};
}

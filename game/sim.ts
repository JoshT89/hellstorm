import { bossIds, foes, guns, isAir, isBoss, missions, powers, type Coord, type Group, type Point } from "./data";
import { evaluateReaction } from "./reactions";
import {Plan,minimum,radius} from "./planning";
import {tour} from './expedition';
import {STANDARD_GRID} from "./grid";
import {FrontierPlan,purgeBoards} from "./frontier-plan";
import {Frontier,encounters} from "./frontier";
import {operations,proficiency,type Loadout} from "./career";
import {computeResearch,type ResearchBonuses,type ResearchLevels} from "./research";

export type Sound = "boom"|"click"|"build"|"alarm"|"wave"|"win"|"lose"|"power"|"supply"|"deal"|"snare"|"saw"|"chrono"|"pyre"|"purge"|"shatter"|"sear"|"boss";
export type Unit = Point & {
  pushes?:number;
  id:number; kind:number; hp:number; max:number; dist:number; face:number;
  slow:number; burn:number; burnDps:number; acid:number; flash:number; age:number; pulse:number; spawned:boolean;
  mutated?:boolean; elite?:number; bypass?:boolean; brittle?:number; stasis?:number;
  shield?:number; shieldDown?:number; stagger?:number; aegis?:number; aegisStage?:number; antiHeal?:number; molted?:boolean; surge?:number;
};
export type Tower = Point & {
  pad:number; kind:number; level:number; path:number; target:number; cost:number; cooldown:number;
  face:number; flash:number; mark:number; heat:number; kills:number; linked?:boolean;
  evolution?:number; shots?:number; crossfire?:boolean; sightline?:boolean;
  damage?:number; bonus?:number; haste?:number;
  auraBonus?:number; auraHaste?:number; auraTimer?:number;
  researchBonus?:number; linkHaste?:number; linkedPair?:boolean; stun?:number; stunImmunity?:number;
};
export type Fx = Point & {
  type:"pulse"|"text"|"strike"|"spawn"|"breach"|"boost"|"mine"|"rune"; color:string; left:number; duration:number;
  text?:string; size?:number; seed:number;
};
export type Scar = Point & {
  kind:"fault"|"rift"|"crater"; left:number; duration:number; radius:number; seed:number;
};
export type BossAlert = {
  title:string; subtitle:string; color:string; left:number; duration:number;
};
// Visuals observe the resolution of a shot. Nothing in this interface can
// postpone a kill, change target priority or affect the next simulation tick.
export interface CombatListener {
  volley(t:Tower, targets:Unit[], radius:number, at:number):void;
  wound(e:Unit, source:Tower|undefined, fraction:number, bounty:number, at:number, burn:boolean):void;
  creature(e:Unit, action:"spawn"|"skill", at:number):void;
  react?(e:Unit, text:string, color:string, stroke:string, at:number, vfx?:string):void;
}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=([x,y]:Coord)=>({x,y});
const round=(n:number)=>Math.round(n/5)*5;
// Ground weapons cannot acquire flyers or hit them through secondary damage.
const missesAir=(tower:Tower|undefined,e:Unit)=>isAir(e.kind)&&(tower?.kind===2||tower?.kind===13);

export function stats(t:Tower) {
  const g=guns[t.kind], force=t.path===1, tuned=t.path===2;
  return {
    power:Math.round(g.damage*(t.sightline?1.2:1)*(force?1.9:1)*(t.level===3?1.8:1)*(1+(t.bonus??0)+(t.auraBonus??0))*(1+(t.researchBonus??0))),
    range:Math.round(radius(t.kind,!!t.linked)*(tuned?1.28:1)*(t.level===3?1.1:1)),
    min:minimum(t.kind,!!t.linked),
    delay:g.delay/(tuned?1.45:1)/(1+(t.crossfire?.18:0)+(t.haste??0)+(t.linkHaste??0)+(t.auraHaste??0)),
    price:round(g.cost*(t.level===1?.9:1.45)), refund:Math.floor(t.cost*.8)
  };
}
export class Run {
  map:typeof missions[number];
  route: (Point & {dist:number})[];
  pads:Point[];
  phase:"build"|"wave"|"victory"|"defeat"="build";
  towers:Tower[]=[];
  enemies:Unit[]=[];
  effects:Fx[]=[];
  scars:Scar[]=[];
  alert:BossAlert|null=null;
  carnage=0;
  streak=0;
  streakTimer=0;
  bestStreak=0;
  bonuses:ResearchBonuses;
  maxLives:number;
  shield=false;
  defeatHint='';
  purgeTimer=0;
  readonly purge:boolean;
  fires:(Point & {left:number;power:number;t:Tower;radius?:number;slow?:boolean;color?:string})[]=[];
  queue:{at:number;kind:number;dist?:number;elite?:number;bypass?:boolean}[]=[];
  time=0; elapsed=0; wave=0; lives=20; money:number; kills=0; total=0;
  id=0; shake=0; charge=[0,0]; boost=0; countdown=0; mod=-1;
  sound:(cue:Sound)=>void=()=>{};
  listener?:CombatListener;
  plan?:Plan;
  frontier?:Frontier;
  get purging(){return this.purgeTimer>0&&!this.complete}
  get operation(){return this.loadout?.operation===undefined?undefined:operations[this.loadout.operation]}
  constructor(public mission:number,public endless:boolean,public difficulty:number,custom=false,frontier=false,seed=Math.random()*4294967296,research?:ResearchLevels,public loadout?:Loadout,purge=false) {
    this.purge=purge;
    if(purge){frontier=true;custom=true;endless=true}
    this.bonuses=computeResearch(research);
    this.maxLives=20+this.bonuses.bunkerBonus;
    this.lives=this.maxLives;
    this.map=missions[mission]??missions[0];
    this.money=this.map.funds+(difficulty===0?115:0)+this.bonuses.startCredits;
    this.pads=this.map.pads.map(point);
    let dist=0;
    this.route=this.map.path.map((xy,i,all)=>{
      const p=point(xy);
      if(i>0)dist+=distance(p,point(all[i-1]));
      return {...p,dist};
    });
    if(frontier){
      this.map={...this.map,waves:encounters(this.map.waves,mission)};
      if(purge){
        this.map={...this.map,name:this.map.name+' · Purge',ending:'The Divine Light surged down the highway and shattered the Hellgate forever.'};
      }
      const op=this.operation;
      if(loadout?.tour&&!op&&!endless)this.map={...this.map,...tour[mission]};
      this.shield=(loadout?.rank??0)>=3;
      if(op)this.map={...this.map,waves:op.groups,name:op.name,ending:'Challenge clear. '+guns[op.gun].name+' is available in the Armoury.'};
      this.plan=new FrontierPlan(this);
      this.pads=this.plan.grid.sites;
      this.route=this.plan.line;
      const startPad=purge?(purgeBoards[mission]??purgeBoards[0]).starterPad:([18,47,39,18][mission]??18);
      this.build(startPad,0);
      this.money=[110,50,15][difficulty]+this.bonuses.startCredits+(op?90:0)+((loadout?.rank??0)>=1?30:0)+(purge?40:0);
      this.frontier=new Frontier(this,seed);
      this.refreshSynergies();
    }else if(custom){
      this.pads=STANDARD_GRID.sites;
      this.plan=new Plan(this);
      this.route=this.plan.line;
    }
  }
  triggerDivinePurge(){
    if(!this.purge||this.purgeTimer>0||this.complete)return;
    this.purgeTimer=0.001;
    this.shake=18;
    this.carnage=1;
    this.queue=[];
    this.sound("purge");
    const light=(this.plan as FrontierPlan)?.divineLight;
    if(light!==undefined&&light>=0){
      const lp=this.plan!.grid.sites[light];
      this.effect(lp,"rune","#fff3a0",1.8,{size:220});
      this.effect(lp,"text","#fff9c4",2.4,{text:"DIVINE PURGE!"});
    }
    for(const e of [...this.enemies]){
      if(e.hp>0){
        this.effect(e,"pulse","#ffe87c",.7,{size:100});
        this.hit(e,e.max*2);
      }
    }
  }
  get complete() { return this.phase==="victory"||this.phase==="defeat"; }
  get stars(){return this.phase!=="victory"?0:this.lives>=this.maxLives?3:this.lives>=Math.ceil(this.maxLives*.6)?2:1}
  get cleared(){return this.wave-Number(this.phase==="wave"||this.phase==="defeat")}
  get number(){return this.wave+Number(this.phase==="build")}
  get groups():Group[] {
    const i=Math.max(1,this.number);
    const f=this.frontier;
    const augment=(groups:Group[])=>{
      if(!f||!groups)return groups;
      const packs:Group[]=[[1,6,.31],[2,2],[4,3]];
      const list=groups.slice();
      if(f.elite&&i>=5&&!this.operation)list.unshift(packs[f.variant]);
      if(f.risk)list.unshift(f.bounty);
      return list;
    };
    if(!this.endless)return augment(this.map.waves[i-1]);
    const pack:Group[]=[
      [0,10,.8],[1,7],[2,4],[3,8],[4,5],[5,9],[6,3],[7,8],[8,4],
      [12,3,1.2],[13,7,.52],[14,3,1.3],[15,6,.55],[16,4,.9]
    ];
    const list:Group[]=[];
    for(let n=0;n<Math.min(7,Math.ceil(i/2));n++){
      const [kind,count,gap]=pack[(i-1-n)%Math.min(i,pack.length)];
      list.push([kind,Math.ceil(count*(1+Math.min(.65,i*.027))),gap??Math.max(.32,.7-i*.025)]);
    }
    if(i%5===0)list.splice(1,0,[bossIds[(i/5-1)%bossIds.length],Math.ceil(i/20),2]);
    return augment(list);
  }
  get scale(){
    const n=Math.max(0,this.wave-1);
    if(this.frontier){
      const growth=this.endless?1.147**n:1.117**n;
      const op=this.operation;
      // Short challenges reach their peak earlier. Blackout lacks both
      // emergency powers, so leave room to respond with turret upgrades.
      const pressure=op?(op.blackout?.82:1+n*(op.boss?.04:op.cap?.085:.145)):1+Math.min(n,10)*[.012,.035,.058][this.difficulty];
      return (.88+this.mission*.14)*growth*[.76,1,1.34][this.difficulty]*pressure;
    }
    const curve=this.endless?1.123**n:(1+this.mission*.26)*1.107**n;
    return curve*[.69,1,1.42][this.difficulty];
  }
  tower(pad:number){return this.towers.find(t=>t.pad===pad)}
  effect(pos:Point, type:Fx["type"],color:string,duration:number,more:Partial<Fx>={}){
    this.effects.push({x:pos.x,y:pos.y,type,color,left:duration,duration,seed:++this.id,...more});
  }
  refreshSynergies(){
    const paired=new Set<number>();
    if(this.plan){
      for(const [pad,link] of this.plan.links){
        if(link.type==="rear"){
          paired.add(pad);
          paired.add(link.via);
        }
      }
    }
    const rBonus=this.bonuses.damageMult-1;
    for(const t of this.towers){
      t.researchBonus=rBonus+proficiency(this.loadout?.mastery[t.kind])*.04;
      t.linkedPair=paired.has(t.pad);
      if(this.frontier){
        const road=this.frontier.plan.road;
        const grid=this.frontier.plan.grid;
        t.crossfire=grid.adjacent(t.pad).filter(i=>road.includes(i)).length>=2;
        const {min,range}=stats(t);
        t.sightline=this.plan?.links.get(t.pad)?.type==='rear'&&road.some((id,i)=>
          i>=2&&id-road[i-1]===road[i-1]-road[i-2]&&road.slice(i-2,i+1).every(cell=>{
            const d=distance(t,grid.sites[cell]);return d>=min&&d<=range;
          }));
      }
      t.linkHaste=t.linkedPair?this.bonuses.linkHasteBonus:0;
    }
  }
  build(pad:number, kind:number){
    const g=guns[kind];
    if(!g||!this.pads[pad]||this.complete||this.tower(pad))return false;
    if(this.frontier?!this.frontier.canPlace(kind,pad)||this.frontier.moving:this.money<g.cost)return false;
    if(this.plan&&!this.plan.allows(pad,kind))return false;
    if(this.frontier)this.frontier.claimed=true;
    else this.money-=g.cost;
    const t:Tower={...this.pads[pad],kind,pad,level:1,path:0,target:0,cost:g.cost,cooldown:0,face:1,flash:0,mark:-1,heat:0,kills:0,linked:!!this.plan};
    this.towers.push(t);
    this.plan?.update();
    this.frontier?.refreshBuffs();
    this.refreshSynergies();
    this.effect(t,"pulse",g.color,.45,{size:96});
    this.sound("build");
    return true;
  }
  upgrade(t:Tower,path=1){
    if(!this.towers.includes(t)||this.complete||this.plan?.editing||this.frontier?.moving||t.level>=3||![1,2].includes(path))return false;
    const {price}=stats(t);
    if(this.money<price)return false;
    this.money-=price;t.cost+=price;
    if(t.level===1)t.path=path;
    else if(this.frontier)t.evolution=path;
    t.level++;
    this.refreshSynergies();
    this.effect(t,"pulse","#ffce35",.5,{size:116});
    this.sound("build");
    return true;
  }
  refund(t:Tower){return this.plan&&!this.wave?t.cost:stats(t).refund}
  sell(t:Tower){
    if(this.frontier||!this.towers.includes(t)||this.complete||(this.plan&&!this.plan.canSell(t)))return;
    this.money+=this.refund(t);
    this.towers=this.towers.filter(a=>a!==t);
    this.plan?.update();
    this.refreshSynergies();
    this.sound("click");
  }
  get needsMod(){return !this.frontier&&this.phase==="build" && this.wave===3 && this.mod===-1}
  install(mod:number){
    if(!this.needsMod||![0,1,2].includes(mod))return;
    this.mod=mod;
    if(mod===1)this.money+=150;
    if(mod===2){
      this.lives=Math.min(this.maxLives,this.lives+8);
      this.charge=this.charge.map(n=>n*.6);
    }
    this.sound("build");
  }
  begin(){
    if(this.phase!=="build"||this.needsMod||this.plan?.editing||(this.frontier&&!this.frontier.ready))return;
    let at=.05;
    const ambush=this.frontier?.ambush;
    this.queue=[];
    for(const [kind,count,interval] of this.groups){
      for(let j=0;j<count;j++){
        const flank=ambush&&!isBoss(kind)&&this.queue.length%3===1;
        this.queue.push({kind,at,dist:flank?ambush.dist:0});
        at+=interval??.65;
      }
      at+=.65;
    }
    const f=this.frontier;
    if(f){
      const lane=this.queue.filter(q=>!isBoss(q.kind)&&!q.dist);
      if(f.plan.fork)lane.forEach((q,i)=>q.bypass=i%3===2);
      if(f.elite&&lane.length){
        const index=[0,Math.floor(lane.length/2),lane.length-1][f.variant];
        lane[index].elite=f.variant+1;
      }
    }
    this.total=this.queue.length;
    this.phase="wave";
    this.countdown=0;
    this.wave++;this.elapsed=0;
    this.sound("wave");
  }
  position(e:Unit){
    const r=e.bypass&&this.frontier?.plan.bypass.length?this.frontier.plan.bypass:this.route;
    e.dist=Math.max(e.dist,r[0].dist);
    let i=1;
    while(i<r.length-1 && e.dist>r[i].dist)i++;
    const a=r[i-1],b=r[i],f=(e.dist-a.dist)/(b.dist-a.dist);
    e.x=a.x+(b.x-a.x)*f;
    e.y=a.y+(b.y-a.y)*f;
    if(Math.abs(a.x-b.x)>8)e.face=b.x>a.x?1:-1;
  }
  spawn(kind:number,dist=0,spawned=false,bypass=false,elite=0){
    // Return-tour siege leaders appear before the player has a full battery.
    const earlySiege=this.loadout?.tour&&this.wave<this.map.waves.length;
    const strength=earlySiege?Math.min(1,this.wave*.113):1;
    const bossMultiplier=this.operation?.boss??(this.frontier?(1.9+.35*this.mission)*(this.difficulty===0?.58:1)*strength:1.25+.31*Math.min(this.mission,2));
    const hp=Math.round(foes[kind].hp*([1,1.6,2,3][elite])*(isBoss(kind)&&!this.endless ? bossMultiplier*[.69,1,1.42][this.difficulty] : this.scale));
    const e:Unit={kind,bypass,elite,id:++this.id,x:0,y:0,hp,max:hp,dist,face:1,slow:0,burn:0,burnDps:0,acid:0,age:0,pulse:0,flash:0,spawned,shield:kind===15?1:0};
    this.position(e);
    this.enemies.push(e);
    this.listener?.creature(e,"spawn",this.time);
    if(spawned)this.effect(e,"spawn","#ef3459",.45,{size:70});
    if(isBoss(kind)){
      this.shake=Math.max(this.shake,9);
      const alertColor=kind===9?"#ff7d24":kind===10?"#ffd147":kind===17?"#e61a38":kind===18?"#92ff2e":kind===19?"#ffb830":"#ff2442";
      this.alert={
        title:foes[kind].name,
        subtitle:foes[kind].trait+" · Battlefield hazard incoming",
        color:alertColor,
        left:3.4,duration:3.4
      };
      this.effect(e,"rune",this.alert.color,.95,{size:148});
      if(this.phase==="wave")this.sound("boss");
    }
    return e;
  }
  hit(e:Unit,damage:number,t?:Tower,area=false,burn=false){
    if(e.hp<=0||missesAir(t,e))return;
    let reactionMult=1;
    if(t&&!burn){
      const rx=evaluateReaction(e,t.kind);
      reactionMult=rx.mult;
      if(rx.apply)rx.apply(e);
      if(rx.heal)e.hp=Math.min(e.max,e.hp+rx.heal);
      if(rx.shatterAegis){
        damage+=400;
        this.shake=Math.max(this.shake,10);
        this.effect(e,"rune","#fff08c",.9,{size:150});
        this.sound("chrono");
      }
      if(rx.sfx)this.sound(rx.sfx);
      if(rx.callout)this.listener?.react?.(e,rx.callout.text,rx.callout.color,rx.callout.stroke,this.time,rx.vfx);
    }
    const armour=t&&![3,5,7,15].includes(t.kind)&&!(t.kind===13&&t.evolution===2)&&!(t.kind===17&&t.evolution===2)&&!(t.kind===19&&t.evolution===2)?Math.max(foes[e.kind].armour,e.elite===2?.45:0):0;
    if(e.slow>0&&t?.kind===2)damage*=1.25;
    if((e.brittle??0)>0)damage*=1.3;
    const apExtra=(this.mod===0?.35:0)+this.bonuses.armourBonus;
    const bonus=(foes[e.kind].armour||isBoss(e.kind))?1+apExtra:1;
    const previous=e.hp;
    e.hp=Math.max(0,e.hp-damage*reactionMult*bonus*(e.acid>0?1.35:1-armour)*(area&&isAir(e.kind)?.5:1));
    const fraction=(previous-e.hp)/e.max;
    if(t)t.damage=(t.damage??0)+previous-e.hp;
    if(e.hp>0){
      if(!burn)this.listener?.wound(e,t,fraction,0,this.time,false);
      if((e.kind===7||e.kind===11)&&previous>=e.max*.5&&e.hp<e.max*.5)
        this.listener?.creature(e,"skill",this.time);
      return;
    }
    this.kills++;
    this.carnage=Math.min(1,this.carnage+(isBoss(e.kind)?.85:.14));
    this.streak++;
    this.streakTimer=1.85;
    if(this.streak>this.bestStreak)this.bestStreak=this.streak;
    if(t)t.kills++;
    const bounty=e.spawned?0:foes[e.kind].bounty+(this.mod===1?2:0);
    this.money+=bounty+(e.elite?25:0);
    if(e.elite){
      this.effect(e,"text","#ffce35",1.2,{text:"ELITE +25"});
      if((this.loadout?.rank??0)>=2)this.charge=this.charge.map(n=>Math.max(0,n-5));
    }
    this.listener?.wound(e,t,fraction,bounty,this.time,burn);
    if(isBoss(e.kind))this.effect(e,"rune","#ff2230",1.05,{size:170});
    if(e.kind===4)for(const back of [0,51])this.spawn(0,Math.max(0,e.dist-back),true,e.bypass);
    if(e.kind===12){
      if(e.burn>0||e.acid>0)this.effect(e,"text","#ffbd52",1.2,{text:"CAUTERIZED!"});
      else for(const back of [0,46])this.spawn(7,Math.max(0,e.dist-back),true,e.bypass);
    }
  }
  activate(index:number,pos?:Point){
    if(this.phase!=="wave"||this.charge[index]!==0||this.operation?.blackout)return false;
    if(index===0){
      if(!pos)return false;
      this.shake=15;
      this.effect(pos,"strike","#ffb130",1.14,{size:203});
      this.scars.push({x:pos.x,y:pos.y,kind:"crater",left:11,duration:11,radius:112,seed:++this.id});
      for(const e of [...this.enemies])if(distance(e,pos)<203)this.hit(e,510*(1+this.wave*.09)*this.bonuses.blastMult);
      this.sound("boom");
    }else{
      this.boost=8;
      for(const t of this.towers)this.effect(t,"boost","#ffbd57",.6,{size:118});
      this.sound("power");
    }
    this.charge[index]=powers[index].delay*(this.mod===2?.6:1)*this.bonuses.cooldownMult;
    return true;
  }
  fire(t:Tower){
    const {range,min,delay,power}=stats(t), k=t.kind;
    const candidates=this.enemies.filter(e=>{
      if(e.hp<=0||e.x<32||missesAir(t,e))return false;
      const d=distance(e,t);
      return d<=range&&d>=min;
    });
    if(!candidates.length){t.heat=0;return}
    candidates.sort((a,b)=>t.target===0?b.dist-a.dist:t.target===1?b.hp-a.hp:t.target===2?a.dist-b.dist:distance(t,a)-distance(t,b));
    if(k===12)candidates.sort((a,b)=>Number(isAir(b.kind))-Number(isAir(a.kind)));
    const first=candidates[0];
    t.cooldown+=delay;
    t.face=first.x<t.x?1:-1;t.flash=.13;
    const targets=[first];
    const blast=(size:number)=>this.enemies.filter(e=>e.hp>0 && distance(first,e)<=size);
    const a=t.evolution===1,b=t.evolution===2;
    const ignite=(e:Unit,seconds:number,dps:number)=>{
      if(e.kind===14)return;
      e.burn=Math.max(e.burn,seconds);
      e.burnDps=Math.max(e.burnDps,dps);
    };
    switch(k){
      case 0:{
        t.shots=(t.shots??0)+1;
        this.hit(first,power*(a&&t.shots%4===0?3:1),t);
        if(b&&candidates[1]){
          targets.push(candidates[1]);this.hit(candidates[1],power*.6,t);
        }
        break;
      }
      case 1: for(const e of blast(a?132:92)){
        if(e.kind!==5){
          e.slow=Math.max(e.slow,a?4:2);
          if(b)e.brittle=2;
        }
        this.hit(e,power,t,true);
      }break;
      case 2:{
        for(const e of blast(105))this.hit(e,power,t,true);
        if(a)this.fires.push({x:first.x,y:first.y,left:4,power:power*.4,t});
        if(b)for(let i=0;i<3;i++){
          const angle=i*Math.PI*2/3;
          const at={x:first.x+Math.cos(angle)*80,y:first.y+Math.sin(angle)*80};
          this.effect(at,'pulse','#ff9040',.55,{size:90});
          for(const e of this.enemies)if(distance(e,at)<90)this.hit(e,power*.45,t,true);
        }
        break;
      }
      case 3:{
        const chain:Unit[]=[first];
        for(let i=0;i<(a?7:4);i++){
          const e=chain[i];
          if(!e)break;
          if(i>0)targets.push(e);
          this.hit(e,power*(.82**i)*(b&&!i&&(foes[e.kind].armour||e.elite===2)?2:1),t);
          const next=this.enemies.find(o=>o.hp>0&&!chain.includes(o)&&distance(o,e)<178);
          if(next)chain.push(next);
        }
        break;
      }
      case 4:{
        const angle=Math.atan2(first.y-t.y,first.x-t.x);
        for(const e of candidates){
          if(Math.cos(angle-Math.atan2(e.y-t.y,e.x-t.x))<.76)continue;
          if(e.kind!==8||b)ignite(e,a?4:2,power*(a?3.5:1.75))
          this.hit(e,power,t,true);
        }
        break;
      }
      case 5:{
        this.hit(first,power*(b&&first.hp<first.max*.4?2:1),t);
        if(a){
          const x=first.x-t.x,y=first.y-t.y,d=distance(first,t);
          for(const e of candidates.slice(1)){
            const dx=e.x-first.x,dy=e.y-first.y;
            if(dx*x+dy*y>0&&Math.abs(dx*y-dy*x)<32*d){
              targets.push(e);this.hit(e,power,t);
            }
          }
        }
        break;
      }
      case 6:for(const e of blast(a?145:97)){
        e.acid=Math.max(e.acid,a?7:4);
        if(b)ignite(e,3,power*.55);
        this.hit(e,power,t,true);
      }break;
      case 7:
        t.heat=t.mark===first.id?Math.min(a?4:2,t.heat+delay):b?1:0;
        t.mark=first.id;this.hit(first,power*(1+t.heat),t);break;
      case 8:for(const e of candidates.slice(0,a?7:4)){if(e!==first)targets.push(e);this.hit(e,power*(b&&isBoss(e.kind)?2:1),t)}break;
      case 9:for(const e of blast(a?200:125)){
        if(b&&!isAir(e.kind)&&e.kind!==5)e.slow=Math.max(e.slow,2);
        this.hit(e,power,t,true);
        if(e.hp>0&&!isBoss(e.kind)&&!isAir(e.kind)&&(e.pushes??0)<5){
          e.pushes=(e.pushes??0)+1;
          e.dist=Math.max(0,e.dist-78);
          this.position(e);
        }
      }break;
      case 10:
        for(const e of candidates){
          if(b)ignite(e,3,power*.5);
          this.hit(e,power*(e.hp<e.max*(a?.6:.3)?2:1),t,true);
        }
        break;
      case 11:{
        const next=b?first:candidates[1]??first;
        targets.push(next);
        for(const e of [first,next]){
          this.hit(e,power*(isBoss(e.kind)?1.35:1),t);
          if(a)for(const other of this.enemies)if(e!==other&&distance(e,other)<85)this.hit(other,power*.5,t,true);
        }
        break;
      }
      case 12:{
        if(isAir(first.kind)){
          for(const e of blast(a?190:110))if(isAir(e.kind))this.hit(e,power*2,t);
        }else this.hit(first,power,t);
        const second=b&&candidates.slice(1).find(e=>e.hp>0);
        if(second){
          targets.push(second);
          this.hit(second,power*(isAir(second.kind)?2:1),t);
        }
        break;
      }
      case 13:{
        const aim=Math.atan2(first.y-t.y,first.x-t.x);
        for(const e of candidates){
          if(Math.cos(aim-Math.atan2(e.y-t.y,e.x-t.x))<.84)continue;
          this.hit(e,power*(distance(e,t)<=175?1.6:1)*(b&&isBoss(e.kind)?1.5:1),t,true);
          if(a&&e.hp>0&&!isBoss(e.kind)&&(e.pushes??0)<5){
            e.pushes=(e.pushes??0)+1;
            e.dist=Math.max(0,e.dist-65);
            this.position(e);
          }
        }
        break;
      }
      case 14:{
        // Sunlance: orbital solar pillar scorches clusters, hits burning foes +40%.
        const rad=a?155:95;
        const strikeAt=(center:Unit)=>{
          for(const e of this.enemies){
            if(e.hp<=0||distance(center,e)>rad)continue;
            const bonus=e.burn>0?1.4:1;
            this.hit(e,power*bonus,t,true);
            if(e.kind!==8)ignite(e,3,power*.45);
          }
          if(a)this.fires.push({x:center.x,y:center.y,left:3.5,power:power*.35,t,radius:155,color:'#ffd94a'});
        };
        strikeAt(first);
        if(b){
          const second=candidates.filter(e=>e!==first&&e.hp>0).sort((u,v)=>v.hp-u.hp)[0];
          if(second){targets.push(second);strikeAt(second)}
        }
        break;
      }
      case 15:{
        // Harpoon: ignores armour, inflicts heavy bleed, yanks ground foes backward.
        const yank=(e:Unit,dist:number,mult:number)=>{
          this.hit(e,power*mult*(b&&(isBoss(e.kind)||e.elite)?2.2:1),t);
          if(e.kind!==8)ignite(e,3.5,power*(b?1:.5));
          if(e.hp>0&&!isBoss(e.kind)&&!isAir(e.kind)&&(e.pushes??0)<5){
            e.pushes=(e.pushes??0)+1;
            e.dist=Math.max(0,e.dist-dist);
            this.position(e);
          }
        };
        yank(first,95,1);
        if(a){
          const extras=candidates.filter(e=>e!==first&&e.hp>0&&distance(e,first)<=165).slice(0,2);
          for(const extra of extras){targets.push(extra);yank(extra,65,.75)}
        }
        break;
      }
      case 16:{
        // Magma Vat: lobs bubbling lava that leaves persistent burning pools.
        const rad=a?140:100;
        for(const e of blast(rad)){
          if(b)e.acid=Math.max(e.acid,4);
          this.hit(e,power,t,true);
          if(e.kind!==8)ignite(e,2.5,power*.35);
        }
        this.fires.push({x:first.x,y:first.y,left:a?5.5:3.2,power:power*.42,t,radius:rad,slow:a,color:'#ff5214'});
        break;
      }
      case 17:{
        // Prism Disc: ricochets between nearby enemies, +50% shatter vs chilled/brittle.
        const chain:Unit[]=[first];
        const maxHits=a?7:4;
        for(let i=0;i<maxHits;i++){
          const e=chain[i];
          if(!e)break;
          if(i>0)targets.push(e);
          const shatter=e.slow>0||(e.brittle??0)>0?1.5:1;
          const ramp=a?1+i*.12:1;
          this.hit(e,power*ramp*shatter,t);
          if(b)e.brittle=Math.max(e.brittle??0,2.5);
          const next=this.enemies.find(o=>o.hp>0&&!chain.includes(o)&&distance(o,e)<210);
          if(next)chain.push(next);
        }
        break;
      }
      case 18:{
        // War Drum: damages all nearby foes and energizes adjacent allied towers.
        for(const e of candidates){
          if(e!==first)targets.push(e);
          if(b)e.brittle=Math.max(e.brittle??0,2.5);
          this.hit(e,power*(b?2:1),t,true);
        }
        const auraRange=a?320:220;
        for(const ally of this.towers){
          if(distance(ally,t)<=auraRange){
            ally.auraHaste=Math.max(ally.auraHaste??0,a?.40:.25);
            ally.auraBonus=Math.max(ally.auraBonus??0,a?.25:.15);
            ally.auraTimer=2.6;
          }
        }
        break;
      }
      case 19:{
        // Valkyrie Bay: autonomous hunter drones hunt flyers and runners across wide range.
        const sorted=candidates.slice().sort((u,v)=>Number([0,1,3,7,13].includes(v.kind))-Number([0,1,3,7,13].includes(u.kind))||v.dist-u.dist);
        const picks=b?[sorted[0]]:sorted.slice(0,a?4:2);
        targets.length=0;
        for(const e of picks){
          targets.push(e);
          const bonus=[0,1,3,7,13].includes(e.kind)?1.35:1;
          this.hit(e,power*(b?3:1)*bonus,t);
        }
        break;
      }
      default:this.hit(first,power,t);
    }
    this.listener?.volley(t,targets,range,this.time);
  }
  advance(e:Unit,dt:number){
    const k=e.kind;
    e.age+=dt;e.pulse+=dt;
    if(e.brittle)e.brittle=Math.max(0,e.brittle-dt);
    if(e.stasis)e.stasis=Math.max(0,e.stasis-dt);
    if(e.stagger)e.stagger=Math.max(0,e.stagger-dt);
    if(e.antiHeal)e.antiHeal=Math.max(0,e.antiHeal-dt);
    if(e.surge)e.surge=Math.max(0,e.surge-dt);
    if(e.aegis)e.aegis=Math.max(0,e.aegis-dt);
    if(e.shieldDown){
      e.shieldDown=Math.max(0,e.shieldDown-dt);
      if(k===15&&e.shieldDown===0&&e.acid<=0)e.shield=1;
    }
    e.slow-=dt;e.acid-=dt;e.burn-=dt;e.flash-=dt;
    if(e.burn>0)this.hit(e,e.burnDps*dt,undefined,false,true);else e.burnDps=0;
    if(e.hp<=0)return;
    // Plague Butcher (16): regenerates flesh unless purified by Acid, Solar, or Solar Pyre!
    if(k===16&&(e.antiHeal??0)<=0&&e.acid<=0&&!this.frontier?.inActivePyre(e)){
      e.hp=Math.min(e.max,e.hp+22*dt);
    }
    if(k===6&&e.pulse>=2){
      e.pulse=0;
      if(!this.frontier?.inActivePyre(e)){
        this.listener?.creature(e,"skill",this.time);
        for(const other of this.enemies)if(other!==e&&other.hp>0&&distance(other,e)<155)
          other.hp=Math.min(other.max,other.hp+Math.min(160,other.max*.14));
        this.effect(e,"pulse","#81ff64",.46,{size:155});
      }
    }
    // Broodmother (12): periodically spawns Cinderlings when unchilled.
    if(k===12&&e.slow<=0&&e.pulse>=4.5){
      e.pulse=0;
      this.listener?.creature(e,"skill",this.time);
      this.spawn(0,Math.max(0,e.dist-28),true,e.bypass);
    }
    // Dread Shrieker (13): rattles the closest turret briefly.
    if(k===13&&e.pulse>=3.8){
      e.pulse=0;
      const victim=this.towers
        .filter(t=>(t.stunImmunity??0)<=0&&distance(t,e)<=200)
        .sort((u,v)=>distance(u,e)-distance(v,e))[0];
      if(victim){
        this.listener?.creature(e,"skill",this.time);
        victim.stun=.6;victim.stunImmunity=6;
        this.effect(victim,"pulse","#d56cff",.55,{size:88});
      }
    }
    if((k===10||k===11)&&e.pulse>=4){
      e.pulse=0;
      this.listener?.creature(e,"skill",this.time);
      const summonDist=Math.max(0,e.dist-25);
      const minion=this.spawn(k===10?1:7,summonDist,true);
      this.scars.push({x:minion.x,y:minion.y,kind:"rift",left:5.5,duration:5.5,radius:96,seed:++this.id});
    }
    // Goremaw (17 BOSS): devours nearby minion to heal (unless seared), else vomits Ash Hounds.
    if(k===17){
      const cd=e.slow>0?9:4.5;
      if(e.pulse>=cd){
        e.pulse=0;
        this.listener?.creature(e,"skill",this.time);
        const prey=(e.antiHeal??0)<=0?this.enemies.find(o=>o!==e&&o.hp>0&&!isBoss(o.kind)&&distance(o,e)<170):undefined;
        if(prey){
          prey.hp=0;
          e.hp=Math.min(e.max,e.hp+e.max*.06);
          this.effect(prey,"rune","#e61830",.75,{size:105});
          this.alert={title:"Goremaw devoured!",subtitle:"Sear the maw with Fire, Acid, or Sunlance!",color:"#ff223b",left:2.4,duration:2.4};
        }else{
          for(const off of [20,52])this.spawn(1,Math.max(0,e.dist-off),true,e.bypass);
        }
      }
      if(!e.mutated&&e.hp<e.max*.5){
        e.mutated=true;
        this.shake=15;
        this.scars.push({x:e.x,y:e.y,kind:"crater",left:10,duration:10,radius:140,seed:++this.id});
        this.effect(e,"rune","#e61a38",1.05,{size:175});
        for(const victim of this.towers.filter(t=>(t.stunImmunity??0)<=0).sort((u,v)=>distance(u,e)-distance(v,e)).slice(0,2)){
          victim.stun=1.2;victim.stunImmunity=7;
          this.effect(victim,"pulse","#ff263d",.85,{size:102});
        }
      }
    }
    // Vexis (18 BOSS): births Mawlings & heals allies; molts at 50% HP flipping weaknesses!
    if(k===18){
      if(e.pulse>=4.4){
        e.pulse=0;
        this.listener?.creature(e,"skill",this.time);
        this.spawn(e.molted?7:0,Math.max(0,e.dist-30),true,e.bypass);
        if(!this.frontier?.inActivePyre(e)){
          for(const other of this.enemies)if(other!==e&&other.hp>0&&distance(other,e)<160)
            other.hp=Math.min(other.max,other.hp+other.max*.1);
        }
      }
      if(!e.molted&&e.hp<e.max*.5){
        e.molted=true;
        this.shake=14;
        this.scars.push({x:e.x,y:e.y,kind:"rift",left:9,duration:9,radius:135,seed:++this.id});
        this.effect(e,"rune","#8ef224",1.05,{size:175});
        this.listener?.creature(e,"skill",this.time);
        this.alert={title:"Vexis molted!",subtitle:"Switch to Ice, Arc, or Railguns!",color:"#96ff32",left:3.2,duration:3.2};
      }
    }
    // Azrael (19 BOSS): dark-lightning rift spawns Dread Shrieker + EMP; Eclipse Aegis at 66% & 33% HP!
    if(k===19){
      if(e.pulse>=4.8){
        e.pulse=0;
        this.listener?.creature(e,"skill",this.time);
        const flyer=this.spawn(13,Math.max(0,e.dist-24),true,e.bypass);
        this.scars.push({x:flyer.x,y:flyer.y,kind:"rift",left:6,duration:6,radius:110,seed:++this.id});
        const victim=this.towers
          .filter(t=>(t.stunImmunity??0)<=0&&distance(t,e)<=250)
          .sort((u,v)=>distance(u,e)-distance(v,e))[0];
        if(victim){
          victim.stun=1.3;victim.stunImmunity=7;
          this.effect(victim,"pulse","#ffb830",.85,{size:104});
        }
      }
      if((e.aegisStage??0)<1&&e.hp<e.max*.66){
        e.aegisStage=1;e.aegis=2.4;
        this.effect(e,"rune","#ffd85e",1,{size:185});
        this.alert={title:"Eclipse Aegis!",subtitle:"Break with Beams, Arcs, or Sunlance!",color:"#ffd24c",left:3,duration:3};
      }else if((e.aegisStage??0)<2&&e.hp<e.max*.33){
        e.aegisStage=2;e.aegis=2.4;
        this.effect(e,"rune","#ff6824",1.05,{size:195});
        this.alert={title:"Eclipse Aegis!",subtitle:"Break with Beams, Arcs, or Sunlance!",color:"#ff7a2e",left:3,duration:3};
      }
    }
    let speed=foes[k].speed*(e.elite===1?1.45:1)*(k===1?this.operation?.speed??1:1);
    if(k===9&&e.age%5>3.8&&e.age%5<=3.8+dt){
      this.listener?.creature(e,"skill",this.time);
      // Seismic Slam cracks the terrain and briefly EMP-stuns the nearest turret in Frontier.
      this.scars.push({x:e.x,y:e.y,kind:"fault",left:7.5,duration:7.5,radius:118,seed:++this.id});
      this.effect(e,"rune","#ff6d1f",.75,{size:136});
      this.shake=Math.max(this.shake,9);
      if(this.frontier){
        const victim=this.towers
          .filter(t=>(t.stunImmunity??0)<=0&&distance(t,e)<=215)
          .sort((a,b)=>distance(a,e)-distance(b,e))[0];
        if(victim){
          victim.stun=1.35;
          victim.stunImmunity=6.5;
          this.effect(victim,"pulse","#ff7924",.9,{size:105});
          this.effect(victim,"text","#ffae4c",1.1,{text:"EMP DISRUPT"});
          this.alert={title:"Seismic fault",subtitle:"The Warden disrupted "+guns[victim.kind].name,color:"#ff7d24",left:2.4,duration:2.4};
        }
      }
    }
    if(k===11&&!e.mutated&&e.hp<e.max*.55){
      e.mutated=true;
      this.shake=16;
      this.carnage=1;
      this.scars.push({x:e.x,y:e.y,kind:"crater",left:12,duration:12,radius:155,seed:++this.id});
      this.effect(e,"rune","#ff1f3b",1.1,{size:185});
      this.sound("boom");
      this.alert={title:"Rift cataclysm",subtitle:"Malachar shattered the battlefield!",color:"#ff2442",left:3.2,duration:3.2};
      if(this.frontier){
        const laneEnd=this.route[this.route.length-1].dist;
        const tearDist=Math.min(laneEnd-160,Math.max(e.dist+120,laneEnd*.48));
        if(tearDist>0&&tearDist<laneEnd-120){
          const flanker=this.spawn(0,tearDist,true);
          this.spawn(0,Math.max(0,tearDist-45),true);
          this.scars.push({x:flanker.x,y:flanker.y,kind:"rift",left:8,duration:8,radius:124,seed:++this.id});
          this.effect(flanker,"rune","#d93bff",1,{size:142});
        }
        for(const t of this.towers){
          if((t.stunImmunity??0)<=0&&distance(t,e)<=175){
            t.stun=1.1;t.stunImmunity=7;
            this.effect(t,"pulse","#ff2f4e",.8,{size:102});
          }
        }
      }
    }
    if(k===9&&e.age%5>3.8)speed*=2.35;
    if(e.hp<e.max*.5)speed*=k===7?2:k===16?1.55:k===11?1.48:k===18&&e.molted?1.35:1;
    if((e.surge??0)>0)speed*=1.3;
    e.dist+=speed*dt*((e.stagger??0)>0?.15:(e.stasis??0)>0?.35:e.slow>0?(isBoss(k)?.78:.52):1);
    if(e.dist>=this.route[this.route.length-1].dist){
      if(this.shield&&!isBoss(k)){
        this.shield=false;e.hp=0;
        this.effect(e,'text','#80eaff',1.3,{text:'SHIELD BLOCK'});
        return;
      }
      this.lives=Math.max(0,this.lives-foes[k].hit);
      if(!this.lives&&this.frontier){
        const tip=isBoss(k)?'Counter '+foes[k].name+': '+(foes[k].weak??'Set a Longshot to Strong and save Overdrive.'):
          e.bypass?'Cover the shortcut where it joins the main road.':
          isAir(k)?'Use Arc coil, Skybreaker or Valkyrie drones. Flyers fly over mines and mortars.':
          k===14?'Brimstone Hulk resists fire! Hit it with Frostbite or Prism Disc for Thermal Shock.':
          k===15?'Void Leech blocks beams until a kinetic round or acid breaks its Null Shield.':
          k===16?'Purify Plague Butcher with Blight, Sunlance or Solar Pyre to stop regeneration.':
          k===12?'Burn or corrode Broodmother before death to stop Mawlings bursting out.':
          k===5?'Ice cannot slow a Wraith. Cover the last bend with rapid fire.':
          foes[k].armour?'Aim a Longshot at the strongest demon to pierce armour.':
          k===6?'Target the healer before its next pulse.':
          'Place Frostbite ahead of Hellfire for 25% more shell damage.';
        this.defeatHint=foes[k].name+' broke through on wave '+this.wave+'. '+tip;
      }
      e.hp=0;this.shake=10;
      this.carnage=Math.min(1,this.carnage+.45);
      this.sound("alarm");
      this.effect(e,"breach","#ff3020",.72,{size:126});
      this.effect(e,"text","#ff6246",1,{text:"-"+foes[k].hit});
    }else this.position(e);
  }
  advanceEffects(dt:number){
    this.time+=dt;
    this.shake=Math.max(0,this.shake-dt*32);
    this.carnage=Math.max(0,this.carnage-dt*.28);
    if(this.streakTimer>0){
      this.streakTimer=Math.max(0,this.streakTimer-dt);
      if(this.streakTimer===0)this.streak=0;
    }
    this.effects=this.effects.filter(f=>(f.left-=dt)>0);
    this.scars=this.scars.filter(s=>(s.left-=dt)>0);
    if(this.alert&&(this.alert.left-=dt)<=0)this.alert=null;
    for(const t of this.towers)t.flash=Math.max(0,t.flash-dt);
  }
  step(dt:number,auto=false){
    if(this.complete)return;
    this.advanceEffects(dt);
    if(this.purgeTimer>0){
      this.purgeTimer+=dt;
      this.shake=Math.max(this.shake,8*(1-Math.min(1,this.purgeTimer/2.5)));
      if(this.purgeTimer>=2.5){
        this.phase="victory";
        this.sound("win");
      }
      return;
    }
    if(this.phase==="build"){
      if(auto&&!this.frontier?.pressure&&this.wave>0&&!this.needsMod&&!this.plan?.editing&&(!this.frontier||this.frontier.ready)&&(this.countdown-=dt)<=0)this.begin();
      return;
    }
    this.elapsed+=dt;
    this.charge=this.charge.map(s=>Math.max(0,s-dt));
    this.boost=Math.max(0,this.boost-dt);
    while(this.queue.length&&this.elapsed>=this.queue[0].at){
      const next=this.queue.shift()!;
      this.spawn(next.kind,next.dist,false,next.bypass,next.elite);
    }
    for(const e of [...this.enemies])if(e.hp>0)this.advance(e,dt);
    for(const fire of this.fires){
      const rad=fire.radius??105;
      for(const e of this.enemies)if(e.hp>0&&distance(e,fire)<=rad){
        if(fire.slow&&e.kind!==5)e.slow=Math.max(e.slow,.6);
        this.hit(e,fire.power*dt,fire.t,true,true);
      }
      fire.left-=dt;
    }
    this.fires=this.fires.filter(a=>a.left>0);
    this.frontier?.checkMines(dt);
    this.frontier?.tickLandmarks(dt);
    if(!this.lives){this.phase="defeat";this.sound("lose");return}
    for(const t of this.towers){
      if(t.auraTimer&&t.auraTimer>0){
        t.auraTimer=Math.max(0,t.auraTimer-dt);
        if(t.auraTimer===0){t.auraHaste=0;t.auraBonus=0}
      }
      if(t.stunImmunity)t.stunImmunity=Math.max(0,t.stunImmunity-dt);
      if(t.stun&&t.stun>0){
        t.stun=Math.max(0,t.stun-dt);
        t.heat=0;
        continue;
      }
      t.cooldown=Math.max(-.03,t.cooldown-dt*(this.boost>0?2:1));
      if(t.cooldown<=0)this.fire(t);
    }
    this.enemies=this.enemies.filter(e=>e.hp>0);
    if(this.queue.length===0&&this.enemies.length===0){
      this.fires=[];
      const f=this.frontier;
      if(f?.pressure){
        this.lives=Math.max(0,this.lives-f.pressure);
        this.effect(this.route.at(-1)!,'text','#ff7142',1.6,{text:'GATE BURN −'+f.pressure});
        if(!this.lives){
          this.defeatHint='Gate burn destroyed the bunker. Extend to '+f.required+' tiles before wave '+this.wave+' to prevent that damage.';
          this.phase='defeat';this.sound('lose');return;
        }
      }
      if(f?.risk)this.money+=95;
      if(!this.endless&&this.wave===this.map.waves.length){
        this.phase="victory";this.sound("win");return;
      }
      const reward=this.frontier?30+this.wave*2:70+this.wave*6;
      this.money+=reward;this.countdown=f?3:5;
      if(!this.frontier)this.effect({x:836,y:199},"text","#fff4ba",2.1,{text:"WAVE CLEAR    +"+reward});
      this.phase="build";this.sound("build");
      this.frontier?.next();
    }
  }
}

import { foes, guns, missions, powers, type Coord, type Group, type Point } from "./data";
import {Plan,minimum,radius} from "./planning";
import {sites} from "./route";
import {FrontierPlan} from "./frontier-plan";
import {Frontier,encounters} from "./frontier";
import {operations,proficiency,type Loadout} from "./career";
import {computeResearch,type ResearchBonuses,type ResearchLevels} from "./research";

export type Sound = "boom"|"click"|"build"|"alarm"|"wave"|"win"|"lose"|"power"|"supply"|"deal";
export type Unit = Point & {
  pushes?:number;
  id:number; kind:number; hp:number; max:number; dist:number; face:number;
  slow:number; burn:number; burnDps:number; acid:number; flash:number; age:number; pulse:number; spawned:boolean;
  mutated?:boolean;
};
export type Tower = Point & {
  pad:number; kind:number; level:number; path:number; target:number; cost:number; cooldown:number;
  face:number; flash:number; mark:number; heat:number; kills:number; linked?:boolean;
  damage?:number; bonus?:number; haste?:number;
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
}
export const distance=(a:Point,b:Point)=>Math.hypot(a.x-b.x,a.y-b.y);
const point=([x,y]:Coord)=>({x,y});
const round=(n:number)=>Math.round(n/5)*5;

export function stats(t:Tower) {
  const g=guns[t.kind], force=t.path===1, tuned=t.path===2;
  return {
    power:Math.round(g.damage*(force?1.9:1)*(t.level===3?1.8:1)*(1+(t.bonus??0))*(1+(t.researchBonus??0))),
    range:Math.round(radius(t.kind,!!t.linked)*(tuned?1.28:1)*(t.level===3?1.1:1)),
    min:minimum(t.kind,!!t.linked),
    delay:g.delay/(tuned?1.45:1)/(1+(t.haste??0)+(t.linkHaste??0)),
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
  queue:{at:number;kind:number;dist?:number}[]=[];
  time=0; elapsed=0; wave=0; lives=20; money:number; kills=0; total=0;
  id=0; shake=0; charge=[0,0]; boost=0; countdown=0; mod=-1;
  sound:(cue:Sound)=>void=()=>{};
  listener?:CombatListener;
  plan?:Plan;
  frontier?:Frontier;
  get operation(){return this.loadout?.operation===undefined?undefined:operations[this.loadout.operation]}
  constructor(public mission:number,public endless:boolean,public difficulty:number,custom=false,frontier=false,seed=Math.random()*4294967296,research?:ResearchLevels,public loadout?:Loadout) {
    this.bonuses=computeResearch(research);
    this.maxLives=20+this.bonuses.bunkerBonus;
    this.lives=this.maxLives;
    this.map=missions[mission];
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
      const op=this.operation;
      if(op)this.map={...this.map,waves:op.groups,name:op.name,ending:'Challenge clear. '+guns[op.gun].name+' is available in the Armoury.'};
      this.pads=sites;
      this.plan=new FrontierPlan(this);
      this.route=this.plan.line;
      this.build([18,47,39][mission],0);
      this.money=[110,50,15][difficulty]+this.bonuses.startCredits+(op?90:0);
      this.frontier=new Frontier(this,seed);
      this.refreshSynergies();
    }else if(custom){
      this.pads=sites;
      this.plan=new Plan(this);
      this.route=this.plan.line;
    }
  }
  get complete() { return this.phase==="victory"||this.phase==="defeat"; }
  get stars(){return this.phase!=="victory"?0:this.lives>=this.maxLives?3:this.lives>=Math.ceil(this.maxLives*.6)?2:1}
  get cleared(){return this.wave-Number(this.phase==="wave"||this.phase==="defeat")}
  get number(){return this.wave+Number(this.phase==="build")}
  get groups():Group[] {
    const i=Math.max(1,this.number);
    if(!this.endless)return this.map.waves[i-1];
    const pack:Group[]=[[0,10,.8],[1,7],[2,4],[3,8],[4,5],[5,9],[6,3],[7,8],[8,4]];
    const list:Group[]=[];
    for(let n=0;n<Math.min(7,Math.ceil(i/2));n++){
      const [kind,count,gap]=pack[(i-1-n)%Math.min(i,9)];
      list.push([kind,Math.ceil(count*(1+Math.min(.65,i*.027))),gap??Math.max(.32,.7-i*.025)]);
    }
    if(i%5===0)list.splice(1,0,[9+((i/5-1)%3),Math.ceil(i/20),2]);
    return list;
  }
  get scale(){
    const n=Math.max(0,this.wave-1);
    if(this.frontier){
      const growth=this.endless?1.147**n:1.117**n;
      const op=this.operation;
      // Short challenges reach their peak earlier. Blackout lacks both
      // emergency powers, so leave room to respond with turret upgrades.
      const pressure=op?(op.blackout?.82:1+n*(op.boss?.04:op.cap?.085:.145)):1;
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
    t.level++;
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
        const flank=ambush&&kind<9&&this.queue.length%3===1;
        this.queue.push({kind,at,dist:flank?ambush.dist:0});
        at+=interval??.65;
      }
      at+=.65;
    }
    this.total=this.queue.length;
    this.phase="wave";
    this.countdown=0;
    this.wave++;this.elapsed=0;
    this.sound("wave");
  }
  position(e:Unit){
    const r=this.route;
    let i=1;
    while(i<r.length-1 && e.dist>r[i].dist)i++;
    const a=r[i-1],b=r[i],f=(e.dist-a.dist)/(b.dist-a.dist);
    e.x=a.x+(b.x-a.x)*f;
    e.y=a.y+(b.y-a.y)*f;
    if(Math.abs(a.x-b.x)>8)e.face=b.x>a.x?1:-1;
  }
  spawn(kind:number,dist=0,spawned=false){
    const bossMultiplier=this.operation?.boss??(this.frontier?(1.9+.35*this.mission)*(this.difficulty===0?.74:1):1.25+.31*this.mission);
    const hp=Math.round(foes[kind].hp*(kind>=9&&!this.endless ? bossMultiplier*[.69,1,1.42][this.difficulty] : this.scale));
    const e:Unit={kind,id:++this.id,x:0,y:0,hp,max:hp,dist,face:1,slow:0,burn:0,burnDps:0,acid:0,age:0,pulse:0,flash:0,spawned};
    this.position(e);
    this.enemies.push(e);
    this.listener?.creature(e,"spawn",this.time);
    if(spawned)this.effect(e,"spawn","#ef3459",.45,{size:70});
    if(kind>=9){
      this.shake=Math.max(this.shake,9);
      this.alert={
        title:foes[kind].name,
        subtitle:foes[kind].trait+" · Battlefield hazard incoming",
        color:kind===9?"#ff7d24":kind===10?"#ffd147":"#ff2442",
        left:3.4,duration:3.4
      };
      this.effect(e,"rune",this.alert.color,.95,{size:148});
    }
    return e;
  }
  hit(e:Unit,damage:number,t?:Tower,area=false,burn=false){
    if(e.hp<=0)return;
    const armour=t&&![3,5,7].includes(t.kind)?foes[e.kind].armour:0;
    const apExtra=(this.mod===0?.35:0)+this.bonuses.armourBonus;
    const bonus=(foes[e.kind].armour||e.kind>=9)?1+apExtra:1;
    const previous=e.hp;
    e.hp=Math.max(0,e.hp-damage*bonus*(e.acid>0?1.35:1-armour)*(area&&e.kind===3?.5:1));
    const fraction=(previous-e.hp)/e.max;
    if(t)t.damage=(t.damage??0)+previous-e.hp;
    if(e.hp>0){
      if(!burn)this.listener?.wound(e,t,fraction,0,this.time,false);
      if((e.kind===7||e.kind===11)&&previous>=e.max*.5&&e.hp<e.max*.5)
        this.listener?.creature(e,"skill",this.time);
      return;
    }
    this.kills++;
    this.carnage=Math.min(1,this.carnage+(e.kind>=9?.85:.14));
    this.streak++;
    this.streakTimer=1.85;
    if(this.streak>this.bestStreak)this.bestStreak=this.streak;
    if(t)t.kills++;
    const bounty=e.spawned?0:foes[e.kind].bounty+(this.mod===1?2:0);
    this.money+=bounty;
    this.listener?.wound(e,t,fraction,bounty,this.time,burn);
    if(e.kind>=9)this.effect(e,"rune","#ff2230",1.05,{size:170});
    if(e.kind===4)for(const back of [0,51])this.spawn(0,Math.max(0,e.dist-back),true);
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
      if(e.hp<=0||e.x<32)return false;
      const d=distance(e,t);
      return d<=range&&d>=min;
    });
    if(!candidates.length){t.heat=0;return}
    candidates.sort((a,b)=>t.target===0?b.dist-a.dist:t.target===1?b.hp-a.hp:t.target===2?a.dist-b.dist:distance(t,a)-distance(t,b));
    const first=candidates[0];
    t.cooldown+=delay;
    t.face=first.x<t.x?1:-1;t.flash=.13;
    const targets=[first];
    const blast=(size:number)=>this.enemies.filter(e=>e.hp>0 && distance(first,e)<=size);
    switch(k){
      case 1: for(const e of blast(92)){
        if(e.kind!==5)e.slow=2;
        this.hit(e,power,t,true);
      }break;
      case 2: for(const e of blast(105))this.hit(e,power,t,true);break;
      case 3:{
        const chain:Unit[]=[first];
        for(let i=0;i<4;i++){
          const e=chain[i];
          if(!e)break;
          if(i>0)targets.push(e);
          this.hit(e,power*(.82**i),t);
          const next=this.enemies.find(o=>o.hp>0&&!chain.includes(o)&&distance(o,e)<178);
          if(next)chain.push(next);
        }
        break;
      }
      case 4:{
        const angle=Math.atan2(first.y-t.y,first.x-t.x);
        for(const e of candidates){
          if(Math.cos(angle-Math.atan2(e.y-t.y,e.x-t.x))<.76)continue;
          if(e.kind!==8){e.burn=2;e.burnDps=power*1.75}
          this.hit(e,power,t,true);
        }
        break;
      }
      case 6:for(const e of blast(97)){e.acid=4;this.hit(e,power,t,true)}break;
      case 7:
        t.heat=t.mark===first.id?Math.min(2,t.heat+delay):0;
        t.mark=first.id;this.hit(first,power*(1+t.heat),t);break;
      case 8:for(const e of candidates.slice(0,4)){if(e!==first)targets.push(e);this.hit(e,power,t)}break;
      case 9:for(const e of blast(125)){
        this.hit(e,power,t,true);
        if(e.hp>0&&e.kind<9&&e.kind!==3&&(e.pushes??0)<5){
          e.pushes=(e.pushes??0)+1;
          e.dist=Math.max(0,e.dist-78);
          this.position(e);
        }
      }break;
      case 10:
        for(const e of candidates)this.hit(e,power*(e.hp<e.max*.3?2:1),t,true);
        break;
      case 11:{
        const next=candidates[1]??first;
        targets.push(next);
        for(const e of [first,next])this.hit(e,power*(e.kind>=9?1.35:1),t);
        break;
      }
      default:this.hit(first,power,t);
    }
    this.listener?.volley(t,targets,range,this.time);
  }
  advance(e:Unit,dt:number){
    const k=e.kind;
    e.age+=dt;e.pulse+=dt;
    e.slow-=dt;e.acid-=dt;e.burn-=dt;e.flash-=dt;
    if(e.burn>0)this.hit(e,e.burnDps*dt,undefined,false,true);
    if(e.hp<=0)return;
    if(k===6&&e.pulse>=2){
      e.pulse=0;
      this.listener?.creature(e,"skill",this.time);
      for(const other of this.enemies)if(other!==e&&other.hp>0&&distance(other,e)<155)
        other.hp=Math.min(other.max,other.hp+Math.min(160,other.max*.14));
      this.effect(e,"pulse","#81ff64",.46,{size:155});
    }
    if(k>=10&&e.pulse>=4){
      e.pulse=0;
      this.listener?.creature(e,"skill",this.time);
      const summonDist=Math.max(0,e.dist-25);
      const minion=this.spawn(k===10?1:7,summonDist,true);
      this.scars.push({x:minion.x,y:minion.y,kind:"rift",left:5.5,duration:5.5,radius:96,seed:++this.id});
    }
    let speed=foes[k].speed*(k===1?this.operation?.speed??1:1);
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
    if(e.hp<e.max*.5)speed*=k===7?2:k===11?1.48:1;
    e.dist+=speed*dt*(e.slow>0?(k>=9?.78:.52):1);
    if(e.dist>=this.route[this.route.length-1].dist){
      this.lives=Math.max(0,this.lives-foes[k].hit);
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
    if(this.phase==="build"){
      if(auto&&this.wave>0&&!this.needsMod&&!this.plan?.editing&&(!this.frontier||this.frontier.ready)&&(this.countdown-=dt)<=0)this.begin();
      return;
    }
    this.elapsed+=dt;
    this.charge=this.charge.map(s=>Math.max(0,s-dt));
    this.boost=Math.max(0,this.boost-dt);
    while(this.queue.length&&this.elapsed>=this.queue[0].at){
      const next=this.queue.shift()!;
      this.spawn(next.kind,next.dist);
    }
    for(const e of [...this.enemies])if(e.hp>0)this.advance(e,dt);
    this.frontier?.checkMines();
    this.frontier?.tickLandmarks(dt);
    if(!this.lives){this.phase="defeat";this.sound("lose");return}
    for(const t of this.towers){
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
      if(!this.endless&&this.wave===this.map.waves.length){
        this.phase="victory";this.sound("win");return;
      }
      const reward=this.frontier?30+this.wave*2:70+this.wave*6;
      this.money+=reward;this.countdown=5;
      if(!this.frontier)this.effect({x:836,y:199},"text","#fff4ba",2.1,{text:"WAVE CLEAR    +"+reward});
      this.phase="build";this.sound("build");
      this.frontier?.next();
    }
  }
}

import {foes,guns,type Group} from './data';
import {sites} from './route';
import type {FrontierPlan} from './frontier-plan';
import {missionLandmarks,type Landmark} from './frontier-landmarks';
import {distance,type Run,type Tower} from './sim';
import {radius,minimum} from './planning';
import {accepts,artillery,supported} from './supply';

export const MINE=12, AMMO=13, CORE=14, REPAIR=15;
export const MINE_RADIUS=174;
export type DropCategory='weapons'|'engineering'|'technology';
export const category=(id:number):DropCategory=>id<MINE?'weapons':id===MINE?'engineering':'technology';
export const tech=[
  {name:'Spike mine',tag:'Road trap',color:'#ff9d38',desc:'Blasts a pack for 480 damage. Rearms every wave.'},
  {name:'Sabot rounds',tag:'All weapons',color:'#ff7251',desc:'All towers deal 20% more damage for this run.'},
  {name:'Flux core',tag:'All weapons',color:'#54edff',desc:'All towers fire 18% faster for this run.'},
  {name:'Repair kit',tag:'Bunker',color:'#9fff82',desc:'Restore 6 bunker health and recharge both powers.'}
];
export const reward=(id:number)=>id<MINE?guns[id]:tech[id-MINE];
export const descriptions=[
  'Rapid fire cuts through runners. Weak against armour.',
  'Slows packs by 48% for two seconds. Pair with explosives.',
  'Explosive shells hit whole packs. Keep targets outside the red ring.',
  'Lightning jumps between four enemies and ignores armour.',
  'Sprays fire in a cone. Burns targets for two seconds.',
  'Pierces armour from long range. Aim at the strongest demon.',
  'Corrodes armour. Affected targets take 35% more damage.',
  'A sustained beam triples its damage in two seconds.',
  'Launches missiles at up to four different targets at once.',
  'Pulses push ground troops back into your firing line.',
  'Slices nearby enemies. Double damage below 30% health.',
  'Twin beams focus on a lone enemy. +35% against bosses.'
];

export function cardInsight(r:Run,id:number):string{
  const f=r.frontier!;
  const p=f.plan;
  if(id===AMMO)return 'Stacks to +'+(f.ammo+1)*20+'% all turret damage';
  if(id===CORE)return 'Stacks to +'+(f.cores+1)*18+'% all fire rate';
  if(id===REPAIR)return 'Heals to '+Math.min(r.maxLives,r.lives+6)+'/'+r.maxLives+' · Ready powers';
  if(id===MINE){
    const dmg=Math.round(480*r.bonuses.blastMult);
    return dmg+' blast · '+f.minePads.length+' road slot'+(f.minePads.length===1?'':'s');
  }
  const pads=[...p.free.keys()].filter(i=>f.canPlace(id,i));
  let bestCov=0;
  const span=radius(id,true),near=minimum(id,true);
  for(const pad of pads){
    const cov=p.road.filter(j=>{
      const d=distance(sites[pad],sites[j]);
      return d<=span&&d>=near;
    }).length;
    if(cov>bestCov)bestCov=cov;
  }
  const hasArmour=r.groups.some(([k])=>foes[k].armour>0||k>=9);
  if((id===3||id===5||id===6||id===7)&&hasArmour)return 'Counters armoured demons · Hits '+bestCov+' tiles';
  if(artillery.includes(id))return 'Rear link synergy · Covers '+bestCov+' tiles';
  return 'Best site covers '+bestCov+' road tile'+(bestCov===1?'':'s');
}

// Extra encounters ease players into a shorter road. Every fourth wave
// brings two groups through different points on the same growing lane.
export function encounters(story:Group[][],mission:number):Group[][]{
  const intro:Group[][]=[[[0,8+mission*2,.89]],[[0,7,.58],[1,4+mission,.8]],[[2,2+mission],[0,9,.42],[1,4]]];
  return [...intro,...story.slice(0,1),[[3,4+mission],[0,11,.38],[2,4]],...story.slice(1)];
}

export class Frontier {
  news:string[]=[];
  mines:number[]=[];
  spent=new Set<number>();
  landmarks:Landmark[];
  reclaimedCount=0;
  dropAt=-10;
  deck:number[]=[];
  claimed=false;
  rerolled=false;
  bonusDraws=0;
  ammo=0;
  cores=0;
  mineDamage=0;
  moving?:Tower;
  private seed:number;
  private fallback:number[]=[];
  constructor(private r:Run,seed:number){
    this.seed=seed>>>0;
    this.landmarks=missionLandmarks(r.mission);
    this.bonusDraws=r.bonuses.extraRerolls;
    this.draw();
  }
  get plan(){return this.r.plan as FrontierPlan}
  get drafting(){return this.r.phase==='build'&&!this.claimed}
  get flying(){return this.drafting&&this.r.time-this.dropAt<1.15}
  get ready(){return this.claimed&&!this.moving&&!this.plan.editing}
  get level(){return this.r.wave+(this.r.phase==='build'?1:0)}
  get progress(){
    const r=this.r;
    if(r.phase!=='wave')return 0;
    return 1-(r.queue.length+r.enemies.filter(e=>!e.spawned).length)/r.total;
  }
  get minePads(){return this.plan.road.slice(1,-1).filter(i=>!this.mines.includes(i))}
  get ambush(){
    const line=this.r.route;
    if((this.r.number%4&&!this.r.operation?.ambush)||this.plan.road.length<4||this.r.complete)return null;
    return line.find(p=>p.dist>=line[line.length-1].dist*.43)??null;
  }
  refreshBuffs(){
    for(const t of this.r.towers){
      t.bonus=this.ammo*.2;
      t.haste=this.cores*.18;
    }
  }
  private shuffle(pool:number[]){
    for(let i=pool.length-1;i>0;i--){
      this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
      const j=Math.floor((this.seed/4294967296)*(i+1));
      [pool[i],pool[j]]=[pool[j],pool[i]];
    }
    return pool;
  }
  private pool(){
    const choices:number[]=[];
    for(let i=0;i<guns.length;i++){
      if(this.r.loadout&&!this.r.loadout.deck.includes(i))continue;
      if([...this.plan.free.keys()].some(pad=>this.plan.allows(pad,i)))choices.push(i);
    }
    if(this.minePads.length)choices.push(MINE);
    choices.push(AMMO,CORE);
    if(this.r.lives<this.r.maxLives)choices.push(REPAIR);
    return choices;
  }
  // Keep a combat option available. A redraw prioritises unseen cards
  // and retains the original trio for players who prefer their first hand.
  private draw(old:number[]=[]){
    const pool=this.shuffle(this.pool());
    const fresh=pool.filter(id=>!old.includes(id));
    const offered=[...fresh,...pool.filter(id=>old.includes(id))];
    const deck:number[]=[];
    const take=(where:(id:number)=>boolean)=>{
      const id=offered.find(id=>!deck.includes(id)&&where(id));
      if(id!==undefined)deck.push(id);
    };
    const front=(id:number)=>accepts(id,'front');
    const rear=(id:number)=>artillery.includes(id);
    if(!this.r.wave&&!old.length){
      for(const kind of this.r.loadout?.deck.slice(0,3)??[1,2,3])take(id=>id===kind);
    }else{
      const priority=this.r.lives<=12?REPAIR:this.r.wave===1?MINE:-1;
      take(id=>front(id)&&fresh.includes(id));
      take(id=>rear(id)&&fresh.includes(id));
      if(!deck.length)take(id=>id<=MINE);
      if(priority!==-1)take(id=>id===priority&&fresh.includes(id));
      if(deck.length<3)take(id=>id>=MINE&&fresh.includes(id));
    }
    while(deck.length<Math.min(3,offered.length))take(()=>true);
    return this.deck=deck;
  }
  redraw(){
    if(!this.drafting||this.flying||this.plan.editing)return false;
    const old=this.deck;
    if(this.fallback.length)this.deck=this.fallback;
    else this.draw(old);
    this.fallback=old;
    this.rerolled=!this.rerolled;
    this.r.sound('deal');
    return true;
  }
  freshReroll(){
    if(!this.drafting||this.flying||this.plan.editing||this.bonusDraws<=0)return false;
    const old=this.deck;
    this.bonusDraws--;
    this.fallback=[];
    this.rerolled=false;
    this.draw(old);
    this.r.sound('deal');
    return true;
  }
  next(){
    this.claimed=false;
    this.fallback=[];
    this.rerolled=false;
    this.bonusDraws=this.r.bonuses.extraRerolls;
    this.spent.clear();
    this.dropAt=this.r.time;
    this.plan.update();
    this.draw();
    this.r.sound('supply');
  }
  reclaimLandmarks(){
    const revealed=this.plan.revealed;
    for(const lm of this.landmarks){
      if(lm.reclaimed||!revealed.has(lm.cell))continue;
      lm.reclaimed=true;
      lm.reclaimedAt=this.r.time;
      this.reclaimedCount++;
      const pos=sites[lm.cell];
      if(lm.kind==='salvage'){
        const gain=lm.credits+this.r.bonuses.salvageBonus;
        this.r.money+=gain;
        this.r.effect(pos,'pulse','#ffd25c',.9,{size:135});
        this.r.effect(pos,'text','#ffe278',1.65,{text:'SALVAGE +'+gain});
        this.r.sound('build');
      }else if(lm.kind==='wreck'){
        const gain=lm.credits+this.r.bonuses.salvageBonus;
        this.r.money+=gain;
        this.r.charge=[0,0];
        this.r.effect(pos,'pulse','#5cf2ff',.95,{size:140});
        this.r.effect(pos,'text','#8ef7ff',1.75,{text:'WRECK +'+gain+' · POWERS READY'});
        this.r.sound('power');
      }else if(lm.kind==='fissure'){
        this.r.effect(pos,'rune','#ff5e18',1.05,{size:145});
        this.r.effect(pos,'text','#ff9946',1.65,{text:'MAGMA FISSURE ACTIVE'});
        this.r.sound('boom');
      }
    }
  }
  tickLandmarks(dt:number){
    const r=this.r;
    for(const lm of this.landmarks){
      if(!lm.reclaimed||lm.kind!=='fissure')continue;
      const at=sites[lm.cell];
      for(const e of [...r.enemies]){
        if(e.hp<=0||e.kind===3||e.kind===8)continue;
        if(distance(e,at)<=152){
          e.burn=Math.max(e.burn,.7);
          e.burnDps=Math.max(e.burnDps,22);
          r.hit(e,18*dt,undefined,false,true);
        }
      }
    }
  }
  canPlace(id:number,pad:number){
    if(this.r.phase!=='build'||this.plan.editing||this.flying)return false;
    if(this.moving){
      if(this.moving.kind!==id||!this.plan.allows(pad,id))return false;
      const others=this.r.towers.filter(t=>t!==this.moving);
      return supported(this.r.mission,this.plan.road,[...others,{kind:id,pad}]);
    }
    if(!this.drafting||!this.deck.includes(id))return false;
    if(id===MINE)return this.minePads.includes(pad);
    return id<MINE&&this.plan.allows(pad,id);
  }
  choose(id:number,pad=-1){
    if(!this.drafting||this.flying||this.plan.editing||!this.deck.includes(id))return false;
    if(id<MINE)return this.r.build(pad,id);
    if(id===MINE){
      if(!this.canPlace(id,pad))return false;
      this.mines.push(pad);
      this.r.effect(sites[pad],'pulse','#ffb424',.5,{size:93});
    }else if(id===AMMO)this.ammo++;
    else if(id===CORE)this.cores++;
    else if(id===REPAIR){
      this.r.lives=Math.min(this.r.maxLives,this.r.lives+6);
      this.r.charge=[0,0];
    }else return false;
    this.claimed=true;
    this.refreshBuffs();
    this.r.refreshSynergies();
    this.r.sound('build');
    return true;
  }
  relocate(t:Tower){
    if(!this.ready||this.r.phase!=='build'||!this.r.towers.includes(t))return false;
    this.moving=t;
    if(![...this.plan.free.keys()].some(i=>this.canPlace(t.kind,i))){
      this.moving=undefined;
      return false;
    }
    return true;
  }
  move(pad:number){
    const t=this.moving;
    if(!t||!this.canPlace(t.kind,pad))return false;
    Object.assign(t,sites[pad],{pad});
    this.moving=undefined;
    this.plan.update();
    this.r.refreshSynergies();
    this.r.effect(t,'pulse',guns[t.kind].color,.4,{size:96});
    this.r.sound('build');
    return true;
  }
  checkMines(){
    const r=this.r;
    const blastDmg=Math.round(480*r.bonuses.blastMult);
    for(const pad of this.mines){
      if(this.spent.has(pad))continue;
      const at=sites[pad];
      const near=(e:typeof r.enemies[number],d:number)=>e.hp>0&&e.kind!==3&&Math.hypot(e.x-at.x,e.y-at.y)<d;
      if(!r.enemies.some(e=>near(e,57)))continue;
      this.spent.add(pad);
      r.effect(at,'mine','#ff922f',.85);
      r.scars.push({x:at.x,y:at.y,kind:'crater',left:9,duration:9,radius:78,seed:++r.id});
      r.sound('boom');r.shake=9;
      for(const e of [...r.enemies]){
        if(!near(e,MINE_RADIUS))continue;
        const hp=e.hp;
        r.hit(e,blastDmg);
        this.mineDamage+=hp-e.hp;
      }
    }
  }
  get upcoming(){
    return this.r.groups.map(([type,count])=>count+' × '+foes[type].name).join('  ·  ');
  }
}

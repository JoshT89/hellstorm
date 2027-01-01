import {foes,guns,isAir,isBoss,type Group} from './data';
import type {FrontierPlan} from './frontier-plan';
import {missionLandmarks,purgeLandmarks,type Landmark} from './frontier-landmarks';
import {distance,type Run,type Tower} from './sim';
import {radius,minimum} from './planning';
import {accepts,artillery,supported} from './supply';
import {encounter} from './expedition';

// Drop IDs only live within a run. Persistent decks contain gun indices only.
export const MINE=guns.length, SNARE=MINE+1, SAW=MINE+2, CHRONO=MINE+3, PYRE=MINE+4, AMMO=MINE+5, CORE=MINE+6, REPAIR=MINE+7;
export const isTrap=(id:number)=>id>=MINE&&id<AMMO;
export const dropSprite=(id:number)=>
  id===SNARE?4:id===SAW?5:id===CHRONO?6:id===PYRE?7:id===MINE?0:id-AMMO+1;
export const MINE_RADIUS=174;
export const trapRadius=(id:number)=>
  id===SNARE?165:id===SAW?102:id===CHRONO?155:id===PYRE?135:MINE_RADIUS;
export type DropCategory='weapons'|'engineering'|'technology';
export const category=(id:number):DropCategory=>id<MINE?'weapons':isTrap(id)?'engineering':'technology';
export const tech=[
  {name:'Spike mine',tag:'Road trap',color:'#ff9d38',desc:'Blasts ground targets for 480 damage. Rearms every wave.'},
  {name:'Sky Snare',tag:'Air trap',color:'#46eaff',desc:'A flying demon triggers a 4s electric net. Slows flyers and deals 85 damage per second. Rearms each wave.'},
  {name:'Hell Saw',tag:'Ground trap',color:'#ff4635',desc:'Shreds ground troops for 125 damage per second for 3s. Ignores armour. Rearms each wave.'},
  {name:'Chrono Well',tag:'Stasis trap',color:'#48f2d8',desc:'Creates a 4.5s time-dilation dome slowing ALL ground, air & Wraiths by 65%, applying +30% brittle vulnerability and 35 DPS. Rearms each wave.'},
  {name:'Solar Pyre',tag:'Holy trap',color:'#ffe266',desc:'Erupts in a 3.5s purifying fire pillar dealing 105 DPS to ground & air, corroding armour and blocking Blood Priest heals. Rearms each wave.'},
  {name:'Sabot rounds',tag:'All weapons',color:'#ff7251',desc:'Add 20% damage. After two stacks each adds 5%.'},
  {name:'Flux core',tag:'All weapons',color:'#54edff',desc:'Add 18% fire rate. After two stacks each adds 5%.'},
  {name:'Repair kit',tag:'Bunker',color:'#9fff82',desc:'Restore 6 bunker health and recharge both powers.'}
];
export const reward=(id:number)=>id<MINE?guns[id]:tech[id-MINE];
export const descriptions=[
  'Rapid fire cuts through runners. Weak against armour.',
  'Slows packs by 48% for two seconds. Hellfire hits chilled targets 25% harder.',
  'Ground targets only. +25% damage to chilled demons outside the red ring.',
  'Lightning jumps between four enemies and ignores armour.',
  'Sprays fire in a cone. Burns targets for two seconds.',
  'Pierces armour from long range. Aim at the strongest demon.',
  'Corrodes armour. Affected targets take 35% more damage.',
  'A sustained beam triples its damage in two seconds.',
  'Launches missiles at up to four different targets at once.',
  'Pulses push ground troops back into your firing line.',
  'Slices nearby enemies. Double damage below 30% health.',
  'Twin beams focus on a lone enemy. +35% against bosses.',
  'Double damage to flocks. Fires single rounds when the sky is clear.',
  'Ground-only scattergun. +60% damage within 175 units.',
  'Calls a blazing sun-pillar from orbit. Burns packs and hits burning foes 40% harder.',
  'Ignores armour, inflicts heavy bleed and yanks ground demons backward along the lane.',
  'Lobs molten lava creating persistent burning magma pools across the road.',
  'Ricochets across 4 enemies. +50% shatter damage against chilled or brittle foes.',
  'Pulses all nearby demons and boosts adjacent turrets by +25% rate & +15% damage.',
  'Launches twin hunter drones across wide range. +35% damage to flyers and runners.'
];

export const boostPercent=(stacks:number,base:number)=>Math.min(2,stacks)*base+Math.max(0,stacks-2)*5;
export function cardInsight(r:Run,id:number):string{
  const f=r.frontier!;
  const p=f.plan;
  const sites=p.grid.sites;
  if(id===AMMO)return 'Stacks to +'+boostPercent(f.ammo+1,20)+'% all turret damage';
  if(id===CORE)return 'Stacks to +'+boostPercent(f.cores+1,18)+'% all fire rate';
  if(id===REPAIR)return 'Heals to '+Math.min(r.maxLives,r.lives+6)+'/'+r.maxLives+' · Ready powers';
  if(id===SNARE)return 'Air only · '+r.groups.filter(g=>isAir(g[0])).reduce((n,g)=>n+g[1],0)+' flyers incoming';
  if(id===SAW)return 'Place on a bend near Frostbite for longer contact';
  if(id===CHRONO)return 'Slows all ground, air & Wraiths + brittle (+30% dmg)';
  if(id===PYRE)return 'Burns ground & air · Shreds armour & stops healing';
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
  const hasArmour=r.groups.some(([k])=>foes[k].armour>0||isBoss(k));
  if(id===18)return 'Buffs adjacent towers (+25% rate / +15% dmg)';
  if(id===19)return 'Hunts flyers & runners · Covers '+bestCov+' tiles';
  if((id===3||id===5||id===6||id===7||id===15)&&hasArmour)return 'Counters armoured demons · Hits '+bestCov+' tiles';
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
  goal='';
  contract?:Landmark;
  contractWon=false;
  get onMission(){return this.contract&&!this.contractWon&&this.r.number<=6&&!this.r.complete?this.contract:undefined}
  risk=false;
  private readonly encounterSeed:number;
  mines:number[]=[];
  traps=new Map<number,number>();
  activeTraps=new Map<number,number>();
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
    this.encounterSeed=seed;
    this.seed=seed>>>0;
    this.landmarks=r.purge?purgeLandmarks(r.mission):missionLandmarks(r.mission);
    if(!r.operation&&!r.purge)this.contract=this.landmarks[(seed>>>0)%this.landmarks.length];
    this.bonusDraws=r.bonuses.extraRerolls;
    this.draw();
  }
  get plan(){return this.r.plan as FrontierPlan}
  get variant(){return encounter(this.encounterSeed,this.r.number)}
  get bounty():Group{
    const n=Math.floor(this.r.number/3);
    const packs:Group[]=[[1,6+n,.29],[2,2+n,.6],[7,3+n,.44]];
    return packs[this.variant];
  }
  get elite(){return this.r.number>=3&&(this.r.number%2===1||this.r.loadout?.tour)}
  get required(){
    if(this.r.operation||this.r.purge)return 4;
    return Math.min(12,4+2*Math.floor((this.r.number-1)/2));
  }
  get pressure(){return Math.min(4,Math.max(0,this.required-this.plan.road.length))}
  get canSurvey(){
    return this.drafting&&!this.flying&&this.r.wave>0&&!this.r.operation?.cap&&this.plan.bonusTiles<6&&this.plan.surveySpace;
  }
  survey(){
    if(!this.canSurvey)return false;
    this.claimed=true;
    this.plan.bonusTiles+=2;
    if(!this.plan.edit()){this.plan.bonusTiles-=2;this.claimed=false;return false}
    this.plan.previewPiece(0);
    this.r.money+=65;
    this.r.sound('build');
    return true;
  }
  get drafting(){return this.r.phase==='build'&&!this.claimed}
  get flying(){return this.drafting&&this.r.time-this.dropAt<1.15}
  skipFlight(){if(this.flying)this.dropAt=this.r.time-2}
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
      t.bonus=boostPercent(this.ammo,20)/100;
      t.haste=boostPercent(this.cores,18)/100;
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
      if(!this.r.purge&&this.r.loadout&&!this.r.loadout.deck.includes(i))continue;
      if([...this.plan.free.keys()].some(pad=>this.plan.allows(pad,i)))choices.push(i);
    }
    if(this.minePads.length){
      choices.push(MINE,SAW,CHRONO,PYRE);
      if(this.r.groups.some(([kind])=>isAir(kind)))choices.push(SNARE);
    }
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
      const opening=this.r.purge?[14,17,18]:this.r.loadout?.deck.slice(0,3)??[1,2,3];
      for(const kind of opening)take(id=>id===kind);
    }else{
      const priority=pool.includes(SNARE)?SNARE:this.r.lives<=12?REPAIR:
        this.r.wave===1?(this.r.operation?.gun===13?SAW:MINE):this.r.wave===2?SAW:-1;
      take(id=>front(id)&&fresh.includes(id));
      take(id=>rear(id)&&fresh.includes(id));
      if(!deck.length)take(id=>id<AMMO);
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
    this.risk=false;
    this.claimed=false;
    this.fallback=[];
    this.rerolled=false;
    this.bonusDraws=this.r.bonuses.extraRerolls;
    this.spent.clear();
    this.activeTraps.clear();
    this.dropAt=this.r.time;
    this.plan.update();
    this.draw();
    this.r.sound('supply');
  }
  reclaimLandmarks(){
    const sites=this.plan.grid.sites;
    const revealed=this.plan.revealed;
    for(const lm of this.landmarks){
      if(lm.reclaimed||!revealed.has(lm.cell))continue;
      if(this.onMission===lm){
        this.contractWon=true;
        this.r.effect({...sites[lm.cell],y:sites[lm.cell].y-54},'text','#9bfafb',1.9,{text:'SIGNAL +30 INTEL'});
      }
      lm.reclaimed=true;
      lm.reclaimedAt=this.r.time;
      this.reclaimedCount++;
      const pos=sites[lm.cell];
      if(lm.kind==='conduit'){
        const gain=lm.credits+this.r.bonuses.salvageBonus;
        this.r.money+=gain;
        this.plan.bonusTiles+=2;
        this.r.effect(pos,'pulse','#ffe86e',1,{size:150});
        this.r.effect(pos,'text','#fff08c',1.75,{text:'CONDUIT +2 TILES · +'+gain});
        this.r.sound('pyre');
      }else if(lm.kind==='salvage'){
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
    const r=this.r,sites=this.plan.grid.sites;
    for(const lm of this.landmarks){
      if(!lm.reclaimed||lm.kind!=='fissure')continue;
      const at=sites[lm.cell];
      for(const e of [...r.enemies]){
        if(e.hp<=0||isAir(e.kind)||e.kind===8||e.kind===14)continue;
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
      return supported(this.r.mission,this.plan.road,[...others,{kind:id,pad}],this.plan.grid,this.plan.map.blocked);
    }
    if(!this.drafting||!this.deck.includes(id))return false;
    if(isTrap(id))return this.minePads.includes(pad);
    return id<MINE&&this.plan.allows(pad,id);
  }
  choose(id:number,pad=-1){
    if(!this.drafting||this.flying||this.plan.editing||!this.deck.includes(id))return false;
    const sites=this.plan.grid.sites;
    if(id<MINE)return this.r.build(pad,id);
    if(isTrap(id)){
      if(!this.canPlace(id,pad))return false;
      this.mines.push(pad);
      this.traps.set(pad,id);
      this.r.effect(sites[pad],'pulse',reward(id).color,.5,{size:93});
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
    Object.assign(t,this.plan.grid.sites[pad],{pad});
    this.moving=undefined;
    this.plan.update();
    this.r.refreshSynergies();
    this.r.effect(t,'pulse',guns[t.kind].color,.4,{size:96});
    this.r.sound('build');
    return true;
  }
  inActivePyre(pos:{x:number;y:number}){
    const sites=this.plan.grid.sites;
    for(const pad of this.activeTraps.keys()){
      if(this.traps.get(pad)===PYRE&&distance(pos,sites[pad])<=trapRadius(PYRE))return true;
    }
    return false;
  }
  checkMines(dt:number){
    const r=this.r,sites=this.plan.grid.sites;
    const blastDmg=Math.round(480*r.bonuses.blastMult);
    for(const pad of this.mines){
      const trap=this.traps.get(pad)??MINE;
      if(trap===CHRONO||trap===PYRE){
        const isChrono=trap===CHRONO,at=sites[pad];
        if(!this.spent.has(pad)&&r.enemies.some(e=>e.hp>0&&distance(e,at)<(isChrono?85:80))){
          this.spent.add(pad);
          this.activeTraps.set(pad,isChrono?4.5:3.5);
          r.effect(at,'pulse',reward(trap).color,.55,{size:trapRadius(trap)});
          r.sound(isChrono?'chrono':'pyre');
        }
        const left=this.activeTraps.get(pad);
        if(!left)continue;
        for(const e of [...r.enemies]){
          if(e.hp<=0||distance(e,at)>trapRadius(trap))continue;
          const hp=e.hp;
          if(isChrono){
            e.slow=Math.max(e.slow,.85);
            e.brittle=Math.max(e.brittle??0,1.5);
            e.stasis=Math.max(e.stasis??0,.4);
            r.hit(e,35*Math.min(dt,left),undefined,false,true);
          }else{
            e.acid=Math.max(e.acid,3);
            e.burn=Math.max(e.burn,2.5);
            e.burnDps=Math.max(e.burnDps,50);
            if(e.kind===6)e.pulse=0;
            r.hit(e,105*Math.min(dt,left),undefined,false,true);
          }
          this.mineDamage+=hp-e.hp;
        }
        if(left<=dt)this.activeTraps.delete(pad);
        else this.activeTraps.set(pad,left-dt);
        continue;
      }
      if(trap!==MINE){
        const air=trap===SNARE,at=sites[pad];
        const valid=(e:typeof r.enemies[number])=>e.hp>0&&isAir(e.kind)===air;
        if(!this.spent.has(pad)&&r.enemies.some(e=>valid(e)&&distance(e,at)<(air?95:65))){
          this.spent.add(pad);
          this.activeTraps.set(pad,air?4:3);
          r.effect(at,'pulse',reward(trap).color,.4,{size:trapRadius(trap)});
          r.sound(air?'snare':'saw');
        }
        const left=this.activeTraps.get(pad);
        if(!left)continue;
        for(const e of [...r.enemies]){
          if(!valid(e)||distance(e,at)>trapRadius(trap))continue;
          if(air)e.slow=Math.max(e.slow,.6);
          const hp=e.hp;
          r.hit(e,(air?85:125)*Math.min(dt,left),undefined,false,true);
          this.mineDamage+=hp-e.hp;
        }
        if(left<=dt)this.activeTraps.delete(pad);
        else this.activeTraps.set(pad,left-dt);
        continue;
      }
      if(this.spent.has(pad))continue;
      const at=sites[pad];
      const near=(e:typeof r.enemies[number],d:number)=>e.hp>0&&!isAir(e.kind)&&Math.hypot(e.x-at.x,e.y-at.y)<d;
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

import {drawResidue,drawShot,duration,launch,track,type Shot} from './attacks';
import {audio} from './audio';
import {foes,isAir,isBoss,W,H} from './data';
import {Gore} from './gore';
import {arc,clamp,ease,TAU,type Brush} from './ink';
import {ScorchLayer} from './scorch';
import type {CombatListener,Run,Tower,Unit} from './sim';
import {flight} from './travel';
import type {Pose} from './turrets';

type Impact={unit:Unit;at:number;weapon:number;dir:number;power:number;bounty:number;lethal:boolean;damage:number};
type Callout={x:number;y:number;text:string;color:string;stroke:string;at:number;dur:number;scale:number};
type Shockwave={x:number;y:number;r:number;color:string;at:number;dur:number};
const pan=(x:number)=>clamp((x-W*.5)/(W*.62),-1,1);

// One stage per battlefield. Travelling shots can finish even when their
// victim has already left the simulation or the player sells a tower.
export class Stage implements CombatListener {
  private shots:Shot[]=[];
  private hits:Impact[]=[];
  private remains=new Gore();
  private scorch=new ScorchLayer();
  private stampedShots=new WeakSet<Shot>();
  private seenEffects=new Set<number>();
  private callouts:Callout[]=[];
  private shockwaves:Shockwave[]=[];
  private lastWave=0;
  private seed=0;
  private prevClock=0;
  private lastReact=new WeakMap<Unit,number>();
  private dead=new WeakSet<Unit>();
  private inFlight=new WeakMap<Unit,number>();
  poses=new WeakMap<Tower,Pose>();
  speed=1;
  audible=true;
  showcase=false;
  impactFlash=0;

  stampBlast(x:number,y:number,radius:number,seed:number){
    this.scorch.stamp(x,y,'blast',radius,seed);
    this.shockwaves.push({x,y,r:radius*1.85,color:'#ff9b38',at:this.prevClock,dur:.52});
    this.impactFlash=Math.max(this.impactFlash,.72);
  }

  private pushCallout(x:number,y:number,text:string,color:string,stroke:string,at:number,dur:number,scale=1){
    if(this.callouts.length>=8)this.callouts.shift();
    this.callouts.push({x:clamp(x,76,W-76),y:clamp(y,72,H-54),text,color,stroke,at,dur,scale});
  }

  private stampShot(s:Shot){
    if(this.stampedShots.has(s))return;
    this.stampedShots.add(s);
    const k=s.k;
    for(const [i,p] of s.paths.entries()){
      const x=p.end.x,y=p.floor,sd=s.seed+i*37;
      if(k===2)this.scorch.stamp(x,y,'blast',88,sd);
      else if(k===8)this.scorch.stamp(x,y,'blast',44,sd);
      else if(k===1)this.scorch.stamp(x,y,'frost',64,sd);
      else if(k===6)this.scorch.stamp(x,y,'acid',68,sd);
      else if(k===4)this.scorch.stamp(x,y,'slag',34,sd);
      else if(k===7)this.scorch.stamp(x,y,'slag',26,sd);
      else if(k===3||k===9||k===11||k===17||k===19)this.scorch.stamp(x,y,'plasma',k===9?74:38,sd);
      else if(k===13)this.scorch.stamp(x,y,'buckshot',52,sd);
      else if(k===14)this.scorch.stamp(x,y,'blast',64,sd);
      else if(k===16)this.scorch.stamp(x,y,'slag',78,sd);
    }
  }

  volley(t:Tower,targets:Unit[],range:number,at:number){
    const shot=launch(t,targets,range,at,++this.seed);
    this.poses.set(t,shot.pose);
    this.shots.push(shot);
    if(this.audible)audio.weapon(t.kind,pan(t.x),t.level,this.speed,pan(targets[0].x));
  }

  creature(e:Unit,action:"spawn"|"skill"){
    if(this.audible)audio.demon(e.kind,action,pan(e.x));
  }

  react(e:Unit,text:string,color:string,stroke:string,at:number){
    if(this.showcase)return;
    const last=this.lastReact.get(e)??-10;
    if(at-last<.9)return;
    this.lastReact.set(e,at);
    this.pushCallout(e.x,e.y-foes[e.kind].size*.78,text,color,stroke,at,.86,1.06);
  }

  wound(e:Unit,source:Tower|undefined,power:number,bounty:number,at:number,burn:boolean){
    const weapon=source?.kind??(burn?4:-1);
    const dir=source?Math.atan2(e.y-source.y,e.x-source.x):-Math.PI/2;
    const damage=power*e.max;
    this.inFlight.set(e,(this.inFlight.get(e)??0)+damage);
    this.hits.push({unit:e,at:at+(source?flight[weapon]:0),weapon,dir,power,bounty,lethal:e.hp<=0,damage});
  }

  update(r:Run,gore:boolean){
    const clock=r.time;
    const prev=this.prevClock;
    const dt=Math.max(0,clock-prev);
    this.prevClock=clock;
    this.impactFlash=Math.max(0,this.impactFlash-dt*2.8);
    if(r.wave!==this.lastWave){
      if(r.wave>1&&this.lastWave>0)this.scorch.weather();
      this.lastWave=r.wave;
    }
    if(!gore)this.remains.clear();
    // Stamp persistent blast decals for newly spawned orbital strikes and mines.
    for(const fx of r.effects){
      if((fx.type==='strike'||fx.type==='mine')&&!this.seenEffects.has(fx.seed)){
        this.seenEffects.add(fx.seed);
        this.stampBlast(fx.x,fx.y,fx.type==='strike'?124:86,fx.seed);
      }
    }
    if(this.seenEffects.size>240)this.seenEffects.clear();
    // Keep doomed demons striding naturally along the lane while lethal
    // projectiles (Barrage missiles, Hellfire shells, etc.) are still in flight!
    if(clock>prev){
      const moved=new Set<Unit>();
      const endDist=r.route.length?r.route[r.route.length-1].dist:0;
      const limit=Math.max(0,endDist-14);
      for(const hit of this.hits){
        if(!hit.lethal)continue;
        const e=hit.unit;
        if(e.hp>0||this.dead.has(e)||moved.has(e))continue;
        const step=Math.max(0,Math.min(clock,hit.at)-prev);
        if(step<=0)continue;
        moved.add(e);
        e.age+=step;
        if(this.showcase){
          e.dist+=step*(e.slow>0?24:68);
          e.x+=step*(e.slow>0?4:15);
          continue;
        }
        const k=e.kind;
        let spd=foes[k].speed;
        if(k===9&&e.age%5>3.8)spd*=2.35;
        if(this.visible(e).hp<e.max*.5)spd*=k===7?2:k===16?1.55:k===11?1.48:k===18&&e.molted?1.35:1;
        const slowMult=(e.stagger??0)>0?.15:(e.stasis??0)>0?.35:e.slow>0?(isBoss(k)?.78:.52):1;
        e.dist=Math.min(limit,e.dist+spd*step*slowMult);
        r.position(e);
      }
    }
    for(let i=this.shots.length-1;i>=0;i--){
      const s=this.shots[i];
      if(clock-s.at>=duration[s.k])this.shots.splice(i,1);
      else {
        if(!s.landed){
          track(s,clock);
          if(s.landed){
            if(s.k===2||s.k===8||s.k===9||s.k===13)
              r.shake=Math.max(r.shake,s.k===2?7:4);
            this.stampShot(s);
          }
        }else if(clock-s.at<.03){
          this.stampShot(s);
        }
      }
    }
    for(let i=this.hits.length-1;i>=0;i--){
      const hit=this.hits[i];
      if(clock<hit.at)continue;
      this.hits.splice(i,1);
      const {unit:e,dir,power,weapon,lethal,bounty}=hit;
      const pending=(this.inFlight.get(e)??0)-hit.damage;
      if(pending>.0001)this.inFlight.set(e,pending);
      else this.inFlight.delete(e);
      if(this.dead.has(e))continue;
      if(!lethal){
        e.flash=.098;
        if(gore)this.remains.hit(e.x,e.y,e.kind,weapon,dir,power,clock);
        if(power>=.48&&!this.showcase){
          const label=weapon===5?'PIERCE!':weapon===13?'CRUSH!':Math.round(hit.damage)+'!';
          this.pushCallout(e.x,e.y-foes[e.kind].size*.62,label,weapon===5?'#9ef8ff':'#ffd868','#1a090d',clock,.72,1.02);
        }
        continue;
      }
      this.dead.add(e);
      if(gore)this.remains.kill(e.x,e.y,e.kind,weapon,dir,clock);
      if(this.audible)audio.demon(e.kind,'death',pan(e.x));
      if(isBoss(e.kind)){
        r.shake=Math.max(r.shake,12);
        this.impactFlash=Math.max(this.impactFlash,.85);
        this.shockwaves.push({x:e.x,y:e.y,r:290,color:'#ff5b24',at:clock,dur:.72});
        this.pushCallout(e.x,e.y-foes[e.kind].size*.78,'BOSS SLAIN!','#ffe36b','#3c0710',clock,1.45,1.45);
      }else if(!this.showcase){
        if(weapon===12&&isAir(e.kind)){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.72,'FLAK!','#9ef8ff','#0c1e34',clock,.68,.98);
        }else if(weapon===10&&power>=.24){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.62,'EXEC!','#ffdf5c','#2c1008',clock,.64,.96);
        }else if(weapon===5){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.66,'PIERCE!','#8ef4ff','#0c1c2e',clock,.64,.96);
        }else if(weapon===13){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.62,'CRUSH!','#ffc654','#2b0e08',clock,.64,.96);
        }else if(weapon===14){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.66,'SOLAR!','#fff07a','#4a2404',clock,.72,1.02);
        }else if(weapon===15){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.64,'YANK!','#ffd088','#2e1406',clock,.66,.98);
        }else if(weapon===17){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.66,'SHATTER!','#9ef6ff','#0b243c',clock,.68,1.0);
        }else if(weapon===19){
          this.pushCallout(e.x,e.y-foes[e.kind].size*.66,'SWARM!','#ff8ab2','#300a1b',clock,.64,.96);
        }
      }
      if(bounty)r.effect({x:clamp(e.x,47,W-47),y:clamp(e.y-foes[e.kind].size*.23,132,H)},'text','#ffdb54',.96,{text:'+'+bounty});
      if(!gore)r.effect(e,'spawn','#ffcc71',.32,{size:foes[e.kind].size});
    }
    this.callouts=this.callouts.filter(c=>clock-c.at<c.dur);
    this.shockwaves=this.shockwaves.filter(s=>clock-s.at<s.dur);
  }

  ground(c:Brush,clock:number,gore:boolean){
    this.scorch.draw(c);
    for(const s of this.shots)drawResidue(c,s,clock);
    if(gore)this.remains.drawGround(c,clock);
  }

  // Damage is resolved on the firing tick for target choice. Show that change
  // in the health meter only when the corresponding projectile actually lands.
  visible(e:Unit):Unit{
    const pending=this.inFlight.get(e);
    return pending?{...e,hp:clamp(e.hp+pending,1,e.max)}:e;
  }

  dying(draw:(e:Unit)=>void){
    for(const hit of this.hits)if(hit.lethal)draw(this.visible(hit.unit));
  }

  air(c:Brush,clock:number,gore:boolean){
    for(const s of this.shots)drawShot(c,s,clock);
    if(gore)this.remains.drawAir(c,clock);
  }

  // Drawn after air/atmosphere and outside Stage.air so gore-diff tests stay isolated.
  overlay(c:Brush,clock:number){
    for(const s of this.shockwaves){
      const u=clamp((clock-s.at)/s.dur);
      const rad=s.r*ease(u);
      c.save();
      c.globalAlpha=1-u;
      arc(c,s.x,s.y,rad,s.color,9*(1-u),0,TAU,.62);
      arc(c,s.x,s.y,rad*.86,'#fff5c8',3*(1-u),0,TAU,.62);
      c.restore();
    }
    for(const call of this.callouts){
      const u=clamp((clock-call.at)/call.dur);
      // Elastic overshoot pop-in for crisp comic-book punch.
      const pop=u<.16?1+Math.sin(u/.16*Math.PI)*.32:1-.08*u;
      const alpha=u>.62?clamp((1-u)/.38):1;
      const y=call.y-26-u*44;
      c.save();
      c.globalAlpha=alpha;
      c.translate(call.x,y);
      c.scale(call.scale*pop,call.scale*pop);
      c.rotate(call.text.startsWith('BOSS')?-.03:.04);
      c.font="900 28px 'Barlow Condensed',sans-serif";
      c.textAlign='center';
      c.textBaseline='middle';
      c.lineJoin='round';
      c.lineWidth=7;
      c.strokeStyle=call.stroke;
      c.strokeText(call.text,0,0);
      c.fillStyle=call.color;
      c.fillText(call.text,0,0);
      c.restore();
    }
  }
}

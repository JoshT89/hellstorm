import {drawResidue,drawShot,duration,launch,track,type Shot} from './attacks';
import {audio} from './audio';
import {foes,W,H} from './data';
import {Gore} from './gore';
import {clamp,type Brush} from './ink';
import type {CombatListener,Run,Tower,Unit} from './sim';
import {flight} from './travel';
import type {Pose} from './turrets';

type Impact={unit:Unit;at:number;weapon:number;dir:number;power:number;bounty:number;lethal:boolean;damage:number};
const pan=(x:number)=>clamp((x-W*.5)/(W*.62),-1,1);

// One stage per battlefield. Travelling shots can finish even when their
// victim has already left the simulation or the player sells a tower.
export class Stage implements CombatListener {
  private shots:Shot[]=[];
  private hits:Impact[]=[];
  private remains=new Gore();
  private seed=0;
  private prevClock=0;
  private dead=new WeakSet<Unit>();
  private inFlight=new WeakMap<Unit,number>();
  poses=new WeakMap<Tower,Pose>();
  speed=1;
  audible=true;
  showcase=false;

  volley(t:Tower,targets:Unit[],range:number,at:number){
    const shot=launch(t,targets,range,at,++this.seed);
    this.poses.set(t,shot.pose);
    this.shots.push(shot);
    if(this.audible)audio.weapon(t.kind,pan(t.x),t.level,this.speed,pan(targets[0].x));
  }

  creature(e:Unit,action:"spawn"|"skill"){
    if(this.audible)audio.demon(e.kind,action,pan(e.x));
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
    this.prevClock=clock;
    if(!gore)this.remains.clear();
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
        if(this.visible(e).hp<e.max*.5)spd*=k===7?2:k===11?1.48:1;
        const slowMult=e.slow>0?(k>=9?.78:.52):1;
        e.dist=Math.min(limit,e.dist+spd*step*slowMult);
        r.position(e);
      }
    }
    for(let i=this.shots.length-1;i>=0;i--){
      const s=this.shots[i];
      if(clock-s.at>=duration[s.k])this.shots.splice(i,1);
      else if(!s.landed){
        track(s,clock);
        if(s.landed&&(s.k===2||s.k===8||s.k===9||s.k===13))
          r.shake=Math.max(r.shake,s.k===2?7:4);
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
        continue;
      }
      this.dead.add(e);
      if(gore)this.remains.kill(e.x,e.y,e.kind,weapon,dir,clock);
      if(this.audible)audio.demon(e.kind,'death',pan(e.x));
      if(e.kind>=9)r.shake=Math.max(r.shake,12);
      if(bounty)r.effect({x:clamp(e.x,47,W-47),y:clamp(e.y-foes[e.kind].size*.23,132,H)},'text','#ffdb54',.96,{text:'+'+bounty});
      if(!gore)r.effect(e,'spawn','#ffcc71',.32,{size:foes[e.kind].size});
    }
  }

  ground(c:Brush,clock:number,gore:boolean){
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
}

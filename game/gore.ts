import { foes, isAir, isBoss, W } from "./data";
import { blit, fluidColors, mist, tile, type Fluid, type Mark, type Part } from "./gore-art";
import { clamp, ease, noise, streak, TAU, type Brush as C } from "./ink";

type Decal = {
  mark:Mark; fluid:Fluid; x:number; y:number; w:number; h:number; angle:number;
  start:number; life:number;
};
type Fragment = {
  mark:Part | "drop" | "splash"; fluid:Fluid; w:number;
  x:number; y:number; z:number; vx:number; vy:number; vz:number;
  start:number; angle:number; spin:number; landing:number; bounce:number;
  // Position after projection. The shadow and the flying sprite share it.
  px:number; py:number; altitude:number;
};
type DeathBurst = {
  x:number; y:number; r:number; fluid:Fluid; start:number; dur:number; seed:number;
};

const drops = ["pool0","pool1","pool2"] as const;
// Each demon has a signature fragment at the start, then its other body parts.
const remains:readonly Part[][] = [
  ["horn","guts","forearm","ribcage","spine","eye","jaw","heart","flesh","femur","leg"],
  ["fangs","guts","jaw","leg","spine","ribcage","femur","liver","heart","flesh","horn"],
  ["plate","guts","forearm","ribcage","spine","plate","femur","brain","fangs","heart","horn"],
  ["wing","guts","claw","wing","ribcage","spine","femur","eye","heart","flesh"],
  ["sac","guts","liver","eye","heart","flesh","sac","ribcage","brain","forearm"],
  ["skull","spine","ribcage","femur","bone","ice","bone"],
  ["skull","brain","guts","ribcage","spine","jaw","heart","femur","bone","eye"],
  ["fangs","eye","guts","claw","heart","brain","jaw","ribcage","liver","flesh"],
  ["rock","rock","heart","guts","spine","flesh","fangs","rock"],
  ["piston","guts","plate","spine","ribcage","piston","brain","heart","horn","forearm","femur","fangs","plate","leg","liver","flesh"],
  ["crown","skull","spine","guts","ribcage","femur","jaw","horn","bone","brain","bone","plate","bone"],
  ["horn","guts","brain","spine","heart","ribcage","forearm","femur","fangs","liver","eye","jaw","plate","leg","claw"],
  ["sac","guts","eye","claw","ribcage","liver","sac","brain","heart","flesh","femur"],
  ["wing","skull","guts","claw","wing","spine","femur","ribcage","eye","fangs"],
  ["rock","rock","guts","heart","spine","fangs","ribcage","liver","rock","flesh"],
  ["eye","brain","guts","skull","claw","spine","bone","ribcage","fangs"],
  ["plate","guts","liver","spine","heart","ribcage","brain","forearm","fangs","sac","femur","leg"],
  ["fangs","guts","brain","spine","heart","ribcage","liver","forearm","horn","flesh","eye","claw","femur","plate","jaw","skull"],
  ["skull","guts","crown","spine","ribcage","sac","brain","bone","claw","horn","eye","plate","femur","liver","sac"],
  ["horn","crown","wing","guts","wing","skull","spine","brain","ribcage","heart","plate","claw","fangs","femur","liver","eye"],
];

const gravity=1980;
export const fluidOf=(kind:number):Fluid=>
  [3,13,15].includes(kind) ? "void" :
  [4,12,16,18].includes(kind) ? "bile" :
  kind===5 ? "soul" :
  [8,14].includes(kind) ? "magma" :
  [10,19].includes(kind) ? "gold" :
  "blood";
const elevation=(kind:number)=>isAir(kind)?28:(kind===5||kind===15)?14:0;

// The simulation clock drives everything, including the first bounce. A single
// 3x-speed frame can cross a landing cleanly without integrating extra steps.
export class Gore {
  private clock=0;
  private seed=0xbb43;
  private air:Fragment[]=[];
  private pools:Decal[]=[];
  private stains:Decal[]=[];
  private bursts:DeathBurst[]=[];

  clear(){
    this.clock=0;
    this.air.length=this.pools.length=this.stains.length=this.bursts.length=0;
  }

  private random(){
    this.seed=(Math.imul(this.seed,1664525)+1013904223)>>>0;
    return this.seed/4294967296;
  }

  private fragment(x:number, y:number, z:number, a:number, speed:number, lift:number,
                   mark:Fragment["mark"], fluid:Fluid, size:number, start:number){
    const impact=Math.sqrt(lift*lift+2*gravity*z);
    const liquid=mark==="drop"||mark==="splash";
    this.air.push({
      mark,fluid,x,y,z,px:x,py:y,altitude:z,
      vx:speed*Math.cos(a),vy:speed*Math.sin(a)*.73,vz:lift,
      angle:this.random()*TAU,spin:(this.random()-.5)*28,
      w:size,start,landing:(lift+impact)/gravity,
      bounce:liquid?0:impact*(.38+this.random()*.27)/gravity,
    });
  }

  // x/y is the ground contact point. Angle is the direction of impact in
  // canvas space. Damage fraction determines how far a nonlethal hit travels.
  hit(x:number,y:number,kind:number,weapon:number,dir:number,power:number,time=this.clock){
    const size=foes[kind].size;
    const f=fluidOf(kind);
    const force=Math.sqrt(clamp(power));
    const scatter=weapon===2||weapon===8||weapon===13||weapon===16||weapon<0;
    const heavyKinetic=weapon===5||weapon===10||weapon===13||weapon===14||weapon===15;
    const height=size*(.28+this.random()*.17)+elevation(kind);
    const angle=weapon===10 ? dir+Math.PI/2 : dir;
    const count=this.air.length>240?3:6+Math.round(6*force)+(scatter?4:0)+(heavyKinetic?3:0);
    const ox=x+((this.random()-.5)*.28+.21*Math.cos(angle))*size;
    const oy=y+Math.sin(angle)*.14*size;
    for(let i=0;i<count;i++){
      const spread=scatter?5.1:heavyKinetic?.88:2.1;
      const a=angle+(this.random()-.5)*spread;
      const speed=(145+this.random()*205)*(1+force*.92)*(heavyKinetic?1.18:1);
      const lift=45+this.random()*(150+force*190);
      this.fragment(ox,oy,height,a,speed,lift,i<=2?"splash":"drop",f,
        (8+this.random()*9+force*6.5)*(i===0?1.52:1),time);
    }
    if(weapon===1||power>.22||heavyKinetic||(foes[kind].armour&&this.random()<.36)){
      const part=weapon===1?"ice":kind===8||kind===14?"rock":foes[kind].armour?"plate":"flesh";
      this.fragment(ox,oy,height,dir,175+this.random()*120,245+this.random()*125,
        part,f,22+force*13,time);
    }
    this.trim();
  }

  kill(x:number,y:number,kind:number,weapon:number,dir:number,time=this.clock){
    const size=foes[kind].size;
    const boss=isBoss(kind), f=fluidOf(kind);
    const blast=weapon===2||weapon===8||weapon===9||weapon<0;
    const jet=weapon===5||weapon===11;
    const cut=weapon===10;
    const units=Math.sqrt(size/86);
    const height=size*.38+elevation(kind);
    const width=size*(2.6+.6*this.random());
    // Repeated kills at a choke point should refresh the stain without
    // leaving a stack of large, opaque puddles on top of one another.
    for(const p of this.pools){
      if((p.x-x)**2+(p.y-y)**2<(p.w+width)**2*.011)
        p.life=Math.min(p.life,time-p.start+5);
    }
    this.pools.push({
      mark:drops[Math.floor(this.random()*3)],fluid:f,x,y,
      w:width,h:width*(.52+.24*this.random()),angle:this.random()*1.08-.54,
      start:time,life:boss?64:32+this.random()*12,
    });
    if(boss||size>=110){
      const offA=this.random()*TAU, offD=size*.45;
      this.pools.push({
        mark:drops[Math.floor(this.random()*3)],fluid:f,
        x:x+Math.cos(offA)*offD,y:y+Math.sin(offA)*offD*.45,
        w:width*.68,h:width*.42,angle:this.random()*1.2-.6,
        start:time+.06,life:boss?58:28,
      });
    }
    // Pressurized blood/ichor explosion burst tinted to this demon's fluid palette.
    this.bursts.push({
      x,y:y-height*.85,r:size*(boss?1.75:1.18),fluid:f,
      start:time,dur:boss?.74:.48,seed:this.seed
    });
    // Violent arterial burst + flying demon guts, spines, brains, ribs, horns & skulls.
    const busy=this.air.length>280;
    const jets=boss?38:busy?12:blast?26:18;
    for(let i=0;i<jets;i++){
      let a=dir+TAU*(i+this.random())/jets;
      if(cut)a=dir+Math.PI*(i%2+.5)+(this.random()-.5)*1.4;
      else if(!blast&&i%3===0)a=dir+(this.random()-.5)*(jet?.68:1.6);
      if((x<55&&Math.cos(a)<-.45)||(x>W-55&&Math.cos(a)>.45))a=Math.PI-a;
      const speed=(195+this.random()*320)*units*(blast?1.35:1);
      const lift=(this.random()*490+85)*units;
      const thickness=(14+this.random()*12)*units;
      const wave=boss?(i>=24?.22:i>=12?.11:0):0;
      this.fragment(x,y,height,a,speed,lift,"splash",f,thickness,time+wave);
      for(let j=1;j<=(boss?4:busy?1:2);j++){
        this.fragment(x,y,height,a+this.random()*.45-.225,
          speed*(.52+this.random()*.86),lift*(.45+this.random()*.84),
          "drop",f,thickness*(.22+this.random()*.36),time+wave+.022*j);
      }
    }
    const bits=remains[kind].slice();
    const extraParts:readonly Part[]=["guts","spine","femur","liver","brain","fangs","ribcage","heart","flesh"];
    const pieces=boss?26:busy?7:kind===5?8:11+Number(blast||cut)*2;
    for(let i=0;i<pieces;i++){
      const a=dir+TAU*(i+this.random()*.72)/pieces;
      const index=i===0?0:Math.floor(this.random()*bits.length);
      const part=weapon===1&&i%4===3?"ice":bits.splice(index,1)[0]??extraParts[i%extraParts.length];
      const w=(i===0?46:24+this.random()*18)*units;
      const speed=(125+this.random()*230)*(blast?1.45:1);
      const dx=Math.cos(a)*size*.18;
      const dz=Math.sin(a)*size*.15;
      const wave=boss?(i>=17?.22:i>=9?.11:0):0;
      this.fragment(x+dx,y,height+dz,a,speed,(340+this.random()*310)*units,part,f,w,time+wave);
    }
    this.trim();
  }

  private trim(){
    // Keep chaotic slaughter vivid and soaked in multi-colored blood without unbounded memory.
    if(this.air.length>480)this.air.splice(0,this.air.length-480);
    if(this.pools.length>84)this.pools.splice(0,this.pools.length-84);
    if(this.bursts.length>28)this.bursts.splice(0,this.bursts.length-28);
  }

  private advance(p:Fragment,t:number){
    const first=Math.min(p.landing,t);
    const b=Math.max(0,Math.min(p.bounce,t-p.landing));
    // Horizontal drag, then a short skip with most momentum lost to friction.
    const travel=first*(1-.4*first) + b*.26;
    p.px=p.x+p.vx*travel;
    p.py=p.y+p.vy*travel;
    p.altitude=t<p.landing?p.z+p.vz*t-gravity*.5*t*t:gravity*.5*b*(p.bounce-b);
    if(t<p.landing+p.bounce)return true;
    const gib=p.bounce>0;
    if(gib||p.w>=16){
      const w=gib?p.w*1.22:p.w*(1+this.random()*.63);
      const start=p.start+p.landing+p.bounce;
      this.stains.push({
        mark:"splatter",fluid:p.fluid,x:p.px,y:p.py,w,h:w*.56,
        angle:Math.atan2(p.vy,p.vx),start,life:gib?13:6+this.random()*6,
      });
      if(gib){
        this.stains.push({
          mark:p.mark,fluid:p.fluid,x:p.px,y:p.py-p.w*.12,
          w:p.w,h:p.w*.87,angle:p.angle+p.spin*(p.landing+p.bounce),
          start,life:7+this.random()*4.5,
        });
      }
    }
    return false;
  }

  private drawDecals(c:C,list:Decal[],time:number,pool:boolean){
    let live=0;
    for(const d of list){
      const t=time-d.start;
      if(t>=d.life)continue;
      list[live++]=d;
      if(t<0)continue;
      const growth=pool?1-.65*(1-clamp(t/.32))**3:
        d.mark==="splatter"?.46+.54*clamp(t/.095):1;
      const fade=pool?.97-.55*clamp((t-1.25)/7):.95;
      c.globalAlpha=fade*clamp((d.life-t)/(pool?5:1.25));
      blit(c,tile(d.mark,d.fluid),d.x,d.y,d.w*growth,d.h*growth,d.angle);
    }
    list.length=live;
  }

  drawGround(c:C,time:number){
    this.clock=time;
    let live=0;
    for(const p of this.air) {
      if(time<p.start || this.advance(p,time-p.start))this.air[live++]=p;
    }
    this.air.length=live;
    if(!live&&!this.stains.length&&!this.pools.length)return;
    if(this.stains.length>260)this.stains.splice(0,this.stains.length-260);
    c.save();
    this.drawDecals(c,this.pools,time,true);
    this.drawDecals(c,this.stains,time,false);
    for(const p of this.air){
      if(!p.bounce||time<p.start)continue;
      c.globalAlpha=.74*clamp(1-p.altitude/240);
      blit(c,tile("shadow",p.fluid),p.px,p.py,p.w*.74,p.w*.32,0);
    }
    c.restore();
  }

  drawAir(c:C,time:number){
    // Organic pressurized blood-mist clouds & fine radial arterial spray filaments.
    if(this.bursts.length){
      let liveB=0;
      c.save();
      c.lineCap="round";
      for(const b of this.bursts){
        const t=time-b.start;
        if(t>=b.dur)continue;
        this.bursts[liveB++]=b;
        if(t<0)continue;
        const u=t/b.dur, inv=1-u;
        const [,shade,body,light]=fluidColors[b.fluid];
        const rad=b.r*ease(u*1.3);
        // Core atmospheric aerosol haze + drifting peripheral mist puffs.
        mist(c,b.fluid,b.x,b.y,b.r*(.52+.55*ease(u)),inv*.62);
        for(let i=0;i<5;i++){
          const a=b.seed*.31+i*TAU/5+(noise(b.seed+i)-.5)*.45;
          const dist=rad*(.28+.32*noise(b.seed+i*7));
          mist(c,b.fluid,b.x+Math.cos(a)*dist,b.y+Math.sin(a)*dist*.66,b.r*(.32+.28*u),inv*.48);
        }
        // Fine irregular arterial spray filaments shooting explosively outward.
        const rays=14;
        for(let i=0;i<rays;i++){
          const a=b.seed*.7+i*TAU/rays+(noise(b.seed+i*13)-.5)*.38;
          const speed=.58+.62*noise(b.seed+i*29);
          const head=rad*speed*1.08;
          const tail=Math.max(4,head-b.r*(.26+.28*inv)*speed);
          const x0=b.x+Math.cos(a)*tail,y0=b.y+Math.sin(a)*tail*.78;
          const x1=b.x+Math.cos(a)*head,y1=b.y+Math.sin(a)*head*.78;
          c.globalAlpha=inv*(.52+.38*noise(b.seed+i*3));
          streak(c,x0,y0,x1,y1,i%3===0?light:i%2?body:shade,(1.2+2.4*noise(b.seed+i*11))*inv+.4);
        }
      }
      this.bursts.length=liveB;
      c.restore();
    }
    if(!this.air.length)return;
    for(const p of this.air){
      const t=time-p.start;
      if(t<0)continue;
      const y=p.py-p.altitude;
      if(p.bounce){
        // Mid-air trailing blood drops behind spinning guts, organs & bones.
        if(p.altitude>10){
          const dropTile=tile("drop",p.fluid);
          const ang=Math.atan2(p.vy,p.vx);
          c.save();
          c.globalAlpha=.72*clamp(p.altitude/80);
          blit(c,dropTile,p.px-p.vx*.024,y-p.vy*.024,p.w*.34,p.w*.22,ang);
          c.globalAlpha=.46*clamp(p.altitude/80);
          blit(c,dropTile,p.px-p.vx*.052,y-p.vy*.052,p.w*.24,p.w*.15,ang);
          c.restore();
        }
        const tilt=.83+.17*Math.cos(p.spin*t);
        blit(c,tile(p.mark,p.fluid),p.px,y,p.w,p.w*tilt,p.angle+p.spin*t);
      }else{
        // A stream initially connects to the wound. Its neck then breaks up
        // into a compact drop, turning downward as gravity takes over.
        const vx=p.vx*(1-.8*t), vy=p.vy*(1-.8*t)-p.vz+gravity*t;
        const speed=Math.hypot(vx,vy);
        const thick=p.w*(p.mark==="splash"?1-.53*clamp(t/.32):1);
        const trail=Math.min(t,p.mark==="splash"?.147:.049)*speed*(1-.84*clamp(t/.38));
        const offset=trail*.42/Math.max(1,speed);
        blit(c,tile(p.mark,p.fluid),p.px-vx*offset,y-vy*offset,thick+trail,thick,Math.atan2(vy,vx));
      }
    }
  }
}

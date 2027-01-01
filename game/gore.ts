import { foes, isAir, isBoss, W } from "./data";
import { blit, tile, type Fluid, type Mark, type Part } from "./gore-art";
import { clamp, TAU, type Brush as C } from "./ink";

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

const drops = ["pool0","pool1","pool2"] as const;
// Each demon has a signature fragment at the start, then its other body parts.
const remains:readonly Part[][] = [
  ["horn","forearm","ribcage","eye","jaw","heart","flesh","leg"],
  ["jaw","leg","ribcage","bone","heart","flesh","horn"],
  ["plate","forearm","ribcage","plate","bone","jaw","heart","horn"],
  ["wing","claw","wing","ribcage","bone","heart","flesh"],
  ["sac","eye","heart","flesh","sac","ribcage","forearm"],
  ["skull","ribcage","bone","ice","bone"],
  ["skull","ribcage","jaw","heart","bone","flesh","eye"],
  ["eye","claw","heart","eye","jaw","claw","ribcage","flesh"],
  ["rock","rock","heart","flesh","jaw","rock"],
  ["piston","plate","ribcage","piston","heart","horn","forearm","leg","jaw","plate","leg","horn","eye","flesh"],
  ["crown","skull","ribcage","bone","jaw","horn","bone","bone","bone","bone","horn","plate","bone"],
  ["horn","heart","ribcage","forearm","leg","horn","flesh","eye","jaw","plate","leg","forearm","eye","claw"],
  ["sac","eye","claw","ribcage","sac","heart","flesh","leg"],
  ["wing","skull","claw","wing","bone","ribcage","eye","flesh"],
  ["rock","rock","heart","jaw","ribcage","rock","flesh"],
  ["eye","skull","claw","bone","ribcage","flesh"],
  ["plate","heart","ribcage","forearm","jaw","sac","flesh","leg"],
  ["jaw","heart","ribcage","forearm","horn","flesh","eye","claw","leg","plate","jaw","bone","skull","flesh"],
  ["skull","crown","ribcage","sac","bone","claw","horn","eye","plate","leg","bone","skull","sac","flesh"],
  ["horn","crown","wing","wing","skull","ribcage","heart","plate","claw","jaw","bone","horn","eye","flesh"],
];

const gravity=1980;
const fluidOf=(kind:number):Fluid=>[4,12,16,18].includes(kind) ? "bile" : [5,13,15].includes(kind) ? "soul" : [8,14,19].includes(kind) ? "magma" : "blood";
const elevation=(kind:number)=>isAir(kind)?28:(kind===5||kind===15)?14:0;

// The simulation clock drives everything, including the first bounce. A single
// 3x-speed frame can cross a landing cleanly without integrating extra steps.
export class Gore {
  private clock=0;
  private seed=0xbb43;
  private air:Fragment[]=[];
  private pools:Decal[]=[];
  private stains:Decal[]=[];

  clear(){
    this.clock=0;
    this.air.length=this.pools.length=this.stains.length=0;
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
    const scatter=weapon===2||weapon===8||weapon<0;
    const height=size*(.28+this.random()*.17)+elevation(kind);
    const angle=weapon===10 ? dir+Math.PI/2 : dir;
    const count=this.air.length>220?3:5+Math.round(5*force)+(scatter?3:0);
    const ox=x+((this.random()-.5)*.28+.21*Math.cos(angle))*size;
    const oy=y+Math.sin(angle)*.14*size;
    for(let i=0;i<count;i++){
      const a=angle+(this.random()-.5)*(scatter?5.1:weapon===5?.78:2.1);
      const speed=(130+this.random()*185)*(1+force*.85);
      const lift=40+this.random()*(135+force*170);
      this.fragment(ox,oy,height,a,speed,lift,i<=1?"splash":"drop",f,
        (7.5+this.random()*8.5+force*6)*(i===0?1.45:1),time);
    }
    if(weapon===1||power>.26||(foes[kind].armour&&this.random()<.28)){
      const part=weapon===1?"ice":kind===8?"rock":foes[kind].armour?"plate":"flesh";
      this.fragment(ox,oy,height,dir,165+this.random()*105,235+this.random()*115,
        part,f,20+force*12,time);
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
    const width=size*(2.35+.52*this.random());
    // Repeated kills at a choke point should refresh the stain without
    // leaving a stack of large, opaque puddles on top of one another.
    for(const p of this.pools){
      if((p.x-x)**2+(p.y-y)**2<(p.w+width)**2*.011)
        p.life=Math.min(p.life,time-p.start+5);
    }
    this.pools.push({
      mark:drops[Math.floor(this.random()*3)],fluid:f,x,y,
      w:width,h:width*(.52+.24*this.random()),angle:this.random()*1.08-.54,
      start:time,life:boss?58:28+this.random()*11,
    });
    // Violent arterial burst + flying demon organs, ribs, horns & skulls.
    const busy=this.air.length>220;
    const jets=boss?26:busy?9:blast?18:13;
    for(let i=0;i<jets;i++){
      let a=dir+TAU*(i+this.random())/jets;
      if(cut)a=dir+Math.PI*(i%2+.5)+(this.random()-.5)*1.4;
      else if(!blast&&i%3===0)a=dir+(this.random()-.5)*(jet?.68:1.6);
      if((x<55&&Math.cos(a)<-.45)||(x>W-55&&Math.cos(a)>.45))a=Math.PI-a;
      const speed=(175+this.random()*275)*units*(blast?1.26:1);
      const lift=(this.random()*430+65)*units;
      const thickness=(17+this.random()*15)*units;
      const fluid=(f==="bile"||f==="magma")&&i%3===0?"blood":f;
      this.fragment(x,y,height,a,speed,lift,"splash",fluid,thickness,time);
      for(let j=1;j<=(boss?4:busy?1:2);j++){
        this.fragment(x,y,height,a+this.random()*.45-.225,
          speed*(.52+this.random()*.86),lift*(.45+this.random()*.84),
          "drop",fluid,thickness*(.22+this.random()*.38),time+.022*j);
      }
    }
    const bits=remains[kind].slice();
    const pieces=boss?18:busy?5:kind===5?6:7+Number(blast||cut);
    for(let i=0;i<pieces;i++){
      const a=dir+TAU*(i+this.random()*.72)/pieces;
      const index=i===0?0:Math.floor(this.random()*bits.length);
      const part=weapon===1&&i%3===2?"ice":bits.splice(index,1)[0]??"flesh";
      const w=(i===0?54:27+this.random()*21)*units;
      const speed=(108+this.random()*195)*(blast?1.4:1);
      const dx=Math.cos(a)*size*.18;
      const dz=Math.sin(a)*size*.15;
      this.fragment(x+dx,y,height+dz,a,speed,(305+this.random()*275)*units,part,f,w,time);
    }
    this.trim();
  }

  private trim(){
    // Keep chaotic slaughter vivid and soaked in blood without unbounded memory.
    if(this.air.length>380)this.air.splice(0,this.air.length-380);
    if(this.pools.length>68)this.pools.splice(0,this.pools.length-68);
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
    if(this.stains.length>220)this.stains.splice(0,this.stains.length-220);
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
    if(!this.air.length)return;
    for(const p of this.air){
      const t=time-p.start;
      if(t<0)continue;
      const y=p.py-p.altitude;
      if(p.bounce){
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

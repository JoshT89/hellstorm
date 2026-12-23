import {foes, type Point} from './data';
import {arc,cell,Cell,clamp,ease,gleam,glow,lerp,lightning,noise,oval,shower,streak,TAU,type Brush} from './ink';
import {aim,emitter} from './turrets';
import {flight} from './travel';
import type {Tower,Unit} from './sim';

const {sin,cos,PI,atan2,hypot}=Math;
export const duration=[.58,1.25,3.6,.47,.45,.81,2.28,.29,1.42,1.04,.33,.58,.64,.53];
function centre(unit:Unit){
  return {x:unit.x,y:unit.y-foes[unit.kind].size*([3,5].includes(unit.kind)?.6:.39)};
}
export function launch(t:Tower,targets:Unit[],range:number,at:number,seed:number){
  const k=t.kind,pose=aim(t,centre(targets[0]),at,seed);
  return {k,pose,at,seed,range,heat:t.heat,level:t.level,evolution:t.evolution,x:t.x,y:t.y-24,landed:false,
    paths:targets.map((unit,i)=>({unit,start:emitter(t,pose,i),end:centre(unit),floor:unit.y}))};
}
export type Shot=ReturnType<typeof launch>;
type Path=Shot['paths'][number];
export function track(s:Shot,clock:number){
  if(s.landed)return;
  for(const p of s.paths){
    p.end=centre(p.unit);
    p.floor=p.unit.y;
  }
  if(clock-s.at>=flight[s.k])s.landed=true;
}
function spline(p:Path,f:number,h:number,bend=0){
  const bow=4*f*(1-f);
  return {x:lerp(p.start.x,p.end.x,f)+bow*bend,y:lerp(p.start.y,p.end.y,f)-bow*h};
}

// Ground effects remain under the actors once the airborne particles die out.
export function drawResidue(c:Brush,s:Shot,clock:number){
  const {k,at,seed}=s;
  const d=clock-at-flight[k];
  if(d<0)return;
  const {end:{x},floor:y}=s.paths[0];
  c.save();
  c.globalAlpha*=clamp((duration[k]-d-flight[k])*1.44);
  if(k===2||k===8){
    for(const p of s.paths)cell(c,Cell.Pit,p.end.x,p.floor,(k===2?196:93)*ease(d*9),0,.83,.83);
  }else if(k===6){
    const size=ease(d*4);
    for(let i=0;i<11;i++){
      const a=i*2.4,rx=x+size*64*sin(a),ry=y+size*36*cos(a);
      oval(c,rx,ry,size*28,size*15,'#2b360c95');
      oval(c,rx,ry-1,size*25,size*13,'#92d10aae');
      const f=(d*1.8+noise(seed+i))%1;
      arc(c,rx,ry-f*f*36,8*(1-f),'#deff60',3*(1-f));
    }
    glow(c,x,y,105,'#9aff26',.33,.55);
  }else if(k===1){
    const r=ease(d*6)*102;
    oval(c,x,y,r,r*.56,'#59dcff62');
    arc(c,x,y,r,'#c0fcff',3,0,TAU,.56);
    for(let i=0;i<10;i++){
      const a=i*2.4,endX=x+r*cos(a),endY=y+r*sin(a)*.56;
      streak(c,x,y,endX,endY,'#e3ffffbd',2);
      streak(c,endX,endY,endX-20*sin(a),endY+9*cos(a),'#e3ffffbd',2);
    }
    // Most of the crown rises behind the target so the pack stays readable.
    const rise=ease(d*8),melt=clamp((.72-d)*3);
    for(let i=-1;i<=1;i++){
      const dx=i*54;
      cell(c,Cell.Glacier,x+dx*rise,y+5-50*rise,120-Math.abs(dx)*.51,dx*.006,melt,.1+rise);
    }
  }
  c.restore();
}

export function detonate(c:Brush,x:number,y:number,d:number,seed:number,size=1){
  if(d<0||d>1.07)return;
  c.save();c.translate(x,y);c.scale(size,size);
  const rise=ease(d*5),hot=clamp(1-d*1.83),flash=clamp(1-d*4);
  if(d<.54){
    glow(c,0,0,260,'#ff4208',hot);
    arc(c,0,14,147*ease(d*3.1),'#ff7e18bc',21*hot,0,TAU,.66);
    arc(c,0,14,156*ease(d*3),'#ffd895',6*hot,0,TAU,.66);
  }
  if(d>.12){
    for(let i=0;i<6;i++){
      const a=TAU*i/6+seed,length=rise*(72+noise(seed+i)*40);
      cell(c,Cell.Smoke,cos(a)*length,sin(a)*length*.62-d*42,56+92*d,a+d*.7,clamp((d-.12)*5)*clamp((1-d)*1.35)*.74);
    }
    cell(c,Cell.Ash,0,-d*27,135+151*rise,seed*.7+d*.45,clamp((d-.16)*5)*clamp((.96-d)*2.3));
  }
  cell(c,Cell.Boom,0,-d*64,124+167*rise,seed*.5+d*.5,clamp((.57-d)*4));
  cell(c,Cell.Shock,0,0,100+166*rise,seed+d*1.8,flash);
  if(flash){
    glow(c,0,0,151,'#ffab23',flash);
    gleam(c,0,0,194*flash,'#fffcde',-.08);
  }
  shower(c,0,0,d,seed,'#ff921b',28,492);
  shower(c,0,4,d,seed+47,'#ff5723',15,380,-PI/2,2.4);
  c.restore();
}
function tracer(c:Brush,s:Shot,p:Path,t:number,d:number,a:number,len:number){
  const {x,y}=p.start;
  if(t<.115){
    const hot=1-t/.115;
    glow(c,x,y,78,'#ff9e22',hot);
    cell(c,Cell.Flash,x+cos(a)*21,y+sin(a)*21,93+16*hot,a,hot);
  }
  if(d<.055){
    const head=clamp(t/flight[0])*len,tail=clamp((t-.045)/flight[0])*len;
    c.save();c.translate(x,y);c.rotate(a);
    streak(c,tail,0,head,0,'#f5460acc',10);
    streak(c,tail,0,head,0,'#ffbd1d',6);
    streak(c,tail,0,head,0,'#ffffe3',2.8);
    gleam(c,head,0,12,'#fffcc8');c.restore();
  }
  // Cartoony brass ejections fly out the opposite side of the turret.
  for(let i=0;i<2;i++){
    const dt=t-i*.043;
    if(dt<0||dt>.45)continue;
    const px=s.x+s.pose.face*(20+dt*(91+noise(s.seed+i)*67)),py=s.y-23-dt*174+dt*dt*759;
    const turn=dt*23+i;
    streak(c,px,py,px+cos(turn)*11,py+sin(turn)*11,'#5b2613',6);
    streak(c,px,py,px+cos(turn)*11,py+sin(turn)*11,'#ffce60',3);
  }
  if(d>=0){
    cell(c,Cell.Star,p.end.x,p.end.y,65,a,1-d*6);
    shower(c,p.end.x,p.end.y,d,s.seed,'#ffb639',6,196,a,2.2);
  }
}
function freeze(c:Brush,s:Shot,p:Path,t:number,d:number,a:number){
  const {x,y}=p.end;
  const f=t/flight[1];
  for(let i=0;i<7;i++){
    const n=f-i*.091;
    if(n<0||n>1)continue;
    const pos=spline(p,n,0);
    cell(c,Cell.Vapour,pos.x,pos.y,24+i*10,a+i,.6-i*.075);
    if(i%2)gleam(c,pos.x,pos.y+sin(i*5)*16,10,'#d7ffff',t*8);
  }
  if(d<0){
    const tip=spline(p,f,0);
    glow(c,tip.x,tip.y,71,'#54dcff');
    cell(c,Cell.Shard,tip.x,tip.y,117,a,1,1.17);
    return;
  }
  const melt=clamp((.54-d)*2),r=ease(d*7);
  glow(c,x,y,124,'#56eaff',melt*.47);
  cell(c,Cell.Vapour,x,y-d*67,94+139*r,0,.72-d*2);
  for(let i=0;i<13;i++){
    const angle=TAU*i/13,length=(42+noise(i+s.seed)*94)*ease(d*2);
    const px=x+cos(angle)*length,py=y+sin(angle)*length*.71-132*d+254*d*d;
    cell(c,Cell.Shard,px,py,27+noise(i+41)*26,angle+d*4,1-d*1.51);
    if(d<.57)gleam(c,px,py,(.57-d)*19,'#fff',d*2);
  }
}
function shell(c:Brush,s:Shot,p:Path,t:number,d:number,i:number){
  const heavy=s.k===2,seed=s.seed+i*143;
  const f=t/flight[s.k],bend=heavy?0:[-80,-34,34,80][i]*s.pose.face;
  // Leave room for the crown of the fireball along the upper map edge.
  const headroom=Math.max(34,Math.min(p.start.y,p.end.y)-49);
  const h=heavy?Math.min(headroom,186,112+Math.abs(p.start.x-p.end.x)*.19):Math.min(headroom,[106,63,24,-12][i]);
  const len=heavy?13:8;
  if(t<.38){
    cell(c,Cell.Smoke,p.start.x,p.start.y-t*106,36+t*218,seed+t,.8-t*2);
    const start=spline(p,.035,h,bend),a=atan2(start.y-p.start.y,start.x-p.start.x);
    cell(c,Cell.Flash,start.x,start.y,heavy?138:75,a,1-t*6);
  }
  if(f<1.65){
    for(let j=len;j>0;j--){
      const n=f-j*.045;
      if(n<0||n>=1)continue;
      const {x,y}=spline(p,n,h,bend),fade=1-j/(len+1);
      cell(c,Cell.Smoke,x,y-j*1.36,(heavy?54:24)+j*3,noise(seed+j)*TAU+t,.66*fade);
      glow(c,x,y,(heavy?60:31)*fade,'#ff660b',fade*.72);
      if(heavy)oval(c,x,y,14*fade,14*fade,j%2?'#ff751d':'#ffcb26');
    }
  }
  if(d<0){
    const pos=spline(p,f,h,bend),next=spline(p,f+.005,h,bend);
    const a=atan2(next.y-pos.y,next.x-pos.x);
    if(heavy){
      // Ground impact telemetry ring shows where the Hellfire shell is dropping!
      const shrink=clamp(1-f);
      arc(c,p.end.x,p.floor,22+shrink*74,'#ff942e88',2.5,0,TAU,.56);
      arc(c,p.end.x,p.floor,14+shrink*34,'#ffdf8a',2,0,TAU,.56);
    }
    glow(c,pos.x,pos.y,heavy?115:52,'#ff6512',.86);
    if(heavy){
      cell(c,Cell.Meteor,pos.x-27*cos(a),pos.y-27*sin(a),154+sin(t*51)*8,a);
      gleam(c,pos.x,pos.y,31,'#fffacd',t*7);
      shower(c,pos.x,pos.y,t*.34,seed,'#ff9328',10,660,a+PI,.82);
    }else cell(c,Cell.Rocket,pos.x,pos.y,90,a);
  }else detonate(c,p.end.x,p.end.y,d,seed,heavy?1+(s.level-1)*.07:.51);
}
function chain(c:Brush,s:Shot,t:number){
  let prev=s.paths[0].start;
  for(const [i,p] of s.paths.entries()){
    const end=p.end,hash=s.seed+Math.floor(t*28)*31+i*57;
    const dt=t-i*.022,amp=clamp(1-dt/.36);
    if(dt<0)break;
    if(amp){
      lightning(c,prev.x,prev.y,end.x,end.y,hash,amp*(9-i),'#8a33ff');
      lightning(c,prev.x,prev.y,end.x,end.y,hash+13,amp*2.5,'#f977ff');
      const len=hypot(end.x-prev.x,end.y-prev.y);
      cell(c,Cell.Bolt,lerp(prev.x,end.x,.5),lerp(prev.y,end.y,.5),len,atan2(end.y-prev.y,end.x-prev.x),amp*.57,.7);
      glow(c,end.x,end.y,97,'#ad41ff',amp);
      gleam(c,end.x,end.y,44*amp,'#fffaff',dt*8);
      for(let j=0;j<3;j++){
        const a=noise(hash+j)*TAU;
        lightning(c,end.x,end.y,end.x+cos(a)*57,end.y+sin(a)*49,hash+j,amp*3,'#ad5bff');
      }
    }
    shower(c,end.x,end.y,dt,s.seed+i,'#edaaff',7,222);
    prev=end;
  }
}
function jet(c:Brush,s:Shot,p:Path,t:number,a:number,len:number){
  const distance=Math.max(114,Math.min(len+64,s.range));
  const f=clamp(t/.11),amp=clamp((.36-t)*5);
  c.save();c.translate(p.start.x,p.start.y);c.rotate(a);
  if(amp)for(let i=-2;i<=2;i++){
    const angle=i*.205+.057*sin(t*25+i),length=distance*f*(1-.061*i*i);
    const cx=length*cos(angle)*.5,cy=length*sin(angle)*.5;
    cell(c,Cell.Flame,cx,cy,length+36,angle+PI,amp*(i===0?1:.72),.62);
    glow(c,cx*1.64,cy*1.5,72,'#ff4908',amp*.48);
  }
  if(amp)for(let j=0;j<8;j++){
    const u=(t*4+j/8)%1;
    if(u>f)continue;
    const x=distance*u,y=sin(t*32+j)*u*37;
    cell(c,Cell.Boom,x,y,27+59*u,t*8+j,amp*.8);
  }
  cell(c,Cell.Flash,38,0,107,0,amp,.8);
  shower(c,0,0,t,s.seed,'#ffac1d',12,565,0,.96);
  c.restore();
}

function pierce(c:Brush,s:Shot,p:Path,t:number,a:number,len:number){
  const strength=clamp(1-t/.32);
  c.save();c.translate(p.start.x,p.start.y);c.rotate(a);
  if(strength){
    const end=len+82*ease(t*9);
    streak(c,0,0,end,0,'#1684ff66',31*strength);
    streak(c,0,0,end,0,'#0d8bff',15*strength);
    streak(c,0,0,end,0,'#b4ffff',9*strength);
    streak(c,0,0,end,0,'#ffffff',5*strength);
    for(let i=0;i<4;i++){
      const x=end*(.1+i*.198+t*.44);
      arc(c,x,0,6+(1-strength)*10,'#9affff',4*strength,0,TAU,3);
      glow(c,x,0,74,'#2999ff',strength*.68);
    }
    gleam(c,len,0,102*strength,'#f5ffff',PI/2);
    gleam(c,0,0,75*strength,'#fff',.31);
  }
  c.restore();
  shower(c,p.end.x,p.end.y,t,s.seed,'#65e3ff',18,457,a,.98);
  cell(c,Cell.Vapour,p.start.x,p.start.y-t*67,62+112*t,a,.41-t*.63);
}
function corrode(c:Brush,s:Shot,p:Path,t:number,d:number){
  const f=t/flight[6],h=76;
  for(let i=0;i<10;i++){
    const u=f-i*.055;
    if(u<0||u>=1)continue;
    const pos=spline(p,u,h);
    if(i){
      const dx=pos.x+sin(i*22)*i*2,dy=pos.y+cos(i*14)*i*2;
      oval(c,dx,dy,12-i,12-i,'#6d9900');
      oval(c,dx-1,dy-3,10-i,10-i,'#d8ff12');
    }else{
      const next=spline(p,u+.01,h);
      glow(c,pos.x,pos.y,62,'#80fa0c');
      cell(c,Cell.Slime,pos.x,pos.y,91,atan2(pos.y-next.y,pos.x-next.x));
    }
  }
  if(d<0||d>1.24)return;
  const x=p.end.x,y=p.floor;
  const r=ease(d*7);
  glow(c,x,y-27,129,'#aaff00',.8-d);
  cell(c,Cell.Acid,x,y-53*r,87+115*r,0,clamp((.73-d)*2));
  for(let i=0;i<12;i++){
    const v=noise(s.seed+i),u=d*(1+v);
    if(u>1)continue;
    const px=x+(v-.5)*285*r,py=y-29-(258+v*188)*u+465*u*u;
    if(py>y+32)continue;
    const size=(7+12*noise(i+41))*(1-u);
    oval(c,px,py,size,size*1.32,'#479506',u*12);
    oval(c,px,py-2,size*.79,size,'#a9ed22',u*12);
    oval(c,px-2,py-size*.5,size*.44,size*.27,'#f8ffbd',u*12);
  }
}
function redline(c:Brush,s:Shot,p:Path,t:number,a:number,len:number){
  const {x,y}=p.end,hot=1+s.heat*.55;
  const fade=clamp((.175-t)*14);
  if(fade){
    c.save();c.translate(p.start.x,p.start.y);c.rotate(a);
    const w=hot*(1+sin(t*82)*.12)*fade;
    streak(c,0,0,len,0,'#ff210644',27*w);
    streak(c,0,0,len,0,'#ff0018',10*w);
    streak(c,0,0,len,0,'#ff6828',6*w);
    streak(c,0,0,len,0,'#fff6ce',3.3*w);
    gleam(c,0,0,27*w,'#fffbe3',PI*.5);
    c.restore();
    glow(c,x,y,94*hot,'#ff180a',fade);
    gleam(c,x,y,29*w,'#fffad9',t*6);
    for(let j=0;j<4;j++)arc(c,x,y,34+s.heat*5,'#ff612d',3*fade,j*PI*.5+t*4+.1,.94);
  }
  shower(c,x,y,t,s.seed,'#ff862b',7,261*hot,a,2.9);
}
function rift(c:Brush,s:Shot,p:Path,t:number,d:number){
  if(d<0){
    const f=t/flight[9];
    for(let i=0;i<6;i++){
      const u=f-i*.074;
      if(u<0)break;
      const {x,y}=spline(p,u,18);
      arc(c,x,y,32-i*4,'#ea45ff',5-i*.67,t*37+i,4.9);
      if(!i){
        glow(c,x,y,79,'#ff16eb');
        cell(c,Cell.Singularity,x,y,76,t*19);
      }
    }
    return;
  }
  const {x,y}=p.end;
  const r=ease(d*7)*clamp((.75-d)*3);
  c.save();c.translate(x,y);
  if(r){
    glow(c,0,0,174*r,'#c817ff',.86);
    oval(c,0,0,89*r,81*r,'#220229c7');
    cell(c,Cell.Singularity,0,0,219*r,-d*8);
    arc(c,0,0,111*r,'#ff6aff',5,d*12,4.6,.36,-.31);
    for(let i=0;i<17;i++){
      const f=(noise(i+s.seed)+d*1.93)%1;
      const radius=r*(146-f*101),a=i*3.86-d*6-f;
      const px=cos(a)*radius,py=sin(a)*radius*.86;
      arc(c,0,0,radius,i%2?'#ffd3ff':'#ca60ff',1.2+r*1.6,a,.13+f*.55,.86);
      oval(c,px,py,r*7,r*4,i%4?'#2c0a36':'#ef83ff',a+d*14);
    }
  }
  if(d>.47){
    const u=clamp((d-.47)/.34);
    glow(c,0,0,148,'#f341fc',1-u);
    arc(c,0,0,157*ease(u),'#ffc3ff',11*(1-u),0,TAU,.85);
    gleam(c,0,0,149*(1-u),'#fff1ff',-.22);
  }
  c.restore();
}
function saw(c:Brush,s:Shot,t:number){
  const f=clamp(t/.32),fade=clamp((1-f)*2.5);
  const angle=atan2(s.paths[0].end.y-s.y,s.paths[0].end.x-s.x);
  c.save();c.translate(s.x,s.y);
  for(let i=0;i<3;i++){
    const a=angle+f*5.42+TAU*i/3;
    const r=(.41+.44*sin(PI*f))*s.range;
    const x=r*cos(a),y=r*sin(a)*.87;
    arc(c,0,0,r,'#fe8e0585',fade*34,a-1.87,1.87,.87);
    arc(c,0,0,r+15,'#ffe060',fade*6,a-1.68,1.68,.87);
    arc(c,0,0,r-9,'#fffee3',fade*4,a-1.12,1.12,.87);
    cell(c,Cell.Blade,x,y,83+9*sin(f*6),t*29,fade);
    gleam(c,x+17,y-18,22*fade,'#fffbcc',a);
  }
  c.restore();
  const {x,y}=s.paths[0].end;
  cell(c,Cell.Sparks,x,y,136,angle+PI,fade);
  shower(c,x,y,t,s.seed,'#ffdd48',14,270,angle,2);
}
function twin(c:Brush,s:Shot,p:Path,t:number,d:number,i:number,a:number,len:number){
  const f=t/flight[11],fade=clamp(1-d/.24),col=i?'#00cfff':'#25ffd8';
  if(fade){
    c.save();c.translate(p.start.x,p.start.y);c.rotate(a);
    const line=new Path2D();
    const helix=(u:number)=>(i?-1:1)*sin(u*PI*3)*sin(u*PI)*36;
    const end=clamp(f);
    line.moveTo(0,0);
    for(let j=1;j<=25;j++){
      const u=end*j/25;
      line.lineTo(len*u,helix(u));
    }
    c.lineWidth=21*fade;c.strokeStyle=col+'6b';c.stroke(line);
    c.lineWidth=9*fade;c.strokeStyle=col;c.stroke(line);
    c.lineWidth=3.6*fade;c.strokeStyle='#f8ffff';c.stroke(line);
    glow(c,len*end,helix(end),79,col,fade);
    cell(c,Cell.Plasma,len*end,helix(end),71+9*i,t*12,fade);
    c.restore();
  }
  if(d>=0&&d<.46){
    const {x,y}=p.end;
    arc(c,x,y,81*ease(d*3),col,5*(1-d/.46),t*10+i*PI,3);
    if(d<.17)lightning(c,x-43,y,x+43,y-19,s.seed+Math.floor(t*21),4,col);
    shower(c,x,y,d,s.seed+i,col,7,271);
  }
}

function flak(c:Brush,p:Path,t:number,d:number,seed:number,wide:boolean){
  const {x,y}=p.end;
  const tip=spline(p,clamp(t/.125),22),tail=spline(p,clamp((t-.065)/.125),22);
  if(d<.065){
    streak(c,tail.x,tail.y,tip.x,tip.y,'#1b80ff99',15);
    streak(c,tail.x,tail.y,tip.x,tip.y,'#bbffff',5);
    glow(c,tip.x,tip.y,42,'#27dfff',.94);
  }
  if(d<0)return;
  const radius=p.unit.kind===3?(wide?190:110):49,fade=clamp(1-d*2);
  glow(c,x,y,radius*.85,'#48cbff',fade);
  arc(c,x,y,radius*ease(d*4),'#90faff',5*fade,t*6,TAU*.87);
  for(let i=0;i<8;i++){
    const a=i*PI/4+seed;
    const length=radius*ease(d*5);
    streak(c,x+cos(a)*length*.56,y+sin(a)*length*.56,x+cos(a)*length,y+sin(a)*length,'#dcffff',5*fade);
  }
  shower(c,x,y,d,seed,'#39afff',15,330);
}

function scatter(c:Brush,s:Shot,p:Path,t:number,d:number,a:number){
  const {x,y}=p.start;
  const flash=clamp(1-t*5);
  glow(c,x,y,110,'#ff800c',flash);
  cell(c,Cell.Flash,x,y,104,a,flash);
  for(let i=-5;i<=5;i++){
    const angle=a+i*.109,range=s.range*(.61+.3*noise(s.seed+i));
    const head=range*ease(t*7),tail=range*ease((t-.085)*7);
    streak(c,x+cos(angle)*tail,y+sin(angle)*tail,x+cos(angle)*head,y+sin(angle)*head,'#ffcf57',6*flash);
  }
  arc(c,x,y,s.range*ease(t*4),'#ff9736',9*clamp(1-t*3),a-.57,1.14);
  if(d>=0)shower(c,p.end.x,p.end.y,d,s.seed,'#ffbd43',18,385,a,1.6);
}

export function drawShot(c:Brush,s:Shot,clock:number){
  const t=clock-s.at,d=t-flight[s.k];
  if(t<0||t>duration[s.k])return;
  if(s.k===3){chain(c,s,t);return}
  if(s.k===10){saw(c,s,t);return}
  for(let i=0;i<s.paths.length;i++){
    const p=s.paths[i],dx=p.end.x-p.start.x,dy=p.end.y-p.start.y,a=atan2(dy,dx),len=hypot(dx,dy);
    switch(s.k){
      case 0:tracer(c,s,p,t,d,a,len);break;
      case 1:freeze(c,s,p,t,d,a);break;
      case 2:case 8:shell(c,s,p,t,d,i);break;
      case 4:jet(c,s,p,t,a,len);break;
      case 5:pierce(c,s,p,t,a,len);break;
      case 6:corrode(c,s,p,t,d);break;
      case 7:redline(c,s,p,t,a,len);break;
      case 9:rift(c,s,p,t,d);break;
      case 11:twin(c,s,p,t,d,i,a,len);break;
      case 12:flak(c,p,t,d,s.seed+i,s.evolution===1);break;
      case 13:scatter(c,s,p,t,d,a);break;
    }
  }
}

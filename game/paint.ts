import {W,H,foes,guns,isBoss,type Options,type Point} from './data';
import {stats,type Run,type Fx,type Scar} from './sim';
import {drawField,network,rangeOverlay} from './field';
import {arc,cell,Cell,clamp,ease,gleam,glow,lightning,loadImage,noise,oval,shower,streak,TAU,warmAtlas,type Brush} from './ink';
import {drawDemon} from './demons';
import {drawTurret} from './turrets';
import {Stage} from './stage';
import {detonate} from './attacks';
import {drawAirAtmosphere,drawGroundAtmosphere} from './atmosphere';
import {FrontierArt} from './frontier-art';
import {MINE_RADIUS} from './frontier';

export type Focus={pad:number;hover:number;gun:number;preview?:number;target:boolean;aim:Point|null};
export function loadArt(run:Run){
  warmAtlas();
  const stage=new Stage();
  run.listener=stage;
  return {guns:guns.map((_,i)=>loadImage("a"+i)),foes:foes.map((_,i)=>loadImage("h"+i)),stage,
    scenery:run.plan?loadImage('scenery'):null,frontier:run.frontier?new FrontierArt():null};
}
type Art=ReturnType<typeof loadArt>;
const {sin,cos,PI}=Math;
const lights=[
  [[1588,81],[56,867]],
  [[29,17],[67,287],[54,768],[353,864],[587,17],[1076,17],[1115,878],[1534,14],[1638,861],[1651,476]],
  [[32,110],[602,53],[919,42],[1469,69],[64,855],[720,871],[1593,887]],
  [[380,82],[1260,82],[380,860],[1260,860]]
];

const openLights=[[[1591,40]],[[1197,17],[224,886],[1454,938]],[[1140,38],[355,880],[1178,895]],[[380,72],[1260,72],[380,868],[1260,868]]];
function scenery(c:Brush,r:Run,art:Art){
  const t=r.time,ice=r.mission===1,inferno=r.mission===2;
  for(const [x,y] of (r.plan?openLights:lights)[r.mission]){
    const flicker=ice?Math.max(0,cos(t*4.5)):.54+sin(t*4.2+x)*.11+sin(t*12+x)*.07;
    glow(c,x,y,ice?60:194,ice?'#ff241a':'#ff5206',flicker);
    if(ice&&flicker>.6)gleam(c,x,y,flicker*22,'#ffc1b6');
  }
  if(ice)glow(c,1435,r.plan?19:79,114,'#19ceff',.45+.15*sin(3*t));
  // Wind runs diagonally over the station. Hot cinders rise from the pits.
  c.save();
  for(let i=0;i<(ice?122:inferno?93:39);i++){
    const k=noise(i+21),u=(noise(i+72)+t*(.09+.12*k))%1;
    const x=(noise(i+37)*W+u*(ice?455:194)+32*sin(u*9+i))%W;
    const y=ice?H*u:H*(1-u);
    c.globalAlpha=sin(PI*u)*(.21+.53*k);
    if(ice)streak(c,x,y,x-3-7*k,y-4-8*k,'#fff',1+k*3);
    else{
      oval(c,x,y,1+2*k,2+5*k,inferno?'#ffac40':'#ffd694',.53);
      if(k>.67)glow(c,x,y,26,'#ff6a16',.74);
    }
  }
  c.restore();
  if(art.frontier)art.frontier.gate(c,r);
  else{
    const gateY=r.route[0].y-30;
    cell(c,Cell.Gate,24,gateY-14,214);
    glow(c,33,gateY+5,103,'#ff240a',.61+.11*sin(t*5));
    for(let i=0;i<16;i++){
      const u=(t*.77+i*.31)%1;
      const a=i*2.396+u*2,radius=u*64;
      oval(c,32+cos(a)*radius,gateY+10+sin(a)*radius,2,4,'#ffb024',a);
    }
  }
  const route=r.plan?.line??r.route;
  const exit=r.plan?.map.exit??route[route.length-1];
  const x=exit.x,y=exit.y;
  const col=r.lives<6?'#ff381c':'#25eaff';
  glow(c,x,y,122,col,.65+sin(t*5)*.14);
  c.save();c.translate(x,y);c.scale(.53,1);
  for(let i=0;i<3;i++){
    const f=(t*.67+i/3)%1;
    c.globalAlpha=(1-f)*.82;
    arc(c,0,0,45+f*72,col,5,PI*.58,PI*.84);
  }
  c.restore();
  if(r.phase!=='build')return;
  const ambushDist=r.frontier?.ambush?.dist??-1;
  for(let i=1;i<route.length;i++){
    const a=route[i-1],b=route[i],d=b.dist-a.dist;
    for(let s=(t*83+5300-a.dist)%185;s<d;s+=185){
      const along=a.dist+s;
      if(along<145||along>route[route.length-1].dist-76)continue;
      const flank=ambushDist>=0&&along>=ambushDist;
      c.save();c.translate(a.x+(b.x-a.x)*s/d,a.y+(b.y-a.y)*s/d);
      c.rotate(Math.atan2(b.y-a.y,b.x-a.x));
      for(let j=0;j<2;j++){
        const x=-13+13*j;
        c.beginPath();c.moveTo(x,-12);c.lineTo(x+11,0);c.lineTo(x,12);
        c.strokeStyle=flank?'#3a0e4eb8':ice?'#0f2f50b3':'#651e0aaa';c.lineWidth=9;c.stroke();
        c.strokeStyle=flank?'#f4a6ffd8':ice?'#bef7ffb5':'#fff4c6ab';c.lineWidth=3.5;c.stroke();
      }
      c.restore();
    }
  }
}
function drawScar(c:Brush,s:Scar,clock:number){
  const fade=clamp(s.left/1.6)*clamp((s.duration-s.left)/.35);
  const pulse=.5+.5*sin(clock*5.5+s.seed);
  c.save();
  c.globalAlpha*=fade;
  c.translate(s.x,s.y);
  if(s.kind==='fault'){
    // Molten seismic fissure torn open by The Warden!
    glow(c,0,0,s.radius*1.3,'#ff4a12',.52+.2*pulse,.64);
    c.scale(1,.62);
    for(let i=0;i<5;i++){
      const a=s.seed*.7+i*TAU/5;
      const len=s.radius*(.62+.35*noise(s.seed+i));
      const mx=cos(a+.15)*len*.5,my=sin(a+.15)*len*.5;
      const ex=cos(a)*len,ey=sin(a)*len;
      c.beginPath();c.moveTo(0,0);c.lineTo(mx,my);c.lineTo(ex,ey);
      c.strokeStyle='#1f060a';c.lineWidth=14;c.stroke();
      c.strokeStyle='#ff480d';c.lineWidth=6;c.stroke();
      c.strokeStyle='#ffdf78';c.lineWidth=2.4;c.stroke();
    }
    oval(c,0,0,22,22,'#24060c');
    oval(c,0,0,12,12,'#ffaa30');
  }else if(s.kind==='rift'){
    // Necromantic Bone Rift torn open by Ossuary Rex or Malachar!
    c.scale(1,.62);
    glow(c,0,0,s.radius*1.35,'#cc1c44',.58+.18*pulse);
    oval(c,0,0,s.radius*.55,s.radius*.55,'#190311d8');
    arc(c,0,0,s.radius*.78,'#ff4c58',4,clock*1.4,TAU);
    c.rotate(clock*1.1);
    c.beginPath();
    for(let i=0;i<=5;i++){
      const a=((i*2)%5)*TAU/5;
      const px=cos(a)*s.radius*.72,py=sin(a)*s.radius*.72;
      if(!i)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.strokeStyle='#ffb946';c.lineWidth=3.2;c.stroke();
    const hash=Math.floor(clock*14)+s.seed;
    lightning(c,-36,0,36,0,hash,2.6,'#ff5568');
  }else{
    // Smoldering volcanic crater from Orbital Strike, Mines, or Malachar!
    cell(c,Cell.Pit,0,0,s.radius*2.05,s.seed*.4,.86,.8);
    glow(c,0,0,s.radius*.95,'#ff4b0e',.35+.18*pulse,.65);
  }
  c.restore();
}

function effects(c:Brush,f:Fx){
  const t=f.duration-f.left,u=t/f.duration,fade=clamp((1-u)*2);
  const {x,y,color}=f,size=f.size??80;
  c.save();c.globalAlpha=fade;
  if(f.type==='text'){
    const top=Math.max(34,y-74-u*70);
    c.font="900 35px 'Barlow Condensed',sans-serif";c.textAlign='center';
    c.lineWidth=7;c.strokeStyle='#200b0a';c.fillStyle=color;
    c.strokeText(f.text!,x,top);c.fillText(f.text!,x,top);
  }else if(f.type==='mine'){
    detonate(c,x,y,t,f.seed,MINE_RADIUS/150);
  }else if(f.type==='rune'){
    // Rotating demonic summoning pentagram shockwave burst!
    const rad=size*(.35+.65*ease(u));
    c.save();c.translate(x,y);c.scale(1,.62);c.rotate(u*1.7);
    glow(c,0,0,rad*1.4,color,.72*fade);
    arc(c,0,0,rad,color,5*fade);
    arc(c,0,0,rad*.82,'#fff2c4',2.5*fade);
    c.beginPath();
    for(let i=0;i<=5;i++){
      const a=((i*2)%5)*TAU/5-PI/2;
      const px=cos(a)*rad*.82,py=sin(a)*rad*.82;
      if(!i)c.moveTo(px,py);else c.lineTo(px,py);
    }
    c.strokeStyle=color;c.lineWidth=3.5*fade;c.stroke();
    c.restore();
    shower(c,x,y,t,f.seed,color,16,250,-PI*.5,2.9);
  }else if(f.type==='strike'){
    const w=47*clamp(1.7-t*3.7);
    if(w>0){
      streak(c,x,-15,x,y,'#fc310468',w*4);
      streak(c,x,-15,x,y,'#ff770a',w*2.4);
      streak(c,x,-15,x,y,'#fffac9',w*1.44);
      for(let i=0;i<6;i++){
        const dy=y-((t*1350+i*140)%(y+20));
        arc(c,x,dy,w*1.72,'#ffff8b',4,0,TAU,.25);
      }
    }
    arc(c,x,y,size*ease(t*2),'#ffe081',8*fade);
    detonate(c,x,y,t,f.seed,1.82);
  }else{
    const spawn=f.type==='spawn',breach=f.type==='breach';
    const radius=size*ease(u);
    glow(c,x,y-32,size*1.27,color,fade*.7);
    arc(c,x,y,radius,color,5*fade,0,TAU,spawn||breach?.8:.58);
    if(breach)detonate(c,x,y,t,f.seed);
    else if(spawn)cell(c,Cell.Smoke,x,y-35-36*u,size*1.4,0,.73*fade);
    else{
      for(let i=0;i<8;i++){
        const dx=cos(i*TAU/8)*size*.58;
        const top=y+sin(i*TAU/8)*23-u*139;
        streak(c,x+dx,top,x+dx,top+30,color,4*fade);
        gleam(c,x+dx,top,14*fade,'#fff');
      }
      shower(c,x,y,t,f.seed,color,13,204,-PI*.5,2.6);
    }
  }
  c.restore();
}
function drawDrumLinks(c:Brush,r:Run,active:number,kind:number){
  const t=r.time;
  const selected=r.tower(active);
  const drawBeam=(ax:number,ay:number,bx:number,by:number,strong:boolean,preview=false)=>{
    c.save();
    c.strokeStyle=preview?'#ffda5c88':strong?'#ffe278cc':'#ffbe385a';
    c.lineWidth=preview?2.6:strong?3.6:2.1;
    if(preview)c.setLineDash([8,7]);
    const mx=(ax+bx)*.5, my=(ay+by)*.5-22;
    c.beginPath();c.moveTo(ax,ay-14);c.quadraticCurveTo(mx,my,bx,by-14);c.stroke();
    c.setLineDash([]);
    if(!preview){
      const u=(t*(strong?1.5:0.85))%1;
      const iu=1-u;
      const px=iu*iu*ax+2*iu*u*mx+u*u*bx;
      const py=iu*iu*(ay-14)+2*iu*u*my+u*u*(by-14);
      glow(c,px,py,strong?18:11,'#ffd84c',strong?.75:.45);
      oval(c,px,py,strong?4.2:2.8,strong?4.2:2.8,'#fff8cc');
    }
    c.restore();
  };
  for(const d of r.towers){
    if(d.kind!==18)continue;
    const rad=stats(d).range;
    for(const ally of r.towers){
      if(ally===d)continue;
      if(Math.hypot(ally.x-d.x,ally.y-d.y)<=rad){
        const strong=selected===d||selected===ally;
        drawBeam(d.x,d.y,ally.x,ally.y,strong,false);
      }
    }
  }
  if(active>=0&&!r.tower(active)&&kind===18){
    const pad=r.pads[active];
    if(pad){
      const rad=guns[18].range;
      for(const ally of r.towers){
        if(Math.hypot(ally.x-pad.x,ally.y-pad.y)<=rad){
          drawBeam(pad.x,pad.y,ally.x,ally.y,true,true);
        }
      }
    }
  }
}

function drawDynamicLights(c:Brush,r:Run,stage:Stage,clock:number){
  c.save();
  c.globalCompositeOperation='lighter';
  for(const l of stage.lights(clock)){
    glow(c,l.x,l.y,l.r,l.color,l.alpha,.62);
  }
  for(const t of r.towers){
    if(t.kind===18)glow(c,t.x,t.y,stats(t).range*.72,'#ffb830',.08+.04*sin(clock*5+t.pad),.6);
  }
  c.restore();
}

const carnageCache=new WeakMap<Brush,CanvasGradient>();

function pads(c:Brush,r:Run,art:Art,focus:Focus){
  const active=focus.target?-1:focus.pad!==-1?focus.pad:focus.hover;
  const kind=focus.gun>=0?focus.gun:focus.pad>=0?focus.preview??-1:-1;
  if(r.plan)network(c,r,focus);
  if(active!==-1)rangeOverlay(c,r,active,kind);
  drawDrumLinks(c,r,active,kind);
  const boardScale=r.plan?.grid.padScale??1;
  for(let i=0;i<r.pads.length;i++){
    const {x,y}=r.pads[i],chosen=i===active;
    const t=r.tower(i);
    if(t){
      const upgradable=!r.plan?.editing&&!r.frontier?.moving&&t.level<3&&r.money>=stats(t).price;
      drawTurret(c,t,art.guns[t.kind],r.time,art.stage.poses.get(t),chosen,r.boost>0,upgradable,boardScale);
      continue;
    }
    if(r.plan){
      if(chosen&&art.guns[kind]&&(r.frontier?r.frontier.canPlace(kind,i):r.plan.allows(i,kind))){
        const img=art.guns[kind];
        const sz=130*boardScale;
        if(img.naturalWidth){c.save();c.globalAlpha=.87;c.drawImage(img,x-sz/2,y-94*boardScale,sz,sz);c.restore()}
      }
      continue;
    }
    const ink=chosen?'#ffda46':focus.gun>=0?'#90fbff':'#fff6e3';
    oval(c,x+4,y+8,54,36,'#130c0c99');
    cell(c,Cell.Pad,x,y,115,0,1,.95);
    if(chosen||focus.gun>=0){
      glow(c,x,y,88,ink,.39+.12*sin(5*r.time),.83);
      arc(c,x,y,57,ink,4,0,TAU,.8);
    }
    if(chosen&&focus.gun>=0){
      const img=art.guns[focus.gun];
      if(img.naturalWidth){
        c.save();c.globalAlpha=.86;c.drawImage(img,x-65,y-95,130,130);c.restore();
      }
    }else{
      c.fillStyle=ink;
      c.fillRect(x-18,y-6,36,9);c.fillRect(x-4.5,y-20,9,37);
    }
  }
}
function target(c:Brush,{x,y}:Point,t:number){
  oval(c,x,y,203,203,'#ff511f35');
  arc(c,x,y,203,'#ffe479',5);
  arc(c,x,y,37,'#fff7c9',4);
  for(let i=0;i<4;i++){
    arc(c,x,y,184,'#ffefaf',7,t*2+i*PI*.5,.92);
    c.save();c.translate(x,y);c.rotate(i*PI*.5);
    streak(c,0,19,0,74,'#fffdeb',4);c.restore();
  }
}
export function paint(c:Brush,r:Run,art:Art,focus:Focus,opts:Options){
  c.clearRect(0,0,W,H);
  c.lineCap='round';c.lineJoin='round';
  const clock=r.time,stage=art.stage;
  if(r.plan&&art.scenery)drawField(c,r,art.scenery,art.frontier);
  drawGroundAtmosphere(c,r);
  for(const s of r.scars)drawScar(c,s,clock);
  for(const f of r.fires){
    const fade=Math.min(1,f.left*2);
    const rad=f.radius??105,col=f.color??'#ff3607';
    glow(c,f.x,f.y,rad*1.16,col,.75*fade);
    arc(c,f.x,f.y,rad,col,4,0,TAU,.6*fade);
    for(let i=0;i<16;i++){
      const phase=(clock*2+i*.37)%1;
      const x=f.x+Math.cos(i*2.4)*Math.sqrt(i)*(rad*.22),y=f.y+sin(i*2.4)*Math.sqrt(i)*(rad*.22);
      glow(c,x,y-phase*32,16+14*(1-phase),col,fade*(1-phase));
      streak(c,x,y-phase*22,x+sin(clock*9+i)*6,y-phase*41,'#ffdf60',5*fade*(1-phase));
    }
  }
  scenery(c,r,art);
  stage.ground(c,clock,opts.gore);
  art.frontier?.roadObjects(c,r,focus);
  pads(c,r,art,focus);
  stage.dying(e=>drawDemon(c,e,art.foes[e.kind],clock,opts.gore));
  for(const e of r.enemies)if(e.hp>0){
    const body=stage.visible(e);
    if(e.elite){
      const {x,y}=body;
      const ep=.5+.5*sin(clock*6.5+e.id);
      glow(c,x,y,88,'#ffb118',.54+.18*ep);
      arc(c,x,y,52+ep*5,'#ffd65b',4,clock*3,TAU*.78,.62);
      arc(c,x,y,62,'#ff6e24aa',2.5,-clock*2.2,TAU*.66,.62);
      // Rising gold-crimson embers around elite champion.
      for(let i=0;i<4;i++){
        const u=(clock*1.3+i*.25+e.id*.17)%1;
        const ex=x+cos(i*1.9+clock*3)*34;
        const ey=y-10-u*96;
        oval(c,ex,ey,3*(1-u),4.5*(1-u),i%2?'#ffd85c':'#ff5a22');
      }
      // Floating horned crown chevron above the HP bar.
      const cy=y-102+sin(clock*5+e.id)*3;
      c.save();
      c.beginPath();
      c.moveTo(x-16,cy+6);c.lineTo(x-20,cy-9);c.lineTo(x-8,cy-1);
      c.lineTo(x,cy-13);c.lineTo(x+8,cy-1);c.lineTo(x+20,cy-9);c.lineTo(x+16,cy+6);
      c.closePath();
      c.fillStyle='#ffcf42';c.strokeStyle='#2b0d10';c.lineWidth=3.5;
      c.fill();c.stroke();
      c.restore();
    }
    drawDemon(c,body,art.foes[e.kind],clock,opts.gore);
  }
  for(const f of r.effects)if(f.type!=='text')effects(c,f);
  stage.air(c,clock,opts.gore);
  art.frontier?.airdrop(c,r);
  art.frontier?.drawDivineLight(c,r);
  drawDynamicLights(c,r,stage,clock);
  drawAirAtmosphere(c,r,stage.impactFlash,opts);
  // Subtle crimson carnage edge pulse during intense demonic slaughter!
  if(opts.gore&&r.carnage>.18){
    const alpha=clamp((r.carnage-.18)*.26,0,.22);
    let g=carnageCache.get(c);
    if(!g){
      g=c.createRadialGradient(W*.5,H*.5,H*.36,W*.5,H*.5,W*.62);
      g.addColorStop(0,'rgba(180,10,20,0)');
      g.addColorStop(1,'rgba(205,12,24,1)');
      carnageCache.set(c,g);
    }
    c.save();
    c.globalAlpha=alpha;
    c.fillStyle=g;
    c.fillRect(0,0,W,H);
    c.restore();
  }
  stage.overlay(c,clock);
  for(const f of r.effects)if(f.type==='text')effects(c,f);
  if(focus.target&&focus.aim)target(c,focus.aim,clock);
}

import {guns, type Point} from './data';
import {arc,cell,Cell,clamp,gleam,glow,lightning,noise,oval,streak,TAU,type Brush} from './ink';
import type {Tower} from './sim';

// All the artwork is 300 x 300. Each silhouette has its own cut around the
// bearing so the rotating upper assembly can kick independently of the plinth.
type Rig = {pivot:number;port:[number,number];seam:string;pitch:number;recoil:number};
const rigs:Rig[]=[
 {pivot:160,port:[36,82],seam:'M0 160L90 158 133 175 155 182 252 172 300 195',pitch:.32,recoil:9},
 {pivot:169,port:[36,72],seam:'M0 170L95 162 143 193 208 181 250 174 300 181',pitch:.42,recoil:6},
 {pivot:167,port:[46,63],seam:'M0 162L79 158 143 190 167 201 215 194 265 168 300 160',pitch:.62,recoil:24},
 {pivot:169,port:[149,46],seam:'M0 123L76 141 124 174 251 135 300 142',pitch:0,recoil:0},
 {pivot:158,port:[87,95],seam:'M0 161L95 160 169 180 246 168 300 211',pitch:.34,recoil:5},
 {pivot:155,port:[16,61],seam:'M0 164L95 150 161 177 202 182 262 150 300 149',pitch:.29,recoil:28},
 {pivot:153,port:[28,76],seam:'M0 134L97 158 153 159 218 164 262 178 300 163',pitch:.28,recoil:11},
 {pivot:160,port:[86,103],seam:'M0 208L80 199 153 174 222 164 300 178',pitch:.24,recoil:0},
 {pivot:167,port:[40,68],seam:'M0 182L68 178 122 189 155 188 239 167 300 178',pitch:.38,recoil:14},
 {pivot:164,port:[122,101],seam:'M0 201L83 189 159 170 244 169 300 184',pitch:.13,recoil:8},
 {pivot:162,port:[78,104],seam:'M0 207L101 205 155 201 240 194 300 175',pitch:0,recoil:0},
 {pivot:160,port:[21,49],seam:'M0 180L84 160 164 188 212 186 267 157 300 169',pitch:.23,recoil:13},
 {pivot:194,port:[38,26],seam:'M0 193L95 191 133 212 201 212 244 194 300 185',pitch:.72,recoil:12},
 {pivot:168,port:[47,70],seam:'M0 193L104 173 166 195 230 190 300 186',pitch:.54,recoil:26},
 {pivot:198,port:[58,92],seam:'M0 196L92 192 150 206 218 194 300 198',pitch:.22,recoil:6},
 {pivot:192,port:[28,84],seam:'M0 190L90 188 150 200 220 188 300 194',pitch:.25,recoil:18},
 {pivot:192,port:[92,98],seam:'M0 194L88 190 150 208 220 192 300 198',pitch:.45,recoil:12},
 {pivot:192,port:[42,126],seam:'M0 190L90 188 150 204 220 188 300 192',pitch:.12,recoil:8},
 {pivot:196,port:[98,118],seam:'M0 198L92 196 150 206 218 194 300 198',pitch:0,recoil:0},
 {pivot:194,port:[72,118],seam:'M0 194L92 192 150 208 224 190 300 194',pitch:0,recoil:2}
];

// Cache only the cutting paths. Drawing both pieces from the original WebP
// keeps them visible even when a browser discards a canvas backing store.
const masks=new Map<number,Path2D[]>();
function drawPart(c:Brush,img:HTMLImageElement,k:number,head:boolean){
  let pair=masks.get(k);
  if(!pair){
    pair=[300,0].map(bottom=>new Path2D(rigs[k].seam+' L300 '+bottom+'H0Z'));
    if(k===4)pair.push(new Path2D('M91 0H300V300H0V145L87 120L99 98L86 70Z'));
    if(k===3)pair.push(new Path2D('M75 71H120V0H177V75H217L300 102V300H0V127Z'));
    masks.set(k,pair);
  }
  c.save();
  c.clip(pair[Number(head)]);
  if(head&&pair[2])c.clip(pair[2]);
  c.drawImage(img,0,0,300,300);
  c.restore();
}
export type Pose={face:number;angle:number;at:number;seed:number};
export const idle:Pose={face:1,angle:0,at:-100,seed:0};
export const rigScale=(level:number,boardScale=1)=>((122+level*8)/300)*boardScale;
export function aim(t:Tower,target:Point,time:number,seed:number):Pose{
  const dx=target.x-t.x,dy=target.y-(t.y-24);
  const flat=t.kind===3||t.kind===10||t.kind===18||t.kind===19;
  let angle=flat?0:-Math.atan2(dy,Math.abs(dx))-rigs[t.kind].pitch;
  if(t.kind===2)angle=clamp(angle+.54,-.24,.7);
  else if(t.kind===8)angle=clamp(angle+.37,-.28,.78);
  else angle=clamp(angle,-1.44,.96);
  return {face:flat?1:dx<=0?1:-1,angle,at:time,seed};
}
const pods=[[50,29],[19,67],[8,117],[73,128]];
export function emitter(t:Tower,pose:Pose,port=0,boardScale=1){
  const rig=rigs[t.kind];
  const [ax,ay]=t.kind===12&&(port+pose.seed)%2?[22,74]:t.kind===11&&port?[19,116]:t.kind===19&&port%2?[118,144]:t.kind===8?pods[port%4]:rig.port;
  const x=ax-150,y=ay-rig.pivot,scale=rigScale(t.level,boardScale);
  const cs=Math.cos(pose.angle),sn=Math.sin(pose.angle);
  return {x:t.x+pose.face*(x*cs-y*sn)*scale,y:t.y-24+(x*sn+y*cs)*scale};
}
function mechanisms(c:Brush,t:Tower,pose:Pose,time:number,kick:number){
  const k=t.kind;
  const [x,y]=rigs[k].port;
  const color=guns[k].color;
  const active=clamp(1-(time-pose.at)*2.8);
  const pulse=.5+.5*Math.sin(4*time+t.pad);
  if(k===0){
    // Animate the individual chambers around the hub.
    c.save();c.translate(x,y);c.rotate(.28);c.scale(.63,1);
    oval(c,0,0,49,49,'#171415');arc(c,0,0,46,'#e3b274',5);
    for(let i=0;i<7;i++){
      const a=TAU*i/7+pose.seed*.53+kick*1.3;
      const aX=32*Math.cos(a),aY=32*Math.sin(a);
      oval(c,aX,aY,12,12,'#746656');oval(c,aX,aY,9,9,'#140d0b');
      if(i===0||i===3)glow(c,aX,aY,27,'#ff9e27',.33+active);
    }
    oval(c,0,0,14,14,'#ac6635');oval(c,0,0,10,10,'#2c1c19');c.restore();
  }else if(k===1){
    for(let i=0;i<4;i++){
      const u=(i*.27+time*.65)%1;
      gleam(c,x+44*Math.sin(i*11),y+20-u*75,12*Math.sin(u*Math.PI),'#eeffff',u);
    }
  }else if(k===2){
    oval(c,x,y,17+kick*11,31+kick*13,'#ff8c074b',.5);
    glow(c,x,y,58,color,.22+pulse*.14+kick);
  }else if(k===3){
    const hash=Math.floor(time*13);
    for(let i=0;i<3;i++){
      const a=Math.PI*(i*.82+.12*Math.sin(time*5)),len=60+noise(hash+i)*58;
      lightning(c,x,y,x+Math.cos(a)*len,y+Math.sin(a)*len*.48,hash+i,4+active*4,'#ae27f8');
    }
    gleam(c,x,y,18+12*pulse,'#fff4ff',time);
  }else if(k===4){
    const fire=48+10*Math.sin(time*34);
    cell(c,Cell.Flame,x-16,y-7,fire,.42,1,1.35);
  }else if(k===5){
    const f=(time*1.7)%1;
    gleam(c,154-f*112,103-f*32,20*(1-f),'#9bf9ff',.27);
  }else if(k===6){
    const f=(time*.83)%1;
    oval(c,x-10,y+32+52*f**4,9-4*f,12,'#9fc90c');
    oval(c,x-12,y+29+52*f**4,3,5,'#eaff84');
  }else if(k===7||k===9){
    const r=(k===9?63:31)+pulse*7;
    arc(c,x,y,r,'#fffdfecc',3,time*3,1.8,1);
    arc(c,x,y,r+4,'#ffebe8b0',4,time*3+Math.PI,1.6,1);
    gleam(c,x,y,15+pulse*17+active*26,'#fff3fc',time*.7);
  }else if(k===8){
    for(let i=0;i<4;i++){
      const [px,py]=pods[i];
      glow(c,px+18,py+3,29,'#ff3c18',.16+.42*Number(i===Math.floor(time*6)%4));
    }
  }else if(k===12){
    const a=time*4;
    streak(c,217,51,217+29*Math.cos(a),51+27*Math.sin(a),'#9fffff',4);
    glow(c,217,51,41,'#31bfff',.35+pulse*.38);
    glow(c,22,74,38,color,.24+active*.63);
  }else if(k===13){
    for(let i=-1;i<=1;i++)glow(c,51-i*8,68+i*22,31,'#ff740a',.3+kick*.7);
  }else if(k===10){
    c.save();c.translate(x,y);c.rotate(.3);c.scale(.76,1);
    cell(c,Cell.Blade,0,0,204,time*6+(1-active)**2*7);
    oval(c,0,0,32,32,'#271b1b');oval(c,0,0,21,21,'#918c8d');oval(c,0,-4,12,11,'#443329');
    c.restore();
  }else if(k===14){
    // Sunlance: pulsing solar crystal core + celestial halo glint.
    const r=22+pulse*9+active*16;
    glow(c,128,118,64+active*40,'#ffdf4a',.45+pulse*.25+active*.4);
    gleam(c,58,92,16+active*30,'#fff8c4',time*1.8);
    arc(c,128,118,r,'#fff4b0',3,time*3,2.2);
  }else if(k===15){
    // Harpoon: steel gleam on spear tip & tension glint on winch drum.
    gleam(c,28,84,11+active*22,'#ffe1b8',-.4);
    glow(c,168,170,22,'#d88a4a',.25+active*.45);
  }else if(k===16){
    // Magma Vat: bubbling glowing slag glow over crucible lip.
    const heat=1+.18*Math.sin(time*12);
    glow(c,92,98,62*heat,'#ff5412',.52+pulse*.2+active*.35);
    oval(c,92,98,22*heat,11*heat,'#ffd24a88');
  }else if(k===17){
    // Prism Disc: spinning cyan-white glaive shimmer inside magnetic rails.
    const s=18+pulse*5+active*14;
    glow(c,42,126,48+active*26,'#44ccff',.4+pulse*.22+active*.4);
    gleam(c,42,126,s,'#d6ffff',time*8);
  }else if(k===18){
    // War Drum: radiating amber acoustic rings across the dish.
    for(let i=0;i<2;i++){
      const u=(time*1.4+i*.5)%1;
      arc(c,92,118,18+u*44,'#ffc442',3*(1-u),Math.PI*.6,Math.PI*.8);
    }
    glow(c,98,118,46,'#ffaa22',.35+pulse*.25+active*.4);
  }else if(k===19){
    // Valkyrie Bay: pulsing magenta runway beacons & orbiting micro-drone blink.
    const blink=.5+.5*Math.sin(time*9);
    for(const [rx,ry] of [[52,134],[118,150]]){
      glow(c,rx,ry,26,'#ff4a80',.25+.45*blink);
      oval(c,rx,ry,4,4,'#ffd0e2');
    }
    gleam(c,210,72,11*blink,'#8efaff',time*4);
  }else{
    glow(c,20,116,39,'#29fff5',.2+pulse*.32+kick);
  }
  // Level 2+ branch hardware accents (Heavy amber / Rapid cyan charge strips)
  if(t.level>=2){
    const branchCol=t.level===3?(t.evolution===2?'#6af5ff':'#ffca48'):t.path===1?'#ff9e2b':t.path===2?'#52ebff':color;
    glow(c,x,y,26+t.level*6,branchCol,.24+.14*pulse);
    arc(c,x,y,34+t.level*4,branchCol,2.8,time*(t.path===2?-3.4:2.4),1.4);
  }
  // Level 3 apex weapon-specific visual evolutions
  if(t.level===3){
    if(k===14){
      // Sunlance: orbiting golden solar prisms + radiant crown ring
      arc(c,150,118,84,'#ffe46b',3.4,-time*2.2,TAU*.82);
      for(let i=0;i<3;i++){
        const a=time*2.4+i*TAU/3;
        const px=150+Math.cos(a)*84,py=118+Math.sin(a)*58;
        c.fillStyle='#fff6b8';
        c.beginPath();c.moveTo(px,py-11);c.lineTo(px+8,py);c.lineTo(px,py+11);c.lineTo(px-8,py);c.closePath();c.fill();
        glow(c,px,py,22,'#ffdf42',.55);
      }
    }else if(k===3||k===17){
      // Arc coil & Prism Disc: crackling apex lightning/crystal halo
      const hash=Math.floor(time*16)+t.pad*11;
      for(let i=0;i<2;i++){
        const a=time*3.2+i*Math.PI;
        const ax=150+Math.cos(a)*76,ay=122+Math.sin(a)*46;
        const bx=150+Math.cos(a+.9)*76,by=122+Math.sin(a+.9)*46;
        lightning(c,ax,ay,bx,by,hash+i,3.4,k===3?'#e496ff':'#86f6ff');
      }
    }else if(k===18){
      // War Drum: twin counter-rotating golden resonance rings with pulse ticks
      for(let dir of [-1,1]){
        arc(c,150,136,78+(dir>0?12:0),'#ffca44',3.2,time*2.4*dir,TAU*.72);
      }
    }else if(k===2||k===5||k===8||k===13||k===15||k===16){
      // Heavy ordnance: glowing thermal vents & overcharged muzzle ring
      arc(c,x,y,24+pulse*5,t.evolution===2?'#7cf8ff':'#ffae36',3.2,time*3,TAU);
      glow(c,x,y,42,t.evolution===2?'#4eeeff':'#ff7818',.34+.18*pulse);
    }
  }
  if(k!==10&&k!==8)glow(c,x,y,48+kick*39,color,.19+.21*pulse+active*.32);
}

function drawDrones(c:Brush,x:number,y:number,size:number,level:number,time:number,seed:number){
  const count=level>=3?3:2;
  for(let i=0;i<count;i++){
    const a=time*(i===2?3.1:2.2)+seed*0.7+i*(TAU/count);
    const rx=size*(i===2?1.28:1.05);
    const ry=size*(i===2?.58:.48);
    const dx=x+Math.cos(a)*rx;
    const dy=y-42+Math.sin(a)*ry+Math.sin(time*6+i*2)*4;
    const tx=x+Math.cos(a-.22)*rx;
    const ty=y-42+Math.sin(a-.22)*ry+Math.sin(time*6+i*2)*4;
    const ace=i===2;
    const col=ace?'#ffda58':'#ff548c';
    streak(c,tx,ty,dx,dy,col+'aa',3.2);
    c.save();
    c.translate(dx,dy);
    c.rotate(Math.atan2(dy-ty,dx-tx));
    glow(c,0,0,14,col,.52);
    c.fillStyle='#1d1118';
    c.strokeStyle=col;
    c.lineWidth=1.8;
    c.beginPath();
    c.moveTo(9,0);c.lineTo(-5,-6);c.lineTo(-2,0);c.lineTo(-5,6);c.closePath();
    c.fill();c.stroke();
    oval(c,-3,0,2.2,2.2,'#fff3cf');
    c.restore();
  }
}
export function drawTurret(c:Brush,t:Tower,img:HTMLImageElement,time:number,pose=idle,chosen=false,boost=false,canUpgrade=false,boardScale=1){
  if(!img.naturalWidth)return;
  const {x,y,kind:k,level}=t,col=guns[k].color;
  const scale=rigScale(level,boardScale),rig=rigs[k],step=time-pose.at;
  const kick=Math.max(0,1-step/.19)**2;
  const size=scale*150;
  c.save();
  // War Drum tactical aura buff ring on energized allied turrets!
  if((t.auraTimer??0)>0){
    const ap=.5+.5*Math.sin(time*7+t.pad);
    glow(c,x,y+5,size*1.45,'#ffba30',.24+.14*ap,.58);
    arc(c,x,y+5,size+10,'#ffd968',2.8,time*2.2,TAU*.72,.58);
  }
  // Directional sunlight ground shadow matching upper-left comic key light.
  oval(c,x+11,y+11,size*1.12,size*.49,'#100810a6',.08);
  // Recoil base dust puff on heavy ordnance turrets.
  if(rig.recoil>=12&&kick>.1){
    const puff=1-kick;
    for(const side of [-1,1]){
      cell(c,Cell.Dust,x+side*(26+puff*34),y+14+puff*6,34+puff*28,side*puff,.58*kick);
    }
  }
  // Tier visual evolution: Heavy (molten amber), Rapid (electric cyan), Level 3 (Apex halo + orbiting motes)
  if(level>=2&&!chosen&&!boost){
    const tierCol=level===3?(t.evolution===2?'#52f2ff':'#ffba3a'):t.path===1?'#ff9e2b':t.path===2?'#52ebff':col;
    glow(c,x,y+4,size*(level===3?1.62:1.22),tierCol,level===3?.46:.22,.56);
    arc(c,x,y+5,size+(level===3?8:4),tierCol,level===3?3.4:2,0,TAU,.56);
    if(level===3){
      arc(c,x,y+5,size+14,tierCol+'99',2,0,TAU,.56);
      for(let i=0;i<6;i++)arc(c,x,y+5,size+15,tierCol,3.5,time*1.6+i*TAU/6,.42,.56);
      // Four rising geometric energy motes orbiting the apex plinth.
      for(let i=0;i<4;i++){
        const a=time*1.9+i*Math.PI*.5;
        const u=(time*.9+i*.25)%1;
        const mx=x+Math.cos(a)*(size+10);
        const my=y+6+Math.sin(a)*(size+10)*.52-u*42;
        oval(c,mx,my,3.8*(1-u*.3),3.8*(1-u*.3),tierCol);
        gleam(c,mx,my,7*(1-u*.5),'#ffffff',a);
      }
    }else if(t.path===2){
      for(let i=0;i<2;i++)arc(c,x,y+5,size+10,'#7ff7ff',2.5,-time*2.6+i*Math.PI,.8,.56);
    }
  }
  if(chosen||boost){
    const rim=boost?'#ffb52a':'#c6fcff';
    glow(c,x,y+2,size*1.68,rim,.48,.57);
    arc(c,x,y+5,size+7,rim,3.5,0,TAU,.56);
    for(let i=0;i<5;i++)
      arc(c,x,y+5,size+15,rim,5,time*2+i*TAU/5,.6,.54);
  }
  if(t.linkedPair){
    // Fire-control grid link halo between frontline anchor and rear artillery.
    arc(c,x,y+6,size+2,'#ffd15477',2,time*.9,1.2,.56);
  }
  c.translate(x,y-24);
  c.scale(scale*pose.face,scale);
  c.translate(-150,-rig.pivot);
  oval(c,153,rig.pivot,78,40,'#1b1518');
  oval(c,153,rig.pivot,64,35,'#514544');
  oval(c,153,rig.pivot,57,26,'#17151b');
  drawPart(c,img,k,false);
  c.translate(150,rig.pivot);
  c.rotate(pose.angle);
  c.translate(-150+kick*rig.recoil,-rig.pivot+kick*rig.recoil*.32);
  drawPart(c,img,k,true);
  mechanisms(c,t,pose,time,kick);
  // Hot muzzle afterglow gleam when the barrel just discharged.
  if(t.flash>0||step<.25){
    const [px,py]=rig.port;
    const heatAlpha=Math.max(t.flash>0?clamp(t.flash*5):0,clamp((.25-step)*2.8));
    gleam(c,px,py,22*heatAlpha,k===1||k===5||k===11||k===12?'#c6fbff':'#ffcf70',time*6);
  }
  c.restore();

  // Live patrolling Valkyrie hunter drones orbiting the launch bay!
  if(k===19)drawDrones(c,x,y,size,level,time,t.pad);

  // Boss Seismic EMP disruption cage & reboot progress ring.
  if(t.stun&&t.stun>0){
    const hash=Math.floor(time*22)+t.pad*17;
    c.save();
    glow(c,x,y-14,size*1.25,'#ff6920',.45+.2*Math.sin(time*18));
    for(let i=0;i<3;i++){
      const a=noise(hash+i)*TAU,b=a+2.1;
      lightning(c,x+Math.cos(a)*34,y-16+Math.sin(a)*28,x+Math.cos(b)*34,y-16+Math.sin(b)*28,hash+i,3,'#ff8c2c');
    }
    const frac=clamp(t.stun/1.35);
    arc(c,x,y-18,38,'#1b0b0fcc',7);
    arc(c,x,y-18,38,'#ffb240',4,-Math.PI/2,TAU*frac);
    c.restore();
  }

  // Chevrons replace the old loose dots. The trim shows the upgrade path.
  const badge=t.path===1?'#ffad3c':t.path===2?'#62e5ff':col;
  const w=level*19+9;
  c.save();c.translate(x,y+29);
  c.fillStyle='#151214';c.strokeStyle='#07090b';c.lineWidth=3;
  c.beginPath();c.moveTo(-w/2-4,-9);c.lineTo(w/2+4,-9);c.lineTo(w/2-2,10);
  c.lineTo(-w/2+2,10);c.closePath();c.fill();c.stroke();
  for(let j=0;j<level;j++){
    const dx=(j-(level-1)*.5)*18;
    streak(c,dx-6,3,dx,-3,badge,5);streak(c,dx,-3,dx+6,3,badge,5);
  }
  // Subtle pulsing gold promotion pip when the player can afford an upgrade!
  if(canUpgrade&&level<3){
    const bob=Math.sin(time*6.5)*2.5;
    const ux=w/2+12,uy=-1+bob;
    oval(c,ux,uy,10,10,'#1b120c');
    arc(c,ux,uy,10,'#ffd24c',2.4);
    streak(c,ux-4,uy+2,ux,uy-3,'#ffe98c',3);
    streak(c,ux,uy-3,ux+4,uy+2,'#ffe98c',3);
  }
  c.restore();
}

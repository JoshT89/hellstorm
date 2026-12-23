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
 {pivot:168,port:[47,70],seam:'M0 193L104 173 166 195 230 190 300 186',pitch:.54,recoil:26}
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
export const rigScale=(level:number)=>(122+level*8)/300;
export function aim(t:Tower,target:Point,time:number,seed:number):Pose{
  const dx=target.x-t.x,dy=target.y-(t.y-24);
  const flat=t.kind===3||t.kind===10;
  let angle=flat?0:-Math.atan2(dy,Math.abs(dx))-rigs[t.kind].pitch;
  if(t.kind===2)angle=clamp(angle+.54,-.24,.7);
  else if(t.kind===8)angle=clamp(angle+.37,-.28,.78);
  else angle=clamp(angle,-1.44,.96);
  return {face:flat?1:dx<=0?1:-1,angle,at:time,seed};
}
const pods=[[50,29],[19,67],[8,117],[73,128]];
export function emitter(t:Tower,pose:Pose,port=0){
  const rig=rigs[t.kind];
  const [ax,ay]=t.kind===12&&(port+pose.seed)%2?[22,74]:t.kind===11&&port?[19,116]:t.kind===8?pods[port%4]:rig.port;
  const x=ax-150,y=ay-rig.pivot,scale=rigScale(t.level);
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
  }else{
    glow(c,20,116,39,'#29fff5',.2+pulse*.32+kick);
  }
  if(k!==10&&k!==8)glow(c,x,y,48+kick*39,color,.19+.21*pulse+active*.32);
}
export function drawTurret(c:Brush,t:Tower,img:HTMLImageElement,time:number,pose=idle,chosen=false,boost=false,canUpgrade=false){
  if(!img.naturalWidth)return;
  const {x,y,kind:k,level}=t,col=guns[k].color;
  const scale=rigScale(level),rig=rigs[k],step=time-pose.at;
  const kick=Math.max(0,1-step/.19)**2;
  const size=scale*150;
  c.save();
  oval(c,x+6,y+8,size*1.04,size*.46,'#100810aa');
  // Tier visual evolution: Heavy (molten amber), Rapid (electric cyan), Level 3 (Overclock halo)
  if(level>=2&&!chosen&&!boost){
    const tierCol=t.path===1?'#ff9e2b':t.path===2?'#52ebff':col;
    glow(c,x,y+4,size*(level===3?1.55:1.22),tierCol,level===3?.42:.22,.56);
    arc(c,x,y+5,size+(level===3?8:4),tierCol,level===3?3.2:2,0,TAU,.56);
    if(level===3){
      for(let i=0;i<6;i++)arc(c,x,y+5,size+14,tierCol,3.5,time*1.6+i*TAU/6,.42,.56);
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
  c.restore();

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

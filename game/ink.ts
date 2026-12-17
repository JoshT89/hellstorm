// Small rendering primitives in the coordinate space of the painted maps.
export type Brush = CanvasRenderingContext2D;
export const TAU = Math.PI*2;
export const clamp=(n:number,lo=0,hi=1)=>Math.min(hi,Math.max(lo,n));
export const ease=(t:number)=>1-(1-clamp(t))**3;
export const lerp=(a:number,b:number,t:number)=>a+(b-a)*t;
export const noise=(seed:number)=>{
  let a=Math.imul(seed^(seed>>>16),0x7feb352d);
  a=Math.imul(a^(a>>>15),0x846ca68b);
  return ((a^(a>>>16))>>>0)/4294967296;
};

export enum Cell {
  Star, Shock, Boom, Ash, Meteor, Flame, Shard, Glacier, Acid, Singularity, Blade, Rocket,
  Pad, Pit, Gate, Flag, Flash, Sparks, Plasma, Bolt, Dust, Smoke, Vapour, Slime
}

let atlas:HTMLImageElement|undefined;
export function loadImage(src:string){
  const image=new Image();
  image.src="/"+src+".webp";
  return image;
}
export function warmAtlas(){
  if(!atlas)atlas=loadImage('fx');
  return atlas;
}

export function cell(c:Brush, tile:Cell, x:number, y:number, size:number, angle=0, alpha=1, aspect=1){
  if(size<.1||alpha<=0||!atlas?.naturalWidth)return;
  c.save();
  c.globalAlpha*=clamp(alpha);
  c.translate(x,y);
  if(angle)c.rotate(angle);
  c.drawImage(atlas,(tile%4)*288,(tile>>2)*288,288,288,-size/2,-size*aspect/2,size,size*aspect);
  c.restore();
}
export function oval(c:Brush,x:number,y:number,rx:number,ry:number,color:string,angle=0){
  if(rx<=0||ry<=0)return;
  c.fillStyle=color;
  c.beginPath();
  c.ellipse(x,y,rx,ry,angle,0,TAU);
  c.fill();
}
export function arc(c:Brush,x:number,y:number,r:number,col:string,width:number,start=0,sweep=TAU,ratio=1,tilt=0){
  if(r<=0||width<=0)return;
  c.beginPath();c.ellipse(x,y,r,r*ratio,tilt,start,start+sweep);
  c.strokeStyle=col;c.lineWidth=width;c.stroke();
}
export function streak(c:Brush,x:number,y:number,a:number,b:number,col:string,width:number){
  if(width<=0)return;
  c.strokeStyle=col;c.lineWidth=width;c.beginPath();
  c.moveTo(x,y);c.lineTo(a,b);c.stroke();
}

// Cache soft light cookies. Most weapons emit several lights per frame.
const lights=new Map<string,HTMLCanvasElement>();
export function glow(c:Brush,x:number,y:number,r:number,color:string,intensity=1,sy=1){
  if(intensity<=0||r<=0)return;
  let img=lights.get(color);
  if(!img){
    img=document.createElement('canvas');
    img.width=128;img.height=128;
    const b=img.getContext('2d',{willReadFrequently:true})!;
    img.addEventListener("contextrestored",()=>lights.delete(color));
    const g=b.createRadialGradient(64,64,0,64,64,64);
    g.addColorStop(0,color);g.addColorStop(.18,color+'ba');g.addColorStop(.47,color+'4f');
    g.addColorStop(.77,color+'12');g.addColorStop(1,color+'00');
    b.fillStyle=g;b.fillRect(0,0,128,128);
    lights.set(color,img);
  }
  c.save();
  c.globalAlpha*=clamp(intensity);
  c.globalCompositeOperation='lighter';
  c.drawImage(img,x-r,y-r*sy,2*r,2*r*sy);
  c.restore();
}
export function gleam(c:Brush,x:number,y:number,r:number,color:string,angle=0){
  if(r<.1)return;
  c.save();c.translate(x,y);c.rotate(angle);c.fillStyle=color;
  c.beginPath();c.moveTo(-r,0);c.lineTo(-r*.14,-r*.11);c.lineTo(0,-r*.7);
  c.lineTo(r*.13,-r*.1);c.lineTo(r,0);c.lineTo(r*.14,r*.1);
  c.lineTo(0,r*.7);c.lineTo(-r*.13,r*.1);c.closePath();c.fill();c.restore();
}

// Analytic ballistic paths keep sparks deterministic across pause and fast forward.
export function shower(c:Brush,x:number,y:number,t:number,seed:number,color:string,n=10,speed=280,direction=0,spread=TAU){
  if(t<0||t>.72)return;
  c.save();
  for(let i=0;i<n;i++){
    const hash=seed+i*121;
    const life=.19+noise(hash+43)*.49;
    if(t>=life)continue;
    const a=direction+(noise(hash)-.5)*spread;
    const v=speed*(.32+noise(hash+13)*.9);
    const dx=Math.cos(a)*v,dy=Math.sin(a)*v-85;
    const px=x+dx*t,py=y+dy*t+403*t*t;
    const w=(1-t/life);
    const col=i%3===0?'#fff9c8':color;
    streak(c,px,py,px-dx*.055*w,py-(dy+806*t)*.055*w,col,4.6*w);
    if(i%4===0)gleam(c,px,py,10*w,col,a+t*5);
  }
  c.restore();
}

// Deliberately angular, forked bolts. Only the middle of each bolt jitters.
export function lightning(c:Brush,x:number,y:number,toX:number,toY:number,seed:number,width:number,color:string){
  const dx=toX-x,dy=toY-y,len=Math.hypot(dx,dy);
  if(len<1||width<=0)return;
  const count=Math.min(28,Math.max(5,Math.floor(len/17)));
  const bolt=new Path2D();
  bolt.moveTo(x,y);
  for(let i=1;i<count;i++){
    const f=i/count;
    const off=(noise(seed+59*i)-.5)*Math.min(43,len*.24);
    const px=x+dx*f-dy/len*off,py=y+dy*f+dx/len*off;
    bolt.lineTo(px,py);
    if(i%5===2){
      const sign=Math.sign(off);
      const ax=px+dx*.06-dy/len*sign*24,ay=py+dy*.06+dx/len*sign*24;
      bolt.lineTo(ax,ay);bolt.lineTo(ax+dx*.08,ay+dy*.08);bolt.moveTo(px,py);
    }
  }
  bolt.lineTo(toX,toY);
  c.save();c.lineJoin="round";c.lineCap="round";
  c.strokeStyle=color+'48';c.lineWidth=width*3.8;c.stroke(bolt);
  c.strokeStyle=color;c.lineWidth=width*1.65;c.stroke(bolt);
  c.strokeStyle='#fff8ff';c.lineWidth=width*.66;c.stroke(bolt);
  c.restore();
}

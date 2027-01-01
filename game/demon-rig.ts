// Articulated parts are traced in the 300×300 coordinate system of h0…h11.
// Each contour has a joint at its first two coordinates. Overlapping contours
// are cut from the front towards the back, preserving the illustrated outlines.
type Bounds = [left:number, top:number, right:number, bottom:number];
type Cut = [part:string, pivotX:number, pivotY:number, bounds:Bounds, path:string];

const patterns: Cut[][] = [
  [], // Cinderling (upgraded full-body grimdark sprite)
  [], // Ash hound (upgraded full-body grimdark sprite)
  [], // Ironhide (upgraded full-body grimdark sprite)
  [], // Nightwing (upgraded full-body grimdark sprite)
  [], // Bile sac (upgraded full-body grimdark sprite)
  [], // Wraith (upgraded full-body grimdark sprite)
  [], // Blood priest (upgraded full-body grimdark sprite)
  [], // Mawling (upgraded full-body grimdark sprite)
  [], // Basalt (upgraded full-body grimdark sprite)
  [ // The Warden
    ["fist",56,163,[8,129,156,236],"M0 148Q47 119 90 140L133 159L154 203L121 234L64 222L0 197Z"],
    ["claw",229,194,[193,149,300,249],"M195 175L234 151L300 161V263H224L213 227Z"],
    ["leg",162,212,[116,190,236,299],"M114 214Q160 183 191 196L222 247L256 300H119L124 257Z"],
    ["far",91,223,[0,211,123,288],"M0 190L121 193L137 240L91 300H0Z"],
  ],
  [ // Ossuary Rex
    ["fist",73,133,[22,88,127,196],"M24 121L54 93Q92 80 112 126L125 153L81 193L34 194Z"],
    ["claw",233,166,[216,129,298,212],"M224 132L300 126V244H240L218 181Z"],
    ["leg",178,228,[141,192,252,300],"M147 223L195 194L240 216L266 300H139Z"],
    ["far",118,232,[43,207,146,294],"M28 300L60 237L120 209L150 265Z"],
    ["cloak",101,177,[2,135,131,279],"M0 98L52 92L68 170L129 189L103 218L73 236L30 300H0Z"],
  ],
  [ // Malachar
    ["fist",53,166,[5,133,147,272],"M0 159Q34 118 87 149L136 180L145 225L109 273L63 267L45 240L0 237Z"],
    ["claw",240,197,[206,159,300,265],"M208 179Q240 157 260 164L300 159V285H232L218 221Z"],
    ["leg",167,224,[129,195,227,293],"M116 221Q145 183 201 205L222 236L245 300H124Z"],
    ["far",82,231,[0,235,92,291],"M0 191L95 210L98 238L89 300H0Z"],
  ],
];

// Behind each moving limb, an overlapping patch of the original artwork
// supplies the flesh, armour or fabric hidden by the resting pose.
type Socket = [cx:number, cy:number, rx:number, ry:number];
const joints: Socket[][] = [
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [],
  [[134,191,69,41],[58,160,54,43],[224,176,31,34]],
  [[84,140,53,52],[126,215,75,35],[221,174,25,21]],
  [[101,205,84,61],[228,191,38,42]],
];

type Tile = {x:number; y:number; col:number; row:number; px:number; py:number; width:number; height:number};
export type Rig = {atlas:HTMLCanvasElement; parts:Record<string,Tile>};

export type WalkSpec =
  | {kind:"biped"; hipY:number; splitX:number; minLegX:number; maxLegX:number; swing:number; lift:number; bob:number; lean:number}
  | {kind:"crawler"; hipY:number; minX:number; maxX:number; splits:number[]; swing:number; lift:number; bob:number; lean:number}
  | {kind:"flyer"; leftBox:[number,number,number,number]; leftPivot:[number,number]; rightBox:[number,number,number,number]; rightPivot:[number,number]; flapAmp:number; bob:number}
  | {kind:"undulate"; startY:number; amp:number; freq:number; drift:number};

const cache = new WeakMap<HTMLImageElement,Rig>();
const size = 300;
const gap = 4;
const pitch = size + gap;

// Build a compact, padded atlas once for each source image. A second column
// stores alpha silhouettes so the impact flash follows each individual joint.
export function getRig(img:HTMLImageElement,kind:number): Rig {
  const found=cache.get(img);
  if(found)return found;
  const cuts=patterns[kind]??[], sockets=joints[kind]??[];
  const parts:Record<string,Tile>={};
  let col=0,row=0,height=0;
  function reserve(name:string,px:number,py:number,[x,y,right,bottom]:Bounds){
    const w=right-x,h=bottom-y;
    if(col+w>size){col=0;row+=height+gap;height=0;}
    parts[name]={x,y,col:col+2,row:row+2,px,py,width:w,height:h};
    height=Math.max(height,h);
    col+=w+gap;
  }
  reserve("body",0,0,[0,0,300,300]);
  if(sockets.length)reserve("joints",0,0,[0,80,280,270]);
  // Place taller parts first but preserve the original cut order below.
  const sorted=cuts.slice().sort((a,b)=>(b[3][3]-b[3][1])-(a[3][3]-a[3][1]));
  for(const [name,px,py,bounds] of sorted)reserve(name,px,py,bounds);

  const atlas=document.createElement("canvas");
  atlas.width=pitch*2;
  atlas.height=row+height+gap;
  const c=atlas.getContext("2d",{willReadFrequently:true})!;
  atlas.addEventListener("contextrestored",()=>cache.delete(img));
  const body=document.createElement("canvas");
  body.width=body.height=size;
  const b=body.getContext("2d",{willReadFrequently:true})!;
  b.drawImage(img,0,0,size,size);

  function paintPart(tile:Tile,mask?:Path2D){
    const {x,y,col,row,width,height}=tile;
    c.save();
    c.beginPath();
    c.rect(col,row,width,height);
    c.clip();
    c.translate(col-x,row-y);
    if(mask)c.clip(mask);
    c.drawImage(body,0,0);
    c.restore();
  }
  if(sockets.length){
    const overlap=new Path2D();
    for(const [x,y,rx,ry] of sockets){
      overlap.moveTo(x+rx,y);
      overlap.ellipse(x,y,rx,ry,0,0,Math.PI*2);
    }
    paintPart(parts.joints,overlap);
  }
  b.globalCompositeOperation="destination-out";
  for(const [name,,,,path] of cuts){
    const mask=new Path2D(path);
    paintPart(parts[name],mask);
    b.fill(mask);
  }
  paintPart(parts.body);
  c.drawImage(atlas,0,0,pitch,atlas.height,pitch,0,pitch,atlas.height);
  c.save();
  c.beginPath();
  c.rect(pitch,0,pitch,atlas.height);
  c.clip();
  c.globalCompositeOperation="source-in";
  c.fillStyle="#fff6d4";
  c.fillRect(pitch,0,pitch,atlas.height);
  c.restore();
  const rig={parts,atlas};
  cache.set(img,rig);
  return rig;
}

// Shifts are in local sprite units, independent of placement and viewing scale.
export function piece(c:CanvasRenderingContext2D,rig:Rig,name:string,flash:number,
  angle=0, dx=0, dy=0, sx=1, sy=1){
  const {x,y,col,row,px,py,width,height}=rig.parts[name];
  c.save();
  c.translate(px+dx,py+dy);
  if(angle)c.rotate(angle);
  if(sx!==1||sy!==1)c.scale(sx,sy);
  c.drawImage(rig.atlas,col,row,width,height,x-px,y-py,width,height);
  if(flash>0){
    c.globalAlpha*=flash;
    c.drawImage(rig.atlas,col+pitch,row,width,height,x-px,y-py,width,height);
  }
  c.restore();
}

function blitRect(c:CanvasRenderingContext2D,rig:Rig,sx:number,sy:number,sw:number,sh:number,
  dx:number,dy:number,flash:number){
  if(sw<=0||sh<=0)return;
  const b=rig.parts.body;
  c.drawImage(rig.atlas,b.col+sx,b.row+sy,sw,sh,dx,dy,sw,sh);
  if(flash>0){
    c.save();
    c.globalAlpha*=flash;
    c.drawImage(rig.atlas,b.col+pitch+sx,b.row+sy,sw,sh,dx,dy,sw,sh);
    c.restore();
  }
}

function blitPivoted(c:CanvasRenderingContext2D,rig:Rig,sx:number,sy:number,sw:number,sh:number,
  px:number,py:number,angle:number,scaleY:number,dx:number,dy:number,flash:number){
  if(sw<=0||sh<=0)return;
  c.save();
  c.translate(px+dx,py+dy);
  if(angle)c.rotate(angle);
  if(scaleY!==1)c.scale(1,scaleY);
  blitRect(c,rig,sx,sy,sw,sh,sx-px,sy-py,flash);
  c.restore();
}

// Seamless sub-rectangle walking, scuttling, wing-flapping & slithering animation
// drawn straight from the padded rig atlas with mirrored hit-flash support.
export function drawWalk(c:CanvasRenderingContext2D,rig:Rig,spec:WalkSpec,
  phase:number,time:number,flash:number,flap=0,castY=0,castAngle=0){
  const s=Math.sin(phase), a=Math.cos(phase);
  if(spec.kind==="biped"){
    const {hipY,splitX,minLegX,maxLegX,swing,lift,bob,lean}=spec;
    const legTop=hipY-12, legH=size-legTop;
    const backLift=-lift*Math.max(0,-s);
    const frontLift=-lift*Math.max(0,s);
    const backX=-swing*a, frontX=swing*a;
    // Back leg behind torso
    blitPivoted(c,rig,minLegX,legTop,splitX+10-minLegX,legH,
      (minLegX+splitX)*0.5,hipY+4,a*0.16,1,backX,backLift+castY*0.35,flash);
    // Front leg behind lower hip skirt overlap
    blitPivoted(c,rig,splitX-10,legTop,maxLegX-(splitX-10),legH,
      (splitX+maxLegX)*0.5,hipY+4,-a*0.16,1,frontX,frontLift+castY*0.35,flash);
    // Upper torso & uncut side props (staffs, cleavers, chains)
    const bodyY=-bob*Math.abs(s)+castY;
    const bodyAng=lean*s+castAngle;
    c.save();
    c.translate(150,hipY+bodyY);
    if(bodyAng)c.rotate(bodyAng);
    c.translate(-150,-hipY);
    blitRect(c,rig,0,0,size,hipY+14,0,0,flash);
    if(minLegX>0)blitRect(c,rig,0,hipY+10,minLegX+8,size-(hipY+10),0,hipY+10,flash);
    if(maxLegX<size)blitRect(c,rig,maxLegX-8,hipY+10,size-(maxLegX-8),size-(hipY+10),maxLegX-8,hipY+10,flash);
    c.restore();
    return;
  }
  if(spec.kind==="crawler"){
    const {hipY,minX,maxX,splits,swing,lift,bob,lean}=spec;
    const legTop=hipY-12, legH=size-legTop;
    const edges=[minX,...splits,maxX];
    const zones=edges.length-1;
    for(let i=0;i<zones;i++){
      const x0=Math.max(0,edges[i]-(i>0?10:0));
      const x1=Math.min(size,edges[i+1]+(i<zones-1?10:0));
      const ph=phase+i*(zones===2?Math.PI:2.094);
      const zs=Math.sin(ph), za=Math.cos(ph);
      const dy=-lift*Math.max(0,zs);
      blitPivoted(c,rig,x0,legTop,x1-x0,legH,(x0+x1)*0.5,hipY+2,za*0.13,1,za*swing,dy,flash);
    }
    const bodyY=-bob*Math.abs(s)+castY;
    const bodyAng=lean*s+castAngle;
    c.save();
    c.translate(150,hipY+bodyY);
    if(bodyAng)c.rotate(bodyAng);
    c.translate(-150,-hipY);
    blitRect(c,rig,0,0,size,hipY+14,0,0,flash);
    c.restore();
    return;
  }
  if(spec.kind==="flyer"){
    const {leftBox:[lx,ly,lr,lb],leftPivot:[lpx,lpy],rightBox:[rx,ry,rr,rb],rightPivot:[rpx,rpy],flapAmp,bob}=spec;
    const bodyY=-bob*flap+castY;
    const wingSy=0.78+0.22*flap;
    // Left and right wings flap independently around shoulder sockets
    blitPivoted(c,rig,lx,ly,lr-lx,lb-ly,lpx,lpy,flapAmp*flap,wingSy,0,bodyY*0.65,flash);
    blitPivoted(c,rig,rx,ry,rr-rx,rb-ry,rpx,rpy,-flapAmp*flap,wingSy,0,bodyY*0.65,flash);
    // Central body/head/legs (mask out the moving wing boxes cleanly)
    c.save();
    c.translate(150,150+bodyY);
    if(castAngle)c.rotate(castAngle);
    c.translate(-150,-150);
    c.beginPath();
    c.moveTo(0,0);c.lineTo(size,0);c.lineTo(size,size);c.lineTo(0,size);c.closePath();
    // Cutout left wing (clockwise vs counter-clockwise evenodd fill rule)
    c.moveTo(lx,ly);c.lineTo(lr-6,ly);c.lineTo(lr-6,lb-8);c.lineTo(lx,lb-8);c.closePath();
    // Cutout right wing
    c.moveTo(rx+6,ry);c.lineTo(rr,ry);c.lineTo(rr,rb-8);c.lineTo(rx+6,rb-8);c.closePath();
    c.clip("evenodd");
    blitRect(c,rig,0,0,size,size,0,0,flash);
    c.restore();
    return;
  }
  // Undulate: crisp upper anchor/head + 12 overlapping horizontal sine-wave strips
  const {startY,amp,freq,drift}=spec;
  const headY=Math.sin(time*freq*0.7)*4+castY;
  c.save();
  c.translate(0,headY);
  blitRect(c,rig,0,0,size,startY+6,0,0,flash);
  const strips=12, totalH=size-startY, stepH=totalH/strips;
  for(let i=0;i<strips;i++){
    const u=(i+0.5)/strips;
    const sy=Math.floor(startY+i*stepH);
    const sh=Math.ceil(stepH+3);
    const dx=-drift*u+Math.sin(time*freq-i*0.58)*amp*u;
    blitRect(c,rig,0,sy,size,Math.min(sh,size-sy),dx,sy,flash);
  }
  c.restore();
}

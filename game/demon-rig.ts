// Articulated parts are traced in the 300×300 coordinate system of h0…h11.
// Each contour has a joint at its first two coordinates. Overlapping contours
// are cut from the front towards the back, preserving the illustrated outlines.
type Bounds = [left:number, top:number, right:number, bottom:number];
type Cut = [part:string, pivotX:number, pivotY:number, bounds:Bounds, path:string];

const patterns: Cut[][] = [
  [ // Cinderling
    ["claw",85,153,[56,128,120,215],"M58 171L65 163Q64 125 87 131Q105 136 101 158Q128 173 112 204L93 213L61 210Z"],
    ["tail",93,179,[0,98,68,206],"M0 85H78L53 169L94 176L100 192L74 204H0Z"],
    ["fist",216,190,[206,156,300,222],"M208 193L233 181L260 149L300 144V229H210Z"],
    ["leg",112,209,[81,185,236,292],"M92 197Q125 181 159 191Q204 198 187 239L236 227L249 300H127V239Q94 241 83 219Z"],
    ["far",100,213,[11,208,117,280],"M0 208L70 206L109 190L140 238L101 300H0Z"],
  ],
  [ // Ash hound
    ["leg",154,153,[105,111,269,282],"M111 149Q109 116 145 113Q175 111 184 144L179 173L193 182L222 199L241 213L275 222L282 300H150L157 224L107 205Z"],
    ["back",68,137,[0,115,102,265],"M0 162L37 152Q52 110 84 119Q103 127 99 165L81 185L80 208L62 222L70 293H0Z"],
    ["far",117,187,[66,178,148,245],"M51 216L104 180L157 191L147 260H59Z"],
    ["tail",43,136,[0,97,49,159],"M0 71L41 98L47 136L32 173H0Z"],
  ],
  [ // Ironhide
    ["fist",52,158,[0,129,146,250],"M0 159Q31 107 96 152Q150 165 143 206L127 230L90 248L56 242L7 200H0Z"],
    ["claw",231,166,[196,137,300,254],"M198 163Q242 125 270 147L300 155V260H205L212 200Z"],
    ["leg",145,219,[111,189,198,284],"M115 228Q139 187 171 192L206 203L210 284L101 300Z"],
    ["far",106,213,[19,222,116,275],"M0 224L92 191L145 224L94 300H0Z"],
  ],
  [ // Nightwing
    ["claw",149,146,[40,121,169,225],"M26 177L69 169L99 131Q156 112 167 138L143 162L124 171L121 208L109 217L87 216L80 231L35 242Z"],
    ["wing",166,128,[0,13,189,164],"M0 0H219L155 59L144 90L159 111L178 128L148 135L107 131L64 168L0 171Z"],
    ["farWing",210,97,[152,29,268,102],"M147 73L195 0H300V48L240 79L230 91L192 100L174 87L148 75Z"],
    ["leg",151,200,[66,182,206,286],"M32 222L127 202Q133 175 163 189L204 211L214 300H36Z"],
  ],
  [ // Bile sac
    ["claw",48,144,[0,100,101,215],"M0 128Q20 90 61 109Q88 121 76 150L99 163L85 189L55 193L50 213H0Z"],
    ["fist",238,144,[221,108,300,200],"M230 111L300 103V224H237L223 170Z"],
    ["leg",89,208,[15,179,123,278],"M0 216L63 181Q113 171 121 227L102 278H0Z"],
    ["far",188,227,[137,204,233,273],"M139 230L242 201L245 300H149Z"],
  ],
  [ // Wraith
    ["claw",135,119,[66,94,162,244],"M68 134L126 99Q154 90 160 119L108 144L113 170L160 196L142 227L100 242L84 216L76 157Z"],
    ["fist",183,173,[175,153,300,239],"M182 157L201 155L211 169L232 176L300 130V271H176Z"],
    ["tail",121,196,[0,119,169,279],"M0 130L66 121L101 164L148 190L187 191V300H0Z"],
  ],
  [ // Blood priest
    ["staff",221,148,[192,18,300,245],"M212 0H300V151L260 168L219 243L194 242L211 165L202 151L213 129L223 116L217 90L208 63Z"],
    ["claw",110,181,[67,146,135,209],"M74 160Q113 136 129 163L133 190L121 207L80 204L69 182Z"],
    ["leg",155,229,[131,210,234,282],"M133 219Q179 201 198 232L236 247L244 294H158Z"],
    ["cloak",89,220,[0,161,152,280],"M0 164L51 163L84 215L117 210L145 234L160 300H0Z"],
  ],
  [ // Mawling
    ["leg",128,165,[99,137,165,265],"M101 166Q133 113 157 165L181 300H104Z"],
    ["claw",239,164,[223,119,300,258],"M225 154L249 121L300 120V272H243L256 183L225 195Z"],
    ["back",90,152,[32,114,116,250],"M49 148Q82 101 105 123L120 171L99 198L67 252L20 264L26 169Z"],
    ["far",58,108,[0,64,90,212],"M0 53H68L91 128L49 151L21 224H0Z"],
  ],
  [ // Basalt
    ["fist",53,141,[0,85,153,223],"M0 74L34 90L81 119L114 122L151 169L119 204L92 221L51 208L0 203Z"],
    ["claw",230,182,[185,146,300,238],"M190 168L207 165L243 164L274 127H300V256L203 230L186 209Z"],
    ["leg",145,217,[102,191,233,295],"M104 211Q126 185 168 197L191 205L256 300H125L118 246Z"],
    ["far",100,224,[16,206,119,281],"M0 215L99 195L133 215L102 300H0Z"],
  ],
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
  [[110,192,59,42],[210,192,28,25]],
  [[110,142,73,50],[155,145,55,44]],
  [[122,195,70,42],[56,159,47,47],[223,154,44,38]],
  [[150,155,46,54]],
  [[123,206,88,44],[57,142,42,43],[231,141,24,29]],
  [],
  [[125,211,51,43],[93,165,46,43]],
  [[110,139,66,55],[240,164,21,23]],
  [[111,169,73,64],[186,164,48,34]],
  [[134,191,69,41],[58,160,54,43],[224,176,31,34]],
  [[84,140,53,52],[126,215,75,35],[221,174,25,21]],
  [[101,205,84,61],[228,191,38,42]],
];

type Tile = {x:number; y:number; col:number; row:number; px:number; py:number; width:number; height:number};
type Rig = {atlas:HTMLCanvasElement; parts:Record<string,Tile>};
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

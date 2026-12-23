import {guns,type Point} from './data';
import {arc,glow,noise,oval,streak,TAU,type Brush} from './ink';
import {sites} from './route';
import {minimum,radius,type Plan} from './planning';
import {stats,type Run} from './sim';
import type {Focus} from './paint';
import type {FrontierArt} from './frontier-art';

const gold='#ffca46',blue='#89f9ff';
const beds=[
  ['#471c14','#984423','#e47838','#f69b57','#ffd899','#ab542d'],
  ['#07182c','#1c344b','#728797','#98abb9','#e9faff','#465664'],
  ['#2c0b13','#7d3022','#c8582c','#e98450','#ffda90','#97351d']
];
type Line=Plan['line'];
type Surface={edge:Path2D;grain:Path2D;gouges:Path2D;ruts:Path2D};
const tracks=new WeakMap<Line,Surface>();
function geometry(line:Line){
  const found=tracks.get(line);
  if(found)return found;
  const edge=new Path2D(),grain=new Path2D(),gouges=new Path2D(),ruts=new Path2D();
  edge.moveTo(line[0].x,line[0].y);
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i];
    edge.lineTo(b.x,b.y);
    const d=b.dist-a.dist,dx=(b.x-a.x)/d,dy=(b.y-a.y)/d;
    // Paired tread marks follow the lane around rounded turns.
    for(let along=14-a.dist%14;along<d;along+=14){
      const x=a.x+along*dx,y=a.y+along*dy;
      for(const side of [-1,1]){
        ruts.moveTo(x-dy*side*20,y+dx*side*20);
        ruts.lineTo(x-dy*side*30+dx*3,y+dx*side*30+dy*3);
      }
    }
    for(let j=0;j<d/6;j++){
      const seed=i*127+j*13,along=noise(seed)*d;
      const side=j%2?1:-1;
      const off=side*(noise(seed+1)*44);
      const x=a.x+along*dx-off*dy,y=a.y+along*dy+off*dx;
      const len=noise(seed+2)*6+1;
      grain.moveTo(x,y);grain.lineTo(x+dx*len,y+dy*len);
      const ex=a.x+along*dx-48*side*dy,ey=a.y+along*dy+48*side*dx;
      gouges.moveTo(ex,ey);gouges.lineTo(ex+dx*len-dy*side*len*.7,ey+dy*len+dx*side*len*.7);
    }
  }
  const result={edge,grain,gouges,ruts};
  tracks.set(line,result);
  return result;
}
function stroke(c:Brush,line:Path2D,col:string,width:number){
  c.strokeStyle=col;c.lineWidth=width;c.stroke(line);
}
function road(c:Brush,line:Line,mission:number,frontier:boolean,time:number){
  const [rim,bank,loose,bed,hi,dark]=beds[mission];
  const {edge,grain,gouges,ruts}=geometry(line);
  const bollard=['#ffb938','#59ecff','#ff4e26'][mission];
  c.save();
  c.translate(0,6);stroke(c,edge,'#1b080970',116);c.translate(0,-6);
  stroke(c,gouges,rim,8);
  stroke(c,edge,rim,108);
  stroke(c,edge,bank,100);
  stroke(c,edge,loose,92);
  stroke(c,edge,hi,85);
  if(mission===1){
    stroke(c,edge,'#192a3b',98);
    c.lineCap='butt';c.setLineDash([19,12]);stroke(c,edge,'#f4aa26',94);
    c.setLineDash([]);c.lineCap='round';
  }
  stroke(c,edge,dark,81);
  stroke(c,edge,bed,77);
  if(mission===2){
    c.save();c.globalAlpha=.48;c.lineCap='butt';c.setLineDash([3,44]);stroke(c,edge,rim,79);c.restore();
  }
  if(frontier){
    c.globalAlpha=.26;
    stroke(c,ruts,rim,5);
    c.translate(0,-2);stroke(c,ruts,hi,3);c.translate(0,2);
  }
  c.globalAlpha=.46;
  stroke(c,grain,dark,3);
  c.translate(0,-2);stroke(c,grain,hi,1.7);
  c.restore();
  // Illuminated tactical road bollards along the curbs make the player-built
  // military highway pop off the Martian terrain.
  c.save();
  const pulse=.55+.45*Math.sin(time*4.5);
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],d=b.dist-a.dist;
    if(d<36)continue;
    const dx=(b.x-a.x)/d,dy=(b.y-a.y)/d;
    for(let along=68-(a.dist%68);along<d;along+=68){
      if(a.dist+along<55||a.dist+along>line[line.length-1].dist-70)continue;
      const px=a.x+along*dx,py=a.y+along*dy;
      for(const side of [-1,1]){
        const bx=px-dy*side*52,by=py+dx*side*52;
        oval(c,bx,by,5.5,5.5,'#191112');
        oval(c,bx,by,3,3,bollard);
        if(Math.floor((a.dist+along)/68)%2===0)glow(c,bx,by,18,bollard,.34*pulse);
      }
    }
  }
  c.restore();
}
function arrow(c:Brush,x:number,y:number,angle:number,color:string,r=1){
  c.save();c.translate(x,y);c.rotate(angle);c.scale(r,r);
  c.beginPath();c.moveTo(-18,-23);c.lineTo(12,0);c.lineTo(-18,23);
  c.lineWidth=16;c.strokeStyle='#121317c7';c.stroke();
  c.strokeStyle=color;c.lineWidth=9;c.stroke();c.restore();
}
function tile(c:Brush,x:number,y:number,fill:string,line:string,w=2){
  c.beginPath();c.moveTo(x-57,y-64);c.lineTo(x+57,y-64);c.lineTo(x+64,y-57);
  c.lineTo(x+64,y+57);c.lineTo(x+57,y+64);c.lineTo(x-57,y+64);
  c.lineTo(x-64,y+57);c.lineTo(x-64,y-57);c.closePath();
  c.fillStyle=fill;c.fill();c.lineWidth=w;c.strokeStyle=line;c.stroke();
}
function prop(c:Brush,sheet:HTMLImageElement,i:number,x:number,y:number,w:number,h=w){
  if(sheet.naturalWidth)c.drawImage(sheet,(i%2)*384,Math.floor(i/2)*384,384,384,x-w/2,y-h/2,w,h);
}
function blueprint(c:Brush,plan:Plan,time:number,revealed?:Set<number>){
  const {x:tx,y:ty}=sites[plan.end];
  const {goal,blocked}=plan.map;
  const pulse=.5+.5*Math.sin(time*4);
  for(const [i,{x,y}] of sites.entries()){
    if(plan.road.includes(i)||plan.links.has(i))continue;
    const active=i===plan.hover,rock=blocked.includes(i);
    const move=plan.moves.includes(i);
    if(i===goal){
      tile(c,x,y,'#0a505dad',blue,4);
      glow(c,x,y,85,blue,.31+pulse*.35);
      arc(c,x,y,35+5*pulse,blue,5);
      arrow(c,x+5,y,0,'#eaffff',.85);
    }else if(plan.detours.has(i)&&!move){
      const path=plan.detours.get(i)!;
      const j=path.indexOf(i);
      const other=sites[plan.road.includes(path[j-1])?path[j+1]:path[j-1]];
      tile(c,x,y,'#ffb52f23','#fec75299',3);
      streak(c,x,y,other.x,other.y,'#ffca46aa',5);
      oval(c,x,y,22,22,'#342218');arc(c,x,y,22,gold,3);
      streak(c,x-10,y,x+10,y,gold,5);streak(c,x,y-10,x,y+10,gold,5);
    }else if(move){
      tile(c,x,y,'#4d3308a8',gold,4);
      const angle=Math.atan2(y-ty,x-tx);
      arrow(c,x+Math.cos(angle)*(2+pulse*7),y+Math.sin(angle)*(2+pulse*7),angle,'#ffdd76');
    }else if(!revealed||revealed.has(i)){
      tile(c,x,y,rock?'#190f10a8':'#170d103b',rock?'#ff804298':'#ffe2ae61');
      if(!rock)oval(c,x,y,3.4,3.4,'#fff1d58c');
    }else{
      streak(c,x-7,y,x+7,y,'#ffe2ae46',2);
      streak(c,x,y-7,x,y+7,'#ffe2ae46',2);
    }
    if(active&&!plan.finished)
      tile(c,x,y,'#fef7b615',plan.preview.length?'#ffed97':'#ff4d2f',5);
  }
}
function preview(c:Brush,r:Run,plan:Plan,time:number,frontier:boolean){
  if(plan.preview.length){
    const {x:tx,y:ty}=sites[plan.end];
    const ghost=geometry(plan.preview).edge;
    c.save();c.setLineDash([17,14]);c.lineDashOffset=-time*43;
    stroke(c,ghost,'#201819c9',16);stroke(c,ghost,'#ffe49a',8);
    c.setLineDash([]);stroke(c,ghost,'#ffb52f45',75);
    // Live turret coverage rays onto the newly previewed road stretch!
    for(const t of r.towers){
      const {range,min}=stats(t);
      let best:Point|null=null,bestDist=Infinity;
      for(const pt of plan.preview){
        if(pt.dist>260&&frontier)break;
        const d=Math.hypot(pt.x-t.x,pt.y-t.y);
        if(d>=min&&d<=range&&d<bestDist){bestDist=d;best=pt}
      }
      if(best){
        c.setLineDash([8,8]);c.lineDashOffset=-time*36;
        streak(c,t.x,t.y-18,best.x,best.y,'#52ffb2bb',4);
        c.setLineDash([]);
        glow(c,best.x,best.y,42,'#46ffa9',.55);
        oval(c,best.x,best.y,7,7,'#c4ffe2');
      }
    }
    c.restore();
    if(frontier&&(plan.preview[0].x!==tx||plan.preview[0].y!==ty)){
      const {x,y}=plan.preview[0];
      arc(c,x,y,50+3*Math.sin(time*6),'#ffed97',5);
      glow(c,x,y,91,'#fd8f09',.55);
    }
  }
}

export function drawField(c:Brush,r:Run,sheet:HTMLImageElement,frontier:FrontierArt|null){
  const p=r.plan!;
  const {x,y}=p.map.exit;
  if(p.editing&&!frontier){
    blueprint(c,p,r.time);
    preview(c,r,p,r.time,false);
  }
  for(const i of p.map.blocked){
    const pos=sites[i];
    oval(c,pos.x+4,pos.y+16,57,36,'#21101999');
    prop(c,sheet,r.mission+1,pos.x,pos.y-10,132);
  }
  if(frontier){
    frontier.terrain(c,r);
    if(p.editing){
      blueprint(c,p,r.time,r.frontier!.plan.revealed);
      preview(c,r,p,r.time,true);
    }
  }
  road(c,p.line,r.mission,!!frontier,r.time);
  const fork=r.frontier?.plan.fork;
  if(fork){
    const [a,b]=fork.map(id=>sites[id]);
    c.save();
    streak(c,a.x,a.y,b.x,b.y,'#241821',74);
    streak(c,a.x,a.y,b.x,b.y,'#664234',57);
    c.setLineDash([16,12]);
    c.lineDashOffset=-r.time*64;
    streak(c,a.x,a.y,b.x,b.y,'#ffbf51',7);
    c.restore();
    for(const pt of [a,b])arc(c,pt.x,pt.y,24,'#ffd378',4);
  }
  if(p.editing&&!p.finished&&!frontier){
    const tip=sites[p.end],f=(r.time*1.18)%1;
    arc(c,tip.x,tip.y,35+f*30,'#fff7b4',6*(1-f));
    oval(c,tip.x,tip.y,31,31,'#251913');arc(c,tip.x,tip.y,31,gold,4);
    oval(c,tip.x,tip.y,13,13,gold);
  }
  // Reactive armored bunker with damage warning glow & sparks when under 50% integrity.
  const low=r.lives<r.maxLives*.5;
  glow(c,x+64,y-18,128,low?'#ff361c':'#2be6ff',low?.42+.24*Math.sin(r.time*10):.26,.78);
  prop(c,sheet,0,x+73,y-29,232);
  if(low){
    const s=(r.time*2.2)%1;
    arc(c,x+55,y-18,52+s*48,'#ff381d',4*(1-s),0,TAU,.7);
  }
  if(p.editing){
    for(const [i,pos] of sites.entries()){
      if(!r.tower(i))continue;
      const col=p.links.has(i)?blue:'#ff391b';
      tile(c,pos.x,pos.y,col+'33',col,5);
    }
  }
}

function cable(c:Brush,a:Point,b:Point,color:string,time:number){
  streak(c,a.x,a.y,b.x,b.y,'#161214',13);
  streak(c,a.x,a.y,b.x,b.y,'#59463a',8);
  streak(c,a.x,a.y,b.x,b.y,color,3);
  const f=time*1.2%1;
  const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
  glow(c,x,y,22,color,.8);oval(c,x,y,4,4,'#fff6d3');
}
export function network(c:Brush,r:Run,focus:Focus){
  const p=r.plan!;
  for(const [i,link] of p.links){
    if(link.type==='rear')cable(c,sites[link.via],sites[i],gold,r.time);
  }
  if(p.editing||focus.target)return;
  if(r.frontier&&(focus.gun<0||focus.gun>=guns.length))return;
  const active=focus.pad>=0?focus.pad:focus.hover;
  for(const [i,l] of p.free){
    const chosen=active===i;
    const aimed=focus.gun>=0;
    const rear=l.type==='rear';
    const {x,y}=sites[i];
    if(aimed&&!(r.frontier?r.frontier.canPlace(focus.gun,i):p.allows(i,focus.gun)))continue;
    const ink=rear?gold:blue;
    if(rear||chosen||aimed){
      const a=sites[l.via];
      if(chosen)cable(c,a,sites[i],ink,r.time);
      else if(rear){
        c.save();c.setLineDash([8,9]);
        streak(c,a.x,a.y,x,y,'#ffc832cc',5);
        c.restore();
      }
    }
    c.save();
    c.translate(x,y);
    if(!aimed&&!chosen&&r.phase==='wave')c.globalAlpha=.63;
    if(chosen||aimed){
      glow(c,0,0,82,ink,.38+.13*Math.sin(r.time*6));
      arc(c,0,0,58,ink,4,0,TAU,.86);
    }
    const scale=chosen||aimed?1:.84;
    c.scale(scale,scale*.86);
    // Flush metal sockets distinguish roadside sites from elevated artillery mounts.
    const plate=new Path2D('M-25 -43H25L45 -23V23L25 43H-25L-45 23V-23Z');
    c.fillStyle='#211c1bda';c.fill(plate);stroke(c,plate,'#130e0f',8);stroke(c,plate,rear?'#eba732':'#928783',4);
    for(let j=0;j<4;j++){
      c.rotate(Math.PI/2);
      streak(c,-11,-39,11,-39,ink,4);
      oval(c,26,28,3,3,'#bbac95');
    }
    if(rear){
      arrow(c,0,-6,-Math.PI/2,ink,.58);
      arrow(c,0,10,-Math.PI/2,ink,.58);
    }else{
      c.fillStyle=chosen||aimed?ink:'#f7ecd7';
      c.fillRect(-18,-5,36,10);c.fillRect(-5,-18,10,36);
    }
    c.restore();
  }
}

export function rangeOverlay(c:Brush,r:Run,i:number,kind:number){
  const t=r.tower(i),k=t?.kind??kind;
  if(!r.pads[i]||!guns[k]||(!t&&r.plan&&!r.plan.allows(i,k)))return;
  const {x,y}=r.pads[i],spec=t?stats(t):null;
  const span=spec?.range??radius(k,!!r.plan),inner=spec?.min??minimum(k,!!r.plan);
  const color=guns[k].color;
  c.save();
  c.beginPath();c.arc(x,y,span,0,TAU);
  if(inner>0){c.moveTo(x+inner,y);c.arc(x,y,inner,0,TAU)}
  c.fillStyle=color+'28';c.fill('evenodd');
  arc(c,x,y,span,'#10141c87',7);arc(c,x,y,span,color,4);
  for(let i=0;i<12;i++)arc(c,x,y,span-7,'#fff9e1ba',2,i*TAU/12+r.time*.34,.22);
  if(inner>0){
    oval(c,x,y,inner,inner,'#a00b0e45');
    arc(c,x,y,inner,'#391319ad',8);
    c.setLineDash([16,9]);arc(c,x,y,inner,'#ff5941',5);c.setLineDash([]);
  }
  if(r.plan){
    // Clip the actual lane to the exact annulus used for target acquisition.
    const path=geometry(r.plan.line).edge;
    c.beginPath();c.arc(x,y,span,0,TAU);
    if(inner>0){c.moveTo(x+inner,y);c.arc(x,y,inner,0,TAU)}
    c.clip('evenodd');
    stroke(c,path,'#062e30bc',22);stroke(c,path,'#69ffb7',11);
  }
  c.restore();
}

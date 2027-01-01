import {guns,type Point} from './data';
import {arc,glow,noise,oval,streak,TAU,type Brush} from './ink';
import {minimum,radius,type Plan} from './planning';
import {stats,type Run} from './sim';
import type {Focus} from './paint';
import type {FrontierArt} from './frontier-art';

const gold='#ffca46',blue='#89f9ff';
const beds=[
  ['#471c14','#984423','#e47838','#f69b57','#ffd899','#ab542d'],
  ['#07182c','#1c344b','#728797','#98abb9','#e9faff','#465664'],
  ['#2c0b13','#7d3022','#c8582c','#e98450','#ffda90','#97351d'],
  ['#2e1a12','#7c4922','#c78d4a','#e6b272','#fff0b8','#8a5c32']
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
function road(c:Brush,line:Line,mission:number,frontier:boolean,time:number,roadW=77){
  const [rim,bank,loose,bed,hi,dark]=beds[mission]??beds[0];
  const {edge,grain,gouges,ruts}=geometry(line);
  const bollard=['#ffb938','#59ecff','#ff4e26','#ffe06b'][mission]??'#ffb938';
  const k=roadW/77;
  c.save();
  c.translate(0,6*k);stroke(c,edge,'#1b080970',116*k);c.translate(0,-6*k);
  stroke(c,gouges,rim,8*k);
  stroke(c,edge,rim,108*k);
  stroke(c,edge,bank,100*k);
  stroke(c,edge,loose,92*k);
  stroke(c,edge,hi,85*k);
  if(mission===1){
    stroke(c,edge,'#192a3b',98*k);
    c.lineCap='butt';c.setLineDash([19*k,12*k]);stroke(c,edge,'#f4aa26',94*k);
    c.setLineDash([]);c.lineCap='round';
  }
  stroke(c,edge,dark,81*k);
  stroke(c,edge,bed,roadW);
  if(mission===2){
    c.save();c.globalAlpha=.48;c.lineCap='butt';c.setLineDash([3,44*k]);stroke(c,edge,rim,79*k);c.restore();
  }
  if(mission===3){
    c.save();c.globalAlpha=.38;c.lineCap='butt';c.setLineDash([24*k,18*k]);stroke(c,edge,'#fff0a8',4*k);c.restore();
  }
  if(frontier){
    c.globalAlpha=.26;
    stroke(c,ruts,rim,5*k);
    c.translate(0,-2*k);stroke(c,ruts,hi,3*k);c.translate(0,2*k);
  }
  c.globalAlpha=.46;
  stroke(c,grain,dark,3*k);
  c.translate(0,-2*k);stroke(c,grain,hi,1.7*k);
  c.restore();
  // Illuminated tactical road bollards & riveted expansion joints along the curbs.
  c.save();
  const pulse=.55+.45*Math.sin(time*4.5);
  const jointStep=Math.round(204*k),bollardStep=Math.round(68*k);
  for(let i=1;i<line.length;i++){
    const a=line[i-1],b=line[i],d=b.dist-a.dist;
    if(d<36*k)continue;
    const dx=(b.x-a.x)/d,dy=(b.y-a.y)/d;
    for(let along=jointStep-(a.dist%jointStep);along<d;along+=jointStep){
      if(a.dist+along<70*k||a.dist+along>line[line.length-1].dist-80*k)continue;
      const px=a.x+along*dx,py=a.y+along*dy;
      streak(c,px-dy*38*k,py+dx*38*k,px+dy*38*k,py-dx*38*k,'#1a0d0f55',4.5*k);
      streak(c,px-dy*38*k+dx*2,py+dx*38*k+dy*2,px+dy*38*k+dx*2,py-dx*38*k+dy*2,hi+'55',1.6*k);
      for(const side of [-1,1]){
        oval(c,px-dy*side*31*k,py+dx*side*31*k,2.2*k,2.2*k,'#191112aa');
        oval(c,px-dy*side*14*k,py+dx*side*14*k,1.8*k,1.8*k,'#19111288');
      }
    }
    for(let along=bollardStep-(a.dist%bollardStep);along<d;along+=bollardStep){
      if(a.dist+along<55*k||a.dist+along>line[line.length-1].dist-70*k)continue;
      const px=a.x+along*dx,py=a.y+along*dy;
      for(const side of [-1,1]){
        const bx=px-dy*side*52*k,by=py+dx*side*52*k;
        oval(c,bx,by,5.5*k,5.5*k,'#191112');
        oval(c,bx,by,3*k,3*k,bollard);
        if(Math.floor((a.dist+along)/bollardStep)%2===0)glow(c,bx,by,18*k,bollard,.34*pulse);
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
function tile(c:Brush,x:number,y:number,fill:string,line:string,w=2,r=64){
  const a=r-7;
  c.beginPath();c.moveTo(x-a,y-r);c.lineTo(x+a,y-r);c.lineTo(x+r,y-a);
  c.lineTo(x+r,y+a);c.lineTo(x+a,y+r);c.lineTo(x-a,y+r);
  c.lineTo(x-r,y+a);c.lineTo(x-r,y-a);c.closePath();
  c.fillStyle=fill;c.fill();c.lineWidth=w;c.strokeStyle=line;c.stroke();
}
function prop(c:Brush,sheet:HTMLImageElement,i:number,x:number,y:number,w:number,h=w){
  if(sheet.naturalWidth)c.drawImage(sheet,(i%2)*384,Math.floor(i/2)*384,384,384,x-w/2,y-h/2,w,h);
}
function blueprint(c:Brush,plan:Plan,time:number,revealed?:Set<number>){
  const sites=plan.grid.sites;
  const tr=Math.round(plan.grid.spacing*.47);
  const {x:tx,y:ty}=sites[plan.end];
  const {goal,blocked}=plan.map;
  const pulse=.5+.5*Math.sin(time*4);
  for(const [i,{x,y}] of sites.entries()){
    if(plan.road.includes(i)||plan.links.has(i))continue;
    const active=i===plan.hover,rock=blocked.includes(i);
    const move=plan.moves.includes(i);
    if(i===goal){
      tile(c,x,y,'#0a505dad',blue,4,tr);
      glow(c,x,y,85,blue,.31+pulse*.35);
      arc(c,x,y,35+5*pulse,blue,5);
      arrow(c,x+5,y,0,'#eaffff',.85);
    }else if(plan.detours.has(i)&&!move){
      const path=plan.detours.get(i)!;
      const j=path.indexOf(i);
      const other=sites[plan.road.includes(path[j-1])?path[j+1]:path[j-1]];
      tile(c,x,y,'#ffb52f23','#fec75299',3,tr);
      streak(c,x,y,other.x,other.y,'#ffca46aa',5);
      oval(c,x,y,22,22,'#342218');arc(c,x,y,22,gold,3);
      streak(c,x-10,y,x+10,y,gold,5);streak(c,x,y-10,x,y+10,gold,5);
    }else if(move){
      tile(c,x,y,'#4d3308a8',gold,4,tr);
      const angle=Math.atan2(y-ty,x-tx);
      arrow(c,x+Math.cos(angle)*(2+pulse*7),y+Math.sin(angle)*(2+pulse*7),angle,'#ffdd76',tr/64);
    }else if(!revealed||revealed.has(i)){
      tile(c,x,y,rock?'#190f10a8':'#170d103b',rock?'#ff804298':'#ffe2ae61',2,tr);
      if(!rock)oval(c,x,y,3.4,3.4,'#fff1d58c');
    }else{
      streak(c,x-7,y,x+7,y,'#ffe2ae46',2);
      streak(c,x,y-7,x,y+7,'#ffe2ae46',2);
    }
    if(active&&!plan.finished)
      tile(c,x,y,'#fef7b615',plan.preview.length?'#ffed97':'#ff4d2f',5,tr);
  }
}
function preview(c:Brush,r:Run,plan:Plan,time:number,frontier:boolean){
  if(plan.preview.length){
    const sites=plan.grid.sites;
    const {x:tx,y:ty}=sites[plan.end];
    const ghost=geometry(plan.preview).edge;
    c.save();c.setLineDash([17,14]);c.lineDashOffset=-time*43;
    stroke(c,ghost,'#201819c9',16);stroke(c,ghost,'#ffe49a',8);
    c.setLineDash([]);stroke(c,ghost,'#ffb52f45',plan.grid.roadWidth);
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
      arc(c,x,y,50*plan.grid.padScale+3*Math.sin(time*6),'#ffed97',5);
      glow(c,x,y,91*plan.grid.padScale,'#fd8f09',.55);
    }
  }
}

export function drawField(c:Brush,r:Run,sheet:HTMLImageElement,frontier:FrontierArt|null){
  const p=r.plan!,sites=p.grid.sites;
  const k=p.grid.padScale,tr=Math.round(p.grid.spacing*.47);
  const {x,y}=p.map.exit;
  if(p.editing&&!frontier){
    blueprint(c,p,r.time);
    preview(c,r,p,r.time,false);
  }
  for(const i of p.map.blocked){
    const pos=sites[i];
    oval(c,pos.x+4*k,pos.y+16*k,57*k,36*k,'#21101999');
    prop(c,sheet,(r.mission%3)+1,pos.x,pos.y-10*k,132*k);
  }
  if(frontier){
    frontier.terrain(c,r);
    if(p.editing){
      blueprint(c,p,r.time,r.frontier!.plan.revealed);
      preview(c,r,p,r.time,true);
    }
  }
  road(c,p.line,r.mission,!!frontier,r.time,p.grid.roadWidth);
  const fork=r.frontier?.plan.fork;
  if(fork){
    const [a,b]=fork.map(id=>sites[id]);
    const [rim,bank,loose,bed,hi,dark]=beds[r.mission]??beds[0];
    const ang=Math.atan2(b.y-a.y,b.x-a.x);
    const dx=Math.cos(ang),dy=Math.sin(ang);
    const len=Math.hypot(b.x-a.x,b.y-a.y);
    const bollard=['#ffb938','#59ecff','#ff4e26','#ffe06b'][r.mission]??'#ffb938';
    const fk=p.grid.roadWidth/77;
    c.save();
    streak(c,a.x,a.y+5*fk,b.x,b.y+5*fk,'#1b080970',102*fk);
    streak(c,a.x,a.y,b.x,b.y,rim,94*fk);
    streak(c,a.x,a.y,b.x,b.y,bank,86*fk);
    streak(c,a.x,a.y,b.x,b.y,loose,78*fk);
    streak(c,a.x,a.y,b.x,b.y,hi,71*fk);
    streak(c,a.x,a.y,b.x,b.y,dark,67*fk);
    streak(c,a.x,a.y,b.x,b.y,bed,62*fk);
    c.setLineDash([18*fk,16*fk]);
    c.lineDashOffset=-r.time*64;
    streak(c,a.x,a.y,b.x,b.y,'#ffcf5c88',5*fk);
    c.setLineDash([]);
    for(const t of [.32,.68]){
      const mx=a.x+dx*len*t,my=a.y+dy*len*t;
      arrow(c,mx,my,ang,'#ffd25c',.68*fk);
    }
    for(const pt of [a,b]){
      for(const side of [-1,1]){
        const bx=pt.x-dy*side*44*fk,by=pt.y+dx*side*44*fk;
        oval(c,bx,by,5.5*fk,5.5*fk,'#191112');
        oval(c,bx,by,3*fk,3*fk,bollard);
        glow(c,bx,by,18*fk,bollard,.45);
      }
      arc(c,pt.x,pt.y,30*fk,'#ffd378bb',3.5*fk);
    }
    c.restore();
  }
  if(p.editing&&!p.finished&&!frontier){
    const tip=sites[p.end],f=(r.time*1.18)%1;
    arc(c,tip.x,tip.y,35+f*30,'#fff7b4',6*(1-f));
    oval(c,tip.x,tip.y,31,31,'#251913');arc(c,tip.x,tip.y,31,gold,4);
    oval(c,tip.x,tip.y,13,13,gold);
  }
  // Reactive armored bunker with animated hexagonal energy barrier shield.
  const hpFrac=r.lives/Math.max(1,r.maxLives);
  const low=hpFrac<.4,warn=hpFrac<.7&&!low;
  const shieldCol=low?'#ff361c':warn?'#ffba3a':'#34eaff';
  const shieldAlpha=low?.55+.3*Math.sin(r.time*14):warn?.46+.15*Math.sin(r.time*5):.42+.1*Math.sin(r.time*3);
  glow(c,x+64,y-18,136,shieldCol,low?.45+.24*Math.sin(r.time*10):.28,.78);
  prop(c,sheet,0,x+73,y-29,232);
  c.save();
  c.translate(x+32,y-24);
  c.globalAlpha=shieldAlpha;
  arc(c,0,0,98,shieldCol,5,Math.PI*.62,Math.PI*.76,.92);
  arc(c,0,0,106,shieldCol+'88',2.5,Math.PI*.66,Math.PI*.68,.92);
  for(let i=-2;i<=2;i++){
    const a=Math.PI+i*.25;
    const hx=Math.cos(a)*95,hy=Math.sin(a)*88;
    const pulse=.55+.45*Math.sin(r.time*4.8+i*1.3);
    c.save();
    c.translate(hx,hy);
    c.globalAlpha=shieldAlpha*(.45+.55*pulse);
    c.beginPath();
    for(let s=0;s<6;s++){
      const sa=s*Math.PI/3;
      const sx=Math.cos(sa)*12,sy=Math.sin(sa)*12;
      if(!s)c.moveTo(sx,sy);else c.lineTo(sx,sy);
    }
    c.closePath();
    c.fillStyle=shieldCol+'33';
    c.fill();
    c.strokeStyle=shieldCol;
    c.lineWidth=1.8;
    c.stroke();
    c.restore();
  }
  c.restore();
  if(low){
    const s=(r.time*2.2)%1;
    arc(c,x+55,y-18,52+s*48,'#ff381d',4*(1-s),0,TAU,.7);
    if(Math.sin(r.time*18)>.4){
      glow(c,x+18,y-24,42,'#ff6a22',.5);
    }
  }
  if(p.editing){
    for(const [i,pos] of sites.entries()){
      if(!r.tower(i))continue;
      const col=p.links.has(i)?blue:'#ff391b';
      tile(c,pos.x,pos.y,col+'33',col,5,tr);
    }
  }
}

function cable(c:Brush,a:Point,b:Point,color:string,time:number){
  streak(c,a.x,a.y,b.x,b.y,'#161214',14);
  streak(c,a.x,a.y,b.x,b.y,'#59463a',8.5);
  streak(c,a.x,a.y,b.x,b.y,color,3.2);
  // Glowing socket rings at both anchor and artillery ends.
  for(const pt of [a,b]){
    arc(c,pt.x,pt.y,16,color+'bb',2.5,0,TAU,.72);
    glow(c,pt.x,pt.y,26,color,.34,.72);
  }
  // Dual travelling energy pulses along the power conduit.
  for(const off of [0,.5]){
    const f=(time*1.25+off)%1;
    const x=a.x+(b.x-a.x)*f,y=a.y+(b.y-a.y)*f;
    glow(c,x,y,24,color,.82);
    oval(c,x,y,4.4,4.4,'#fff8dc');
  }
}
export function network(c:Brush,r:Run,focus:Focus){
  const p=r.plan!,sites=p.grid.sites,k=p.grid.padScale;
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
        streak(c,a.x,a.y,x,y,'#ffc832cc',5*k);
        c.restore();
      }
    }
    c.save();
    c.translate(x,y);
    if(!aimed&&!chosen&&r.phase==='wave')c.globalAlpha=.63;
    if(chosen||aimed){
      glow(c,0,0,82*k,ink,.38+.13*Math.sin(r.time*6));
      arc(c,0,0,58*k,ink,4*k,0,TAU,.86);
    }
    const scale=(chosen||aimed?1:.84)*k;
    c.scale(scale,scale*.86);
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

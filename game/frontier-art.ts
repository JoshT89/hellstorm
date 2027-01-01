import {W,H,isAir,isBoss,type Point} from './data';
import {MINE,SNARE,SAW,CHRONO,PYRE,isTrap,trapRadius,reward} from './frontier';
import {arc,cell,Cell,clamp,ease,gleam,glow,lightning,loadImage,noise,oval,shower,streak,TAU,type Brush} from './ink';
import type {FrontierPlan} from './frontier-plan';
import type {Grid} from './grid';
import type {Focus} from './paint';
import type {Run} from './sim';

const {cos,sin,PI}=Math;

// Trace each perimeter clockwise, then chamfer the corners. A single
// even-odd fill keeps islands and enclosed pockets free of grid seams.
function perimeter(revealed:Set<number>,grid:Grid){
  const {cols,rows,ox,oy,spacing}=grid;
  const edgeX=ox-spacing/2,edgeY=oy-spacing/2;
  const stride=cols+1;
  const total=cols*rows;
  const edges=new Map<number,number[]>();
  function edge(a:number,b:number){
    const list=edges.get(a);
    if(list)list.push(b);
    else edges.set(a,[b]);
  }
  for(let i=0;i<total;i++){
    if(revealed.has(i))continue;
    const col=i%cols,j=i+Math.floor(i/cols);
    if(i<cols||revealed.has(i-cols))edge(j,j+1);
    if(col===cols-1||revealed.has(i+1))edge(j+1,j+stride+1);
    if(i>=total-cols||revealed.has(i+cols))edge(j+stride+1,j+stride);
    if(!col||revealed.has(i-1))edge(j+stride,j);
  }
  const mask=new Path2D();
  while(edges.size){
    const first:number=edges.keys().next().value!;
    const polygon:Point[]=[];
    let cursor=first;
    do{
      const x=cursor%stride,y=Math.floor(cursor/stride);
      polygon.push({x:!x?-50:x===cols?W+50:edgeX+x*spacing,y:!y?-50:y===rows?H+50:edgeY+y*spacing});
      const next=edges.get(cursor)!;
      if(next.length===1)edges.delete(cursor);
      cursor=next.pop()!;
    }while(cursor!==first);
    const cham=Math.round(spacing*.16);
    for(let i=0;i<polygon.length;i++){
      const a=polygon[(i+polygon.length-1)%polygon.length],b=polygon[i],d=polygon[(i+1)%polygon.length];
      const x=b.x+cham*Math.sign(a.x-b.x),y=b.y+cham*Math.sign(a.y-b.y);
      if(i)mask.lineTo(x,y);
      else mask.moveTo(x,y);
      mask.lineTo(b.x+cham*Math.sign(d.x-b.x),b.y+cham*Math.sign(d.y-b.y));
    }
    mask.closePath();
  }
  return mask;
}

// Survey lines give the uncharted area topographic depth under Martian mist.
function survey(){
  const chart=new Path2D();
  for(let y=-140;y<H+140;y+=29){
    for(let x=0;x<=W+16;x+=16){
      const h=y+53*sin(x*.009+y*.005)+23*cos(x*.023-y*.011)+32*sin(x*.003+y*.006);
      if(x)chart.lineTo(x,h);
      else chart.moveTo(x,h);
    }
  }
  return chart;
}

function sprite(c:Brush,img:HTMLImageElement,x:number,y:number,w:number){
  if(!img.naturalWidth)return;
  const h=w*img.naturalHeight/img.naturalWidth;
  c.drawImage(img,x-w/2,y-h/2,w,h);
}

function landmarkSprite(c:Brush,sheet:HTMLImageElement,quad:number,x:number,y:number,size:number){
  if(!sheet.naturalWidth)return;
  const sx=(quad%2)*384,sy=Math.floor(quad/2)*384;
  c.drawImage(sheet,sx,sy,384,384,x-size/2,y-size/2,size,size);
}

// Demonic occult pentagram & rune ring beneath the portal.
function hellSigil(c:Brush,r:number,t:number,col:string,alpha=1){
  c.save();
  c.globalAlpha*=clamp(alpha);
  c.scale(1,.58);
  c.rotate(t*.42);
  arc(c,0,0,r,col,3.5);
  arc(c,0,0,r*.84,col+'99',2);
  c.beginPath();
  for(let i=0;i<=5;i++){
    const a=((i*2)%5)*TAU/5-PI/2;
    const px=cos(a)*r*.82,py=sin(a)*r*.82;
    if(i===0)c.moveTo(px,py);
    else c.lineTo(px,py);
  }
  c.strokeStyle=col;
  c.lineWidth=3;
  c.stroke();
  for(let i=0;i<10;i++){
    const a=i*TAU/10;
    streak(c,cos(a)*r*.84,sin(a)*r*.84,cos(a)*r*1.04,sin(a)*r*1.04,col,2.5);
  }
  c.restore();
}

export class FrontierArt {
  private ship=loadImage('dropship');
  private crate=loadImage('dropbox');
  private trapArt=new Map([
    [MINE,loadImage('d0')],
    [SNARE,loadImage('d4')],
    [SAW,loadImage('d5')],
    [CHRONO,loadImage('d6')],
    [PYRE,loadImage('d7')]
  ]);
  private landmarksImg=loadImage('landmarks');
  private chart=survey();
  private fog=new Path2D();
  private line?:Run['route'];
  private revealed=new Set<number>();
  private explored:number[]=[];
  private surveyAt=-10;
  private shiftedAt=-10;

  terrain(c:Brush,r:Run){
    const p=r.plan as FrontierPlan,t=r.time,grid=p.grid;
    const light=['#ffce78','#74eaff','#ff5a44','#ffe678'][r.mission]??'#ffce78';
    const fogTint=['#19090eb6','#071222b8','#190512c2','#24140ab8'][r.mission]??'#19090eb6';
    const editTint=['#160b0f88','#0b142288','#1708128a','#20120988'][r.mission]??'#160b0f88';
    if(this.line!==p.line){
      if(this.line&&(this.line[0].x!==p.line[0].x||this.line[0].y!==p.line[0].y))this.shiftedAt=t;
      this.line=p.line;
      const incoming=[...p.revealed].filter(i=>!this.revealed.has(i));
      if(this.revealed.size!==p.revealed.size||incoming.length){
        if(this.revealed.size){this.explored=incoming;this.surveyAt=t}
        this.revealed=new Set(p.revealed);
        this.fog=perimeter(this.revealed,grid);
      }
    }
    this.drawLandmarks(c,r,false);

    const u=clamp((t-this.surveyAt)*1.55);
    c.save();
    if(this.revealed.size<grid.sites.length){
      c.save();
      c.clip(this.fog,'evenodd');
      c.fillStyle=p.editing?editTint:fogTint;
      c.fillRect(0,0,W,H);
      c.lineWidth=1.5;c.strokeStyle='#adc5dd19';c.stroke(this.chart);
      for(let i=0;i<7;i++){
        const drift=((t*28+i*275)%(W+480))-240;
        const my=110+i*125+sin(t*.4+i)*26;
        glow(c,drift,my,210,r.mission===1?'#4fa8d8':r.mission===3?'#b88224':'#7e2b1d',.13,.45);
      }
      c.strokeStyle='#060a178c';c.lineWidth=46;c.stroke(this.fog);
      c.strokeStyle=light+'2e';c.lineWidth=14;c.stroke(this.fog);
      c.restore();
      c.strokeStyle=light+'a8';c.lineWidth=2.5;c.stroke(this.fog);
      c.setLineDash([7,112]);c.lineDashOffset=-t*22;
      c.strokeStyle=light;c.lineWidth=4.5;c.stroke(this.fog);
      c.setLineDash([]);
    }
    if(u<1){
      for(const i of this.explored){
        const {x,y}=grid.sites[i];
        glow(c,x,y,148*grid.padScale,light,.48*(1-u));
        for(let j=0;j<4;j++){
          const drift=(noise(i*27+j)-.5)*112*grid.padScale;
          streak(c,x+drift,y+62-115*u,x+drift,y+62-154*u,light,4.5*(1-u));
        }
      }
      c.globalAlpha=1-u;c.strokeStyle=light;c.lineWidth=7;c.stroke(this.fog);
    }
    c.restore();

    this.drawLandmarks(c,r,true);
  }

  // Radiant celestial spire beacon for Divine Purge mode — visible through fog!
  drawDivineLight(c:Brush,r:Run){
    const p=r.plan as FrontierPlan;
    if(!r.purge||p.divineLight<0)return;
    const t=r.time;
    const {x,y}=p.grid.sites[p.divineLight];
    const dist=p.lightDistance;
    const pulse=.5+.5*sin(t*4.2);
    const purging=r.purging;
    const pTime=r.purgeTimer;

    c.save();
    // Blinding volumetric white-gold sky pillar piercing down into the relic!
    const beamW=(purging?84+pTime*90:38+12*pulse);
    const g=c.createLinearGradient(x,0,x,y+24);
    g.addColorStop(0,'rgba(255,248,180,0.06)');
    g.addColorStop(0.5,'rgba(255,232,128,0.28)');
    g.addColorStop(1,'rgba(255,252,220,0.72)');
    c.fillStyle=g;
    c.fillRect(x-beamW,0,beamW*2,y+20);
    streak(c,x,0,x,y,'rgba(255,255,240,0.82)',purging?32+pTime*38:12+4*pulse);

    // Radiant ground solar sigil & triple concentric halo rings.
    glow(c,x,y,150+45*pulse,'#ffe468',.55+.25*pulse,.68);
    arc(c,x,y,48+12*pulse,'#fff2a6',4.5,0,TAU,.62);
    arc(c,x,y,72,'#ffd24c',3,t*1.2,TAU*.7,.62);
    arc(c,x,y,88,'#fff9d6',2.2,-t*.9,TAU*.5,.62);

    // Rotating crystalline sun-spire hovering over the Sanctum tile.
    const bob=sin(t*3.2)*6;
    c.save();
    c.translate(x,y-24+bob);
    for(let i=0;i<8;i++){
      const a=t*1.1+i*TAU/8;
      streak(c,cos(a)*20,sin(a)*14,cos(a)*36,sin(a)*24,'#ffe87c',3.5);
    }
    c.beginPath();
    c.moveTo(0,-38);c.lineTo(18,-2);c.lineTo(0,22);c.lineTo(-18,-2);
    c.closePath();
    c.fillStyle='#fffbe0';c.strokeStyle='#b87814';c.lineWidth=4;c.fill();c.stroke();
    c.beginPath();c.moveTo(0,-24);c.lineTo(9,-2);c.lineTo(0,12);c.lineTo(-9,-2);c.closePath();
    c.fillStyle='#ffd54a';c.fill();
    gleam(c,0,-6,46+14*pulse,'#ffffff',t*1.8);
    c.restore();

    // Label beneath the spire when not yet purging.
    if(!purging){
      const label=p.editing&&dist<=p.budget-p.road.length?'CONNECT TO PURGE!':'DIVINE LIGHT · '+dist+' TILES';
      c.font="900 20px 'Barlow Condensed',sans-serif";
      c.textAlign='center';
      c.lineWidth=5;c.strokeStyle='#241404';c.fillStyle='#fff3a4';
      c.strokeText(label,x,y+52);c.fillText(label,x,y+52);
    }

    // 2.5s DIVINE PURGE FINALE: Golden celestial lightning surges along the
    // entire road from the Divine Light to the Hellgate, shattering the breach!
    if(purging){
      const line=p.line;
      const headIdx=Math.min(line.length-1,Math.floor(clamp(pTime/1.35)*line.length));
      const hash=Math.floor(t*24);
      for(let i=0;i<headIdx;i++){
        const a=line[i],b=line[i+1];
        streak(c,a.x,a.y,b.x,b.y,'#ffdf5599',62);
        streak(c,a.x,a.y,b.x,b.y,'#fffce0',18);
        if(i%2===0)lightning(c,a.x,a.y,b.x,b.y,hash+i,5,'#ffffff');
      }
      // Blinding golden nova when the beam hits the Hellgate / end!
      const tip=line[0];
      if(pTime>.3){
        const boom=clamp((pTime-.3)/1.8);
        const rad=90+boom*460;
        glow(c,tip.x,tip.y,rad,'#fff3a8',.95*(1-boom*.4));
        arc(c,tip.x,tip.y,rad*.7,'#ffe45e',18*(1-boom*.6),0,TAU,.75);
        shower(c,tip.x,tip.y,pTime-.3,777,'#ffe988',28,520,-PI*.5,2.8);
      }
      // Dawn-gold screen radiance wash before Victory modal.
      const wash=clamp((pTime-1.15)/1.35)*.62;
      if(wash>0){
        c.fillStyle=`rgba(255,244,196,${wash.toFixed(3)})`;
        c.fillRect(0,0,W,H);
      }
    }
    c.restore();
  }

  private drawLandmarks(c:Brush,r:Run,shroudedOnly:boolean){
    const f=r.frontier;
    if(!f)return;
    const p=f.plan,t=r.time,sites=p.grid.sites,k=p.grid.padScale;
    for(const lm of f.landmarks){
      const {x,y}=sites[lm.cell];
      const inFog=!this.revealed.has(lm.cell);
      if(shroudedOnly!==inFog)continue;
      const col=lm.kind==='fissure'?'#ff5c1a':lm.kind==='wreck'?'#52efff':lm.kind==='conduit'?'#fff082':'#ffd04d';
      if(inFog){
        const ping=(t*.72+lm.cell*.17)%1;
        c.save();
        glow(c,x,y,62*k,col,.22+.14*sin(t*4+lm.cell));
        arc(c,x,y,(16+ping*44)*k,col,3*(1-ping),0,TAU,.82);
        oval(c,x,y,11*k,9*k,'#140d14cc');
        arc(c,x,y,11*k,col,2.4,0,TAU,.82);
        streak(c,x-18*k,y,x-8*k,y,col+'bb',2);
        streak(c,x+8*k,y,x+18*k,y,col+'bb',2);
        streak(c,x,y-15*k,x,y-7*k,col+'bb',2);
        streak(c,x,y+7*k,x,y+15*k,col+'bb',2);
        oval(c,x,y,3.5*k,3.5*k,col);
        if(f.onMission===lm){
          const size=(38+4*sin(t*5))*k;
          for(const dx of [-1,1])for(const dy of [-1,1]){
            streak(c,x+dx*size,y,x,y+dy*size,'#152132',10*k);
            streak(c,x+dx*size,y,x,y+dy*size,'#92faff',5*k);
          }
        }
        c.restore();
        continue;
      }
      const busy=p.road.includes(lm.cell)||!!r.tower(lm.cell);
      const quad=lm.kind==='fissure'?0:lm.kind==='wreck'?2:1;
      c.save();
      if(lm.kind==='fissure'){
        const pulse=.5+.5*sin(t*4.8+lm.cell);
        glow(c,x,y,138*k,'#ff4a0d',.38+.18*pulse,.72);
        if(lm.reclaimed){
          c.save();c.setLineDash([10,12]);c.lineDashOffset=-t*18;
          arc(c,x,y,152,'#ff772655',2.5,0,TAU,.82);
          c.restore();
        }
        c.globalAlpha=busy?.52:.95;
        landmarkSprite(c,this.landmarksImg,0,x,y-4*k,116*k);
        for(let i=0;i<5;i++){
          const u=(t*.9+i*.23+lm.cell*.1)%1;
          const ex=x+sin(t*3+i*2.1)*24*k,ey=y-4*k-u*64*k;
          oval(c,ex,ey,2.4*(1-u),3.6*(1-u),'#ffca4d');
        }
      }else{
        const age=t-lm.reclaimedAt;
        if(age>=0&&age<1.4){
          const ring=ease(age/.95);
          arc(c,x,y,(42+ring*120)*k,col,7*(1-ring),0,TAU,.75);
          glow(c,x,y,160*k,col,.68*(1-ring));
        }
        oval(c,x+3*k,y+14*k,50*k,27*k,'#170a0d8c');
        c.globalAlpha=busy?.26:lm.reclaimed?.88:1;
        landmarkSprite(c,this.landmarksImg,quad,x,y-8*k,118*k);
        if(!lm.reclaimed){
          glow(c,x,y-14*k,52*k,col,.4+.2*sin(t*6));
          arc(c,x,y+4*k,(48+4*sin(t*5))*k,col,3,0,TAU,.62);
        }else if(!busy){
          glow(c,x+6*k,y-28*k,28*k,col,.36+.22*sin(t*4+lm.cell));
        }
      }
      c.restore();
    }
  }

  gate(c:Brush,r:Run){
    const p=r.plan!,t=r.time,age=t-this.shiftedAt;
    const {x,y}=p.line[0];
    const flash=clamp(1-age*1.65),pulse=.5+.5*sin(t*5);
    const bossIncoming=r.enemies.some(e=>isBoss(e.kind))||isBoss(r.queue[0]?.kind??-1);
    const threat=bossIncoming?1.45:1;
    const k=p.grid.padScale;
    const scale=k*(p.editing?.84:1)*(.64+.36*ease(age*6)+.11*flash);
    const at=r.queue[0]?.at,charge=at===undefined?0:clamp(1-(at-r.elapsed)*3);
    c.save();c.translate(x,y);c.scale(scale,scale);
    c.save();
    c.scale(1,.62);
    for(let i=0;i<7;i++){
      const a=i*TAU/7+.28;
      const len=(98+noise(p.end*13+i)*48)*threat;
      const mx=cos(a+.14)*len*.52,my=sin(a+.14)*len*.52;
      const ex=cos(a)*len,ey=sin(a)*len;
      c.beginPath();c.moveTo(0,0);c.lineTo(mx,my);c.lineTo(ex,ey);
      c.strokeStyle='#1d050c';c.lineWidth=13;c.stroke();
      c.strokeStyle=bossIncoming?'#ff2230':'#ff4a12';c.lineWidth=4.5+1.8*pulse;c.stroke();
      c.strokeStyle='#ffde78';c.lineWidth=1.8;c.stroke();
    }
    c.restore();
    for(let i=0;i<5;i++){
      const u=(t*.42+i*.21)%1;
      const wx=(i-2)*26+sin(t*1.8+i)*14;
      const wy=16-u*126;
      cell(c,Cell.Smoke,wx,wy,42+u*44,u*1.2+i,sin(u*PI)*(bossIncoming?.5:.32));
    }
    oval(c,1,8,98,42,'#19040ec4');
    hellSigil(c,88*threat+6*pulse,t*(bossIncoming?1.6:1),bossIncoming?'#ff1e3a':'#ff331a',.58+.25*pulse+.3*charge);
    glow(c,0,2,162*threat,'#ff3707',.56+.18*pulse+.25*charge,.64);
    if(flash){
      arc(c,0,0,64+94*ease(1-flash),'#ffcf68',8*flash,0,TAU,.61);
      shower(c,0,0,age,p.end+891,'#ff5b06',26,345,-PI*.5,2.8);
    }
    cell(c,Cell.Gate,0,-31,158);
    glow(c,0,-18,96*threat,'#ff1d08',.46+.24*pulse+flash+.45*charge);
    if(charge>.25||bossIncoming){
      const hash=Math.floor(t*18);
      const count=bossIncoming?3:2;
      for(let i=0;i<count;i++){
        const a=noise(hash+i*17)*TAU;
        lightning(c,0,-22,cos(a)*68*threat,-22+sin(a)*46*threat,hash+i,3.5*Math.max(charge,.55),bossIncoming?'#ff2e44':'#ff4a18');
      }
    }
    for(let i=0;i<18;i++){
      const u=(t*.82+i*.31)%1,a=i*2.396+u*3.1,radius=u*44;
      oval(c,cos(a)*radius,-17+sin(a)*radius,1.6,3.4,'#ffbe28',a);
    }
    for(let i=0;i<14;i++){
      const u=(noise(i*613)+t*.82)%1;
      const dx=(i%2?1:-1)*(58+sin(t*5+i)*7+25*u);
      const ey=27-u*132;
      streak(c,dx,ey,dx+sin(t+i)*3,ey+10*u,'#ffbb34',3.2*(1-u));
    }
    c.restore();
  }

  roadObjects(c:Brush,r:Run,focus:Focus){
    const f=r.frontier!,t=r.time,sites=f.plan.grid.sites,k=f.plan.grid.padScale;
    const ambush=f.ambush;
    if(ambush&&!r.plan?.editing)sigil(c,ambush,t);
    for(const i of f.mines){
      const {x,y}=sites[i],spent=f.spent.has(i);
      const id=f.traps.get(i)??MINE,ink=reward(id).color;
      const active=f.activeTraps.get(i)??0;
      c.save();
      oval(c,x+2,y+4,28*k,18*k,'#191219cc');
      if(!spent||active){
        glow(c,x,y,58*k,ink,.95,.71);
        arc(c,x,y,(27+2.5*sin(t*5))*k,ink,2.2,0,TAU,.76);
      }else c.globalAlpha=.44;
      sprite(c,this.trapArt.get(id)!,x,y-2,(id===MINE?49:68)*k);
      if(!spent)glow(c,x,y-6,20*k,ink,.5+.5*cos(t*8));
      if(active){
        const radius=trapRadius(id),fade=Math.min(1,active*5);
        c.globalAlpha=fade;
        if(id===SNARE){
          // Volumetric electromagnetic Tesla cage & tractor vortex.
          const sy=.66,topY=y-112;
          glow(c,x,y,radius*1.08,'#28d7ff',.48,.68);
          oval(c,x,y,radius,radius*sy,'rgba(8,34,62,0.44)');
          // Ground anchor rings and rotating inner targeting reticle.
          arc(c,x,y,radius,'#48ebff',3.2,0,TAU,sy);
          c.save();c.setLineDash([12,10]);c.lineDashOffset=-t*42;
          arc(c,x,y,radius*.74,'#8ef6ff99',2.2,0,TAU,sy);
          c.restore();
          // Six perimeter pylon coordinates.
          const pylons:{bx:number,by:number,ty:number}[]=[];
          for(let j=0;j<6;j++){
            const a=j*TAU/6+t*.55;
            const bx=x+cos(a)*radius,by=y+sin(a)*radius*sy;
            pylons.push({bx,by,ty:by-112});
          }
          // Glowing ground hex coil spokes.
          for(let j=0;j<6;j++){
            const p0=pylons[j],p1=pylons[(j+1)%6];
            streak(c,x,y,p0.bx,p0.by,'#38d8ff66',2.5);
            streak(c,p0.bx,p0.by,p1.bx,p1.by,'#7cf6ff88',2);
          }
          // Six translucent vertical energy-wall facets with diagonal laser cross-hatching.
          for(let j=0;j<6;j++){
            const p0=pylons[j],p1=pylons[(j+1)%6];
            const wallG=c.createLinearGradient(0,p0.by,0,p0.ty);
            wallG.addColorStop(0,'rgba(40,215,255,0.22)');
            wallG.addColorStop(.5,'rgba(40,215,255,0.08)');
            wallG.addColorStop(1,'rgba(150,248,255,0.26)');
            c.fillStyle=wallG;
            c.beginPath();
            c.moveTo(p0.bx,p0.by);c.lineTo(p1.bx,p1.by);
            c.lineTo(p1.bx,p1.ty);c.lineTo(p0.bx,p0.ty);
            c.closePath();c.fill();
            streak(c,p0.bx,p0.by,p1.bx,p1.ty,'rgba(110,245,255,0.24)',1.2);
            streak(c,p1.bx,p1.by,p0.bx,p0.ty,'rgba(110,245,255,0.24)',1.2);
          }
          // Pylon beams, base anchors, and crackling upper containment chain lightning.
          const hash=Math.floor(t*18);
          for(let j=0;j<6;j++){
            const p0=pylons[j],p1=pylons[(j+1)%6];
            streak(c,p0.bx,p0.by,p0.bx,p0.ty,'rgba(40,215,255,0.42)',9);
            streak(c,p0.bx,p0.by,p0.bx,p0.ty,'#7ef6ff',3);
            streak(c,p0.bx,p0.by,p0.bx,p0.ty,'#efffff',1.2);
            oval(c,p0.bx,p0.by,5.5,3.5,'#b8ffff');
            glow(c,p0.bx,p0.ty,18,'#48ebff',.82);
            oval(c,p0.bx,p0.ty,4.5,4.5,'#f0ffff');
            if(j%2===hash%2){
              lightning(c,x,y-38,p0.bx,p0.ty,i*17+j+hash,2.6,'#4ceeff');
            }
            if((j+hash)%2===0){
              // Tight jagged containment arc along the upper hexagonal rim.
              const mx=(p0.bx+p1.bx)/2,my=(p0.ty+p1.ty)/2;
              const jx=(noise(i*37+j+hash)-.5)*14,jy=(noise(i*71+j+hash)-.5)*14;
              c.save();c.lineJoin='round';c.lineCap='round';
              c.beginPath();c.moveTo(p0.bx,p0.ty);c.lineTo(mx+jx,my+jy);c.lineTo(p1.bx,p1.ty);
              c.strokeStyle='#48ebff55';c.lineWidth=7;c.stroke();
              c.strokeStyle='#7cf6ff';c.lineWidth=2.6;c.stroke();
              c.strokeStyle='#f0ffff';c.lineWidth=1.1;c.stroke();
              c.restore();
            }
            // Mid-height horizontal containment band connecting the 6 pylons.
            streak(c,p0.bx,(p0.by+p0.ty)/2,p1.bx,(p1.by+p1.ty)/2,'rgba(110,248,255,0.28)',1.6);
          }
          // Double counter-rotating holographic lock-on ring at top of cage.
          glow(c,x,topY,radius*.95,'#38e0ff',.22,.66);
          arc(c,x,topY,radius,'#aef9ff',4,t*3.2,TAU*.84,sy);
          arc(c,x,topY,radius*.84,'#2ed2ff',2.6,-t*4.5,TAU*.72,sy);
          c.save();c.setLineDash([7,9]);c.lineDashOffset=t*38;
          arc(c,x,topY,radius*.58,'#d8ffffbb',2,0,TAU,sy);
          c.restore();
          // Suspended spinning tractor core & gyro arcs.
          glow(c,x,y-38,52,'#3ce8ff',.75);
          cell(c,Cell.Singularity,x,y-38,56,t*4,.78);
          cell(c,Cell.Plasma,x,y-38,44,-t*5,.82);
          arc(c,x,y-38,32,'#8cf8ff',2.2,t*3.4,TAU*.78,.45,t*1.2);
          arc(c,x,y-38,26,'#e8ffff',1.8,-t*4.2,TAU*.68,.45,-t*.9);
          for(let j=0;j<8;j++){
            const u=(t*1.45+j*.17+i*.11)%1;
            const a=j*2.4+t*2.2,rr=14+(1-u)*radius*.62;
            const sx=x+cos(a)*rr,syP=y-u*112+sin(a)*rr*.4;
            oval(c,sx,syP,2.1*(1-u*.4),3.8*(1-u*.4),j%2?'#e8ffff':'#4ceeff');
          }
          // Dual braided tractor bolts & stasis snare ring on each airborne target inside radius.
          for(const e of r.enemies){
            if(e.hp>0&&isAir(e.kind)&&Math.hypot(e.x-x,e.y-y)<radius){
              const ey=e.y-52;
              lightning(c,x,y-38,e.x,ey,hash+e.id*7,4.2,'#48e8ff');
              lightning(c,x,y-38,e.x,ey,hash+e.id*13+99,2.4,'#e8ffff');
              glow(c,e.x,ey,42,'#4ceeff',.72);
              arc(c,e.x,ey,34,'#9ef8ff',3.2,t*5,TAU*.84,.58,.35);
              arc(c,e.x,ey,26,'#e8ffff',2,-t*6,TAU*.76,.58,-.45);
              cell(c,Cell.Sparks,e.x,ey,58,t*8,.9);
            }
          }
        }else if(id===SAW){
          glow(c,x,y,radius,ink,.36);
          arc(c,x,y,radius,ink,3);
          cell(c,Cell.Blade,x,y-7,2*radius,t*14,1,.8);
          oval(c,x,y-7,27,22,'#211a1c');
          glow(c,x,y-7,39,'#ff2615',.92);
          for(let j=0;j<3;j++){
            const a=j*TAU/3+t*6,px=x+cos(a)*88,py=y+sin(a)*69;
            arc(c,x,y-7,94,'#ff6c29',5,a,.89,.8);
            shower(c,px,py,t%.24,i+j,'#ffb347',5,260,a+1.57,1.1);
          }
        }else if(id===CHRONO){
          // 3D temporal stasis dome & counter-rotating clockwork astrolabe.
          const sy=.66,domeH=radius*.72;
          glow(c,x,y,radius*1.12,'#1ee8d4',.42,.68);
          glow(c,x,y,radius*.52,'#ffd86b',.3,.68);
          oval(c,x,y,radius,radius*sy,'rgba(8,46,56,0.52)');
          // Expanding iridescent time-ripple rings.
          for(let j=0;j<2;j++){
            const u=(t*.62+j*.5)%1;
            arc(c,x,y,radius*(.22+u*.78),j?'#ffd86b':'#4ef8e0',2.8*(1-u),0,TAU,sy);
          }
          // Counter-rotating brass-gold clockwork astrolabe floor ring with 12 hour ticks.
          arc(c,x,y,radius,'#48f2d8',4,t*1.2,TAU*.86,sy);
          arc(c,x,y,radius*.82,'#ffd86b',2.6,-t*1.4,TAU,sy);
          for(let j=0;j<12;j++){
            const a=j*TAU/12-t*.45,major=j%3===0;
            const r0=radius*(major?.68:.74),r1=radius*.82;
            streak(c,x+cos(a)*r0,y+sin(a)*r0*sy,x+cos(a)*r1,y+sin(a)*r1*sy,major?'#fff3b8':'#ffd86bcc',major?3:1.8);
          }
          // Sweeping golden clock hands (slow forward hour hand + backward ticking minute hand).
          const hrA=t*.9-PI/2,minA=-Math.floor(t*4)*(TAU/24)-PI/2;
          streak(c,x,y,x+cos(hrA)*radius*.48,y+sin(hrA)*radius*.48*sy,'#ffe28a',4.2);
          streak(c,x,y,x+cos(minA)*radius*.68,y+sin(minA)*radius*.68*sy,'#88fff0',2.6);
          oval(c,x+cos(minA)*radius*.68,y+sin(minA)*radius*.68*sy,3.2,2.4,'#fffbe0');
          oval(c,x,y,6,4.2,'#ffd86b');
          // 3D hemispherical translucent stasis dome canopy.
          const peak=domeH*1.42,ctrl=peak*1.32;
          const domeG=c.createRadialGradient(x-radius*.24,y-peak*.58,radius*.06,x,y-peak*.18,radius*1.16);
          domeG.addColorStop(0,'rgba(210,255,250,0.34)');
          domeG.addColorStop(.48,'rgba(38,210,196,0.16)');
          domeG.addColorStop(.84,'rgba(255,212,102,0.18)');
          domeG.addColorStop(1,'rgba(72,242,216,0.38)');
          c.fillStyle=domeG;
          c.beginPath();
          c.ellipse(x,y,radius,radius*sy,0,0,PI);
          c.bezierCurveTo(x-radius,y-ctrl,x+radius,y-ctrl,x+radius,y);
          c.closePath();c.fill();
          // Latitude stasis rings & longitude meridian arches curving over the hemisphere.
          arc(c,x,y-peak*.36,radius*.93,'rgba(140,255,242,0.36)',1.8,0,TAU,sy*.72);
          arc(c,x,y-peak*.68,radius*.7,'rgba(255,224,132,0.42)',1.8,0,TAU,sy*.62);
          c.save();c.strokeStyle='rgba(120,255,240,0.3)';c.lineWidth=1.6;
          for(let j=0;j<4;j++){
            const mx=radius*cos(j*PI/4+t*.32);
            c.beginPath();
            c.moveTo(x+mx,y);
            c.bezierCurveTo(x+mx,y-ctrl*.92,x+mx*.2,y-peak,x,y-peak);
            c.bezierCurveTo(x-mx*.2,y-peak,x-mx,y-ctrl*.92,x-mx,y);
            c.stroke();
          }
          c.restore();
          // Crisp dome specular rim & apex crown glint.
          c.strokeStyle='#b4fff8d4';c.lineWidth=2.6;
          c.beginPath();
          c.moveTo(x-radius,y);
          c.bezierCurveTo(x-radius,y-ctrl,x+radius,y-ctrl,x+radius,y);
          c.stroke();
          glow(c,x,y-peak,32,'#8efff4',.45);
          gleam(c,x,y-peak,18+4*sin(t*5),'#eafffc',t*.6);
          // Nested intersecting teal-gold gimbal arcs hovering above altar.
          arc(c,x,y-46,radius*.5,'#ffd86b',2.3,t*2.4,TAU*.72,.5,.42);
          arc(c,x,y-46,radius*.41,'#64fff0',2,-t*3.1,TAU*.66,.5,-.48);
          // Floating holographic hourglass emblem at center.
          const hgY=y-52+sin(t*3)*4;
          glow(c,x,hgY,42,'#52fff0',.68);
          c.save();c.translate(x,hgY);c.scale(1.28,1.28);
          c.fillStyle='rgba(110,255,240,0.36)';c.strokeStyle='#ffd86b';c.lineWidth=2.1;
          c.beginPath();c.moveTo(-11,-18);c.lineTo(11,-18);c.lineTo(0,0);c.closePath();c.fill();c.stroke();
          c.beginPath();c.moveTo(-11,18);c.lineTo(11,18);c.lineTo(0,0);c.closePath();c.fill();c.stroke();
          streak(c,-14,-19,14,-19,'#ffe898',3.4);
          streak(c,-14,19,14,19,'#ffe898',3.4);
          c.fillStyle='#ffe898';
          c.beginPath();c.moveTo(-6,15);c.lineTo(6,15);c.lineTo(0,6);c.closePath();c.fill();
          gleam(c,0,0,15+4*sin(t*8),'#ffffff',t*1.6);
          c.restore();
          // Reverse-time golden & aqua sand motes drifting upward toward the apex.
          for(let j=0;j<14;j++){
            const u=(t*.75+j*.13+i*.09)%1;
            const a=j*2.39-t*1.8;
            const rr=radius*.68*(1-u*.65);
            const mx=x+cos(a)*rr,my=y-u*108+sin(a)*rr*.26;
            const col=j%3===0?'#fff4be':j%2?'#ffd86b':'#8efff4';
            if(j%3===0)gleam(c,mx,my,8*(1-u*.35),col,a);
            else oval(c,mx,my,2.5*(1-u*.3),3.2*(1-u*.3),col);
          }
          // Orbiting teal-gold stasis diamond ring around each living demon inside radius.
          for(const e of r.enemies){
            if(e.hp>0&&Math.hypot(e.x-x,e.y-y)<radius){
              const ey=e.y-22;
              arc(c,e.x,ey+18,24,'#4ef8e0',2.2,t*3,TAU*.84,.58);
              c.save();c.translate(e.x,ey);c.rotate(sin(t*2.4+e.id)*.16);
              c.strokeStyle='#ffd86b';c.lineWidth=2.2;
              c.beginPath();c.moveTo(0,-20);c.lineTo(18,0);c.lineTo(0,20);c.lineTo(-18,0);c.closePath();c.stroke();
              c.restore();
            }
          }
        }else if(id===PYRE){
          // Roaring consecrated hellfire vortex & celestial sun-altar.
          const sy=.64,topY=y-172;
          glow(c,x,y,radius*1.22,'#ff9a1c',.54,.66);
          glow(c,x,y,radius*.68,'#fff4b8',.58,.66);
          oval(c,x,y,radius*1.02,radius*sy,'rgba(44,14,4,0.52)');
          // Outer rotating 12-spike solar corona sun-rays.
          c.save();c.translate(x,y);c.scale(1,sy);c.rotate(t*.65);
          for(let j=0;j<12;j++){
            const a=j*TAU/12,inner=radius*.78,outer=radius*(j%2?1.08:1.22);
            c.fillStyle=j%2?'rgba(255,174,38,0.52)':'rgba(255,238,130,0.72)';
            c.beginPath();
            c.moveTo(cos(a-.14)*inner,sin(a-.14)*inner);
            c.lineTo(cos(a)*outer,sin(a)*outer);
            c.lineTo(cos(a+.14)*inner,sin(a+.14)*inner);
            c.closePath();c.fill();
          }
          c.restore();
          // Double-layered solar mandala over perimeter ember ring.
          c.save();c.translate(x,y);
          hellSigil(c,radius*.86,t*1.5,'#ffe46b',.92);
          c.restore();
          arc(c,x,y,radius,'#ffaa2c',3.6,0,TAU,sy);
          arc(c,x,y,radius*.54,'#fff6c8',2.6,-t*2.8,TAU*.82,sy);
          // Warm rising smoke wisps behind the solar pillar.
          for(let j=0;j<3;j++){
            const u=(t*.62+j*.33)%1;
            cell(c,Cell.Smoke,x+sin(t*2.2+j*2)*24,y-18-u*152,48+u*44,u*1.4+j,sin(u*PI)*.22);
          }
          // Towering tapering celestial white-gold fire pillar (smoothly pointed spire).
          const outerG=c.createLinearGradient(0,y+16,0,topY-16);
          outerG.addColorStop(0,'rgba(255,190,42,0.82)');
          outerG.addColorStop(.32,'rgba(255,140,22,0.52)');
          outerG.addColorStop(.72,'rgba(255,222,96,0.3)');
          outerG.addColorStop(1,'rgba(255,250,200,0)');
          c.fillStyle=outerG;
          c.beginPath();
          c.moveTo(x-64,y+10);
          c.quadraticCurveTo(x-42,y-76,x,topY-24);
          c.quadraticCurveTo(x+42,y-76,x+64,y+10);
          c.closePath();c.fill();
          const coreG=c.createLinearGradient(0,y+12,0,topY);
          coreG.addColorStop(0,'rgba(255,255,244,0.96)');
          coreG.addColorStop(.48,'rgba(255,244,172,0.8)');
          coreG.addColorStop(.82,'rgba(255,232,126,0.34)');
          coreG.addColorStop(1,'rgba(255,252,216,0)');
          c.fillStyle=coreG;
          c.beginPath();
          c.moveTo(x-28,y+10);
          c.quadraticCurveTo(x-16,y-80,x,topY-8);
          c.quadraticCurveTo(x+16,y-80,x+28,y+10);
          c.closePath();c.fill();
          // Helical vortex of 6 rising Flame & Boom tongues spiraling up the column.
          for(let j=0;j<6;j++){
            const u=(t*1.38+j/6)%1;
            const a=u*TAU*1.4+j*(TAU/6)+t*3.2;
            const spread=(1-u*.42)*42;
            const fx=x+cos(a)*spread,fy=y-6-u*148+sin(a)*8;
            const size=(58+28*sin(u*PI))*(1-u*.28);
            cell(c,j%3===0?Cell.Boom:Cell.Flame,fx,fy,size,sin(t*4+j)*.45,sin(u*PI)*.88);
          }
          // Streaming golden-white upward ember ribbons.
          for(let j=0;j<12;j++){
            const u=(t*1.75+j*.19+i*.07)%1;
            const a=j*1.9+u*4.2+t*2.6;
            const rr=(18+noise(j*31)*36)*(1-u*.3);
            const ex=x+cos(a)*rr,ey=y-u*162;
            const col=j%2?'#fff9c8':'#ffb22e';
            streak(c,ex,ey+14*(1-u*.4),ex+sin(a)*3,ey,col,3.4*(1-u*.5));
            oval(c,ex,ey,2.6*(1-u*.5),4*(1-u*.5),col);
          }
          // Incandescent golden solar flare halo crowning the pillar.
          glow(c,x,topY+24,96,'#ffca40',.7);
          glow(c,x,topY+22,52,'#fffce0',.78);
          cell(c,Cell.Flash,x,topY+22,74,t*2.4,.76);
          gleam(c,x,topY+22,42+8*sin(t*12),'#fffce0',t*1.4);
          // Purifying white-gold sear ring around every living demon inside radius.
          for(const e of r.enemies){
            if(e.hp>0&&Math.hypot(e.x-x,e.y-y)<radius){
              const sr=26+5*sin(t*14+e.id);
              glow(c,e.x,e.y+2,38,'#ffbc38',.45,.62);
              arc(c,e.x,e.y+2,sr,'#fff29e',3.2,0,TAU,.58);
            }
          }
        }else{
          glow(c,x,y,radius,ink,.36);
          arc(c,x,y,radius,ink,3);
        }
      }
      c.restore();
    }
    if(!isTrap(focus.gun)||r.plan?.editing)return;
    const radius=trapRadius(focus.gun),color=reward(focus.gun).color;
    const active=focus.pad>=0?focus.pad:focus.hover;
    for(const i of f.minePads){
      const {x,y}=sites[i],chosen=i===active;
      if(chosen){
        oval(c,x,y,radius,radius,color+'33');arc(c,x,y,radius,color,4);
        glow(c,x,y,84,'#34caff',.82);
      }
      oval(c,x,y,40*k,40*k,'#063140de');
      arc(c,x,y,39*k,'#60eeff',4*k);
      for(let n=0;n<4;n++)arc(c,x,y,47*k,'#eaffff',5*k,n*PI*.5+t*.84,.61);
      if(chosen)sprite(c,this.trapArt.get(focus.gun)!,x,y,72*k);
      else{
        streak(c,x-15*k,y,x+15*k,y,'#c8faff',7*k);
        streak(c,x,y-15*k,x,y+15*k,'#c8faff',7*k);
      }
    }
  }

  airdrop(c:Brush,r:Run){
    const age=r.time-r.frontier!.dropAt;
    if(age<0||age>1.42)return;
    const sites=r.plan!.grid.sites;
    const pads=r.plan!.road.map(i=>sites[i]);
    const xs=pads.map(p=>p.x),ys=pads.map(p=>p.y);
    const x=clamp((Math.min(...xs)+Math.max(...xs))*.5,280,W-280);
    const y=clamp((Math.min(...ys)+Math.max(...ys))*.5,275,H-160);
    c.save();c.translate(x,y);
    const crates:[dx:number,dy:number,delay:number,flare:string,seed:number][]=[
      [-148,18,0,'#ff5626',811],
      [0,-10,.07,'#ffcb3a',823],
      [148,20,.14,'#42ecff',839]
    ];
    for(const [dx,dy,delay,flare,seed] of crates){
      const release=age-.34-delay,impact=age-.74-delay;
      if(release>=0)delivery(c,this.crate,dx,dy,release,impact,flare,seed);
    }
    if(age<1.05)flyover(c,this.ship,age-.38);
    c.restore();
  }
}

function sigil(c:Brush,{x,y}:Point,t:number){
  c.save();c.translate(x,y);c.scale(1,.68);
  const pulse=(t*.95)%1;
  glow(c,0,0,155,'#9825ff',.74);
  oval(c,0,0,54,54,'#210536d8');
  hellSigil(c,62,t*1.4,'#ff6eff',.8);
  cell(c,Cell.Singularity,0,0,104,-t*2.1,.88);
  arc(c,0,0,56,'#ff99ff',3.2);
  arc(c,0,0,60+pulse*34,'#f9caff',4.2*(1-pulse));
  const hash=Math.floor(t*16);
  lightning(c,-36,0,36,-10,hash,2.6,'#e366ff');
  for(let i=0;i<7;i++){
    const a=i*TAU/7+t*.88;
    arc(c,0,0,64,'#ffaffd',4,a,.46);
    const u=(t*1.38+i*.29)%1;
    gleam(c,cos(a)*45,sin(a)*45-108*u,sin(u*PI)*11,'#fdd8ff',a);
  }
  c.restore();
}

function delivery(c:Brush,crate:HTMLImageElement,ox:number,oy:number,release:number,impact:number,flare:string,seed:number){
  const u=clamp(release/.40);
  const land=ease(impact*3.2),exit=1-clamp((impact-.36)*5);
  const x=ox-108*(1-u)**2,y=oy-182*(1-u*u)-Math.max(0,sin(impact*31))*11*(1-land);
  c.save();c.globalAlpha=exit;
  arc(c,ox,oy+14,68-16*u,flare,2.6,0,TAU,.55);
  for(let i=0;i<4;i++)arc(c,ox,oy+14,76-16*u,flare,4.5,release*4.2+i*PI/2,.72,.55);
  oval(c,x,oy+8,48,22,'#120f1b78');
  if(impact>=0){
    streak(c,ox,oy+4,ox,oy-230*land,flare+'66',36*(1-land*.45));
    streak(c,ox,oy+4,ox,oy-210*land,'#ffffffbb',8*(1-land*.5));
    arc(c,ox,oy+12,155*land,flare,9*(1-land),0,TAU,.58);
    for(let j=0;j<6;j++){
      const a=j*TAU/6+seed;
      cell(c,Cell.Dust,ox+96*land*cos(a),oy+10+48*land*sin(a),58+46*land,a+land*.68,.8*(1-land));
    }
    shower(c,ox,oy,impact,seed,flare,16,280,-PI*.5,2.8);
  }
  glow(c,ox,oy+4,142,flare,.78*land);
  c.translate(x,y);c.rotate(-.28*(1-u));
  if(impact<0&&u>.45){
    glow(c,0,26,48,flare,.65);
    oval(c,0,34,16,8,'#fff5d0bb');
  }
  sprite(c,crate,0,-10,104-14*u);
  if(impact>=0){
    glow(c,0,-8,78,flare,.82*land);
    gleam(c,0,-8,132*land*land,'#fffadb',-.09);
  }
  c.restore();
}

function flyover(c:Brush,ship:HTMLImageElement,release:number){
  const x=2900*release-125,y=-175-238*release-610*Math.max(0,release)**2;
  c.save();c.translate(x,y);
  oval(c,3,188,205,80,'#1a101768',-.12);
  c.rotate(-.085-Math.max(0,release)*.39);
  arc(c,48,0,126,'#b8f6ff38',4,PI*.65,PI*.7,.95);
  for(const sign of [-1,1]){
    const heat=1+.12*sin(78*release+sign),dy=sign*68;
    for(let i=0;i<6;i++){
      const far=-150-i*92;
      streak(c,far,dy,far-98,dy,'#5acbff48',22-3.5*i);
      streak(c,far,dy,far-98,dy,'#d0fcff96',6.5-i);
    }
    glow(c,-177,dy,124,'#38a6ff',.92,.45);
    oval(c,-188,dy,85*heat,16,'#3ad6ffc4');
    oval(c,-177,dy,62*heat,9,'#f2ffff');
  }
  sprite(c,ship,0,0,382);
  for(const sign of [-1,1])glow(c,-149,sign*68,65,'#86fbff',.84);
  c.restore();
}

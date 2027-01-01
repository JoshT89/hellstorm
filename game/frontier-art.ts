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
        glow(c,x,y,radius,ink,.36);
        arc(c,x,y,radius,ink,3);
        if(id===SNARE){
          for(let j=0;j<6;j++){
            const a=j*TAU/6+t*.65,px=x+cos(a)*radius,py=y+sin(a)*radius;
            streak(c,px,py,px,py-78,'#4dedff77',4);
            lightning(c,x,y-18,px,py-78,i+j+Math.floor(t*16),3,'#52eeff');
          }
          arc(c,x,y-78,radius,'#b6ffff',4,t*4,TAU*.86);
          for(const e of r.enemies)if(isAir(e.kind)&&Math.hypot(e.x-x,e.y-y)<radius)
            lightning(c,x,y-14,e.x,e.y-56,Math.floor(t*20)+e.id,6,'#bbffff');
        }else if(id===SAW){
          cell(c,Cell.Blade,x,y-7,2*radius,t*14,1,.8);
          oval(c,x,y-7,27,22,'#211a1c');
          glow(c,x,y-7,39,'#ff2615',.92);
          for(let j=0;j<3;j++){
            const a=j*TAU/3+t*6,px=x+cos(a)*88,py=y+sin(a)*69;
            arc(c,x,y-7,94,'#ff6c29',5,a,.89,.8);
            shower(c,px,py,t%.24,i+j,'#ffb347',5,260,a+1.57,1.1);
          }
        }else if(id===CHRONO){
          // Iridescent teal-gold temporal stasis dome with counter-rotating hourglass arcs.
          oval(c,x,y,radius,radius*.66,'#18706e44');
          arc(c,x,y,radius,'#48f2d8',4,t*1.6,TAU*.82,.66);
          arc(c,x,y,radius*.72,'#ffd86b',3,-t*2.4,TAU*.72,.66);
          arc(c,x,y,radius*.45,'#c6fff8',2.5,t*3.8,TAU*.58,.66);
          for(let j=0;j<6;j++){
            const a=j*TAU/6-t*1.2;
            gleam(c,x+cos(a)*radius*.65,y+sin(a)*radius*.42-18*sin(t*4+j),12,'#d4fff6',a);
          }
        }else if(id===PYRE){
          // Towering white-gold consecrated fire pillar & rotating angelic sun-sigil!
          hellSigil(c,radius*.85,t*1.4,'#ffe46b',.86);
          streak(c,x,y+10,x,y-145,'#ffca4055',68);
          streak(c,x,y+10,x,y-135,'#fff9d6aa',26);
          for(let j=0;j<8;j++){
            const u=(t*1.9+j*.19)%1;
            const ex=x+sin(t*6+j*2.1)*38;
            const ey=y-u*125;
            oval(c,ex,ey,6*(1-u),10*(1-u),j%2?'#fff6b0':'#ffae28');
          }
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

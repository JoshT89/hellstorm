import {useEffect,useRef,useState} from 'react';
import {RotateCcw} from 'lucide-react';
import {Run,type Unit} from '../game/sim';
import {loadArt} from '../game/paint';
import {drawDemonPortrait} from '../game/demons';
import {drawTurret} from '../game/turrets';
import {foes,guns,isAir} from '../game/data';
import {glow,noise,oval,warmAtlas,type Brush} from '../game/ink';
import {Stage} from '../game/stage';
import {audio} from '../game/audio';
import {isTrap,reward,SNARE,MINE} from '../game/frontier';
import {sites} from '../game/route';
import {detonate} from '../game/attacks';

const shots=[6,2,1,2,4,1,2,11,1,1,3,3,3,2,2,2,2,3,2,4];
const width=540,height=314;
function ambient(c:Brush,time:number,color:string){
  glow(c,270,155,276,color,.19);
  for(let i=0;i<24;i++){
    const u=(noise(i+5)+time*.31)%1;
    const x=width*noise(i*105)+Math.sin(i+time)*12;
    const y=height*(1-u);
    oval(c,x,y,1.4,Math.sin(u*Math.PI)*4,color,.42);
  }
}

type Art=ReturnType<typeof loadArt>;
function monster(c:Brush,art:Art,e:Unit,t:number,gore:boolean){
  const k=e.kind;
  e.age=t+1.3;
  e.pulse=(t+1.3)%(k===6?2:4);
  const charging=k===9&&e.age%5>=3.8;
  const frenzy=(k===7||k===11||k===16)&&t%4>2;
  e.hp=e.max*(frenzy?.4:1);
  if(k===15)e.shield=1;
  if(k===18)e.molted=t%5>2.5;
  if(k===19)e.aegis=t%4>2?1:0;
  e.dist=t*foes[k].speed;
  if(k===9)e.dist+=foes[k].speed*1.35*(Math.floor(e.age/5)*1.2+Math.max(0,e.age%5-3.8));
  if(k===7||k===11)e.dist+=foes[k].speed*(k===7?1:.48)*(Math.floor(t/4)*2+Math.max(0,t%4-2));
  c.save();
  c.translate(260+(charging?29:0)+Math.sin(.9*t)*15,isAir(k)?283:262);
  const scale=(isAir(k)?209:223)/foes[k].size;
  c.scale(scale,scale);
  drawDemonPortrait(c,e,art.foes[k],t,gore);
  c.restore();
}

// A miniature range uses the actual tower targeting, recoil, projectiles,
// impacts and sound bank. It never touches the player's run or saved data.
function range(k:number,audible:boolean,art:Art){
  const r=new Run(0,false,1);
  r.build(0,k);
  const tower=r.towers[0];
  const close=k===4||k===10||k===13;
  const multi=k===3||k===8||k===11||k>=12;
  tower.x=close?925:980;tower.y=224;
  const count=k===8||k===17?4:k===3||k>=12&&k!==15&&k!==16?3:k===11?2:1;
  const start=close?741:k===1?745:699;
  for(let i=0;i<count;i++){
    const e=r.spawn(k===12?3:multi?[0,1,7,0][i]:2,210-i);
    e.x=start+[0,-47,53,38][i];
    e.y=222+[0,-59,-93,46][i];
    e.max=e.hp=k===1?40:k===6?101:Math.ceil(guns[k].damage*(k===0?3.2:k===7?14:k===10?1.84:k===11?2.4:1));
  }
  const stage=r.listener=new Stage();
  stage.audible=audible;
  stage.showcase=true;
  let fired=0;
  return (c:Brush,t:number,gore:boolean)=>{
    const dt=t-r.time;
    r.advanceEffects(dt);
    for(const e of r.enemies){
      e.age=t;
      e.dist+=dt*(e.slow>0?24:68);
      e.flash-=dt;
      e.x+=dt*(e.slow>0?4:15);
    }
    if(fired<shots[k]&&t>=.45+fired*guns[k].delay){
      r.fire(tower);
      fired++;
      r.enemies=r.enemies.filter(e=>e.hp>0);
    }
    stage.update(r,gore);
    c.save();
    c.translate(-566,0);
    stage.ground(c,t,gore);
    const draw=(e:Unit)=>drawDemonPortrait(c,e,art.foes[e.kind],t,gore);
    stage.dying(draw);
    for(const e of r.enemies)draw(stage.visible(e));
    drawTurret(c,tower,art.guns[k],t,stage.poses.get(tower));
    stage.air(c,t,gore);
    c.restore();
  };
}

function trapRange(id:number,audible:boolean,art:Art){
  const r=new Run(0,false,1,true,true),f=r.frontier!;
  const pad=f.minePads[0],site=sites[pad];
  f.deck=[id];f.choose(id,pad);
  const stage=r.listener=new Stage();
  stage.showcase=true;stage.audible=audible;
  if(audible)r.sound=audio.cue;
  for(let i=0;i<3;i++){
    const e=r.spawn(id===SNARE?3:0,0);
    e.x=site.x-170-i*64;e.y=site.y+i*16-18;
  }
  return (c:Brush,t:number,gore:boolean)=>{
    const dt=Math.min(.05,t-r.time);
    r.advanceEffects(t-r.time);
    for(const e of r.enemies){
      e.age=t;e.slow-=dt;
      e.x+=dt*(e.slow>0?72:142);
    }
    f.checkMines(dt);
    r.enemies=r.enemies.filter(e=>e.hp>0);
    stage.update(r,gore);
    c.save();c.translate(270-site.x,179-site.y);
    stage.ground(c,t,gore);
    art.frontier!.roadObjects(c,r,{pad:-1,hover:-1,gun:-1,target:false,aim:null});
    for(const e of r.enemies)drawDemonPortrait(c,e,art.foes[e.kind],t,gore);
    for(const fx of r.effects)if(fx.type==='mine')detonate(c,fx.x,fx.y,fx.duration-fx.left,fx.seed,1.16);
    stage.air(c,t,gore);
    c.restore();
  };
}

export function Showcase({enemy,index,gore}:{enemy:boolean;index:number;gore:boolean}){
  const canvas=useRef<HTMLCanvasElement>(null);
  const [replay,again]=useState(0);
  const name=enemy?foes[index].name:reward(index).name;
  useEffect(()=>{
    const c=canvas.current!.getContext('2d')!;
    const trap=!enemy&&isTrap(index);
    const demo=new Run(0,false,1,trap,trap);
    const subject=demo.spawn(enemy?index:0);
    subject.x=subject.y=0;
    const art=loadArt(demo);
    const assets=[warmAtlas(),enemy?art.foes[index]:trap?art.foes[0]:art.guns[index],art.foes[0],art.foes[1],art.foes[2],art.foes[3],art.foes[7]];
    let start=-1,lastLoop=-1,frame=0;
    let draw:ReturnType<typeof range>|undefined;
    const animate=(now:number)=>{
      frame=requestAnimationFrame(animate);
      if(assets.some(img=>!img.complete))return;
      if(start<0){
        start=now;
        if(enemy)audio.demon(index,'spawn',0);
      }
      const time=(now-start)/1000;
      c.setTransform(2,0,0,2,0,0);
      c.lineCap='round';c.lineJoin='round';
      c.clearRect(0,0,width,height);
      ambient(c,time,enemy?'#fe4215':reward(index).color);
      if(enemy){
        monster(c,art,subject,time,gore);
      }else{
        const cycle=trap?(index===MINE?2.5:4.2):2.26+(shots[index]-1)*guns[index].delay;
        const loop=Math.floor(time/cycle);
        if(lastLoop!==loop){
          lastLoop=loop;
          draw=(trap?trapRange:range)(index,loop===0,art);
        }
        draw!(c,time%cycle,gore);
      }
    };
    frame=requestAnimationFrame(animate);
    return ()=>cancelAnimationFrame(frame);
  },[enemy,index,gore,replay]);
  return <button className="showcase" onClick={()=>again(n=>n+1)} aria-label={'Replay '+name+' preview'}>
    <canvas ref={canvas} width={width*2} height={height*2}/>
    <span><RotateCcw size={14}/>Replay</span>
  </button>;
}

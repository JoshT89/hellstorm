import {useEffect,useReducer,useRef,useState, type MouseEvent} from "react";
import {Pause, Shield, Skull, X, Crosshair, Zap, FastForward, Target, CircleHelp, Settings as Cog, RotateCcw, Home, ChevronRight, ChevronsUp, Map, Swords, Play, Cpu, AlertTriangle, Link2} from "lucide-react";
import { guns, foes, isBoss, levels, mods, powers, targets, waveThreats, W,H, type Options } from "../game/data";
import {Route,Move,Sun,ZoomIn,ZoomOut} from "lucide-react";
import {LevelMeter,FrontierOrders,SupplyChoice,FieldReport} from "./drops";
import {Camera} from "../game/camera";
import {MUTATIONS,evolutions} from "../game/expedition";
import {AMMO,isTrap} from "../game/frontier";
import type {Checkpoint,Gains,Loadout} from "../game/career";
import type {ResearchLevels} from "../game/research";
import {RoadGrid,RoadOrders,RoadTools} from "./route-controls";
import {square} from "../game/planning";
import {artillery} from "../game/supply";
import {Run, stats, type Tower} from "../game/sim";
import {loadArt,paint,type Focus} from "../game/paint";
import {audio} from "../game/audio";
import {IconBtn,MusicModeBtn,Settings,Cost,Primary,Sprite,Stars} from "./common";

type Props={
  mission:number; endless:boolean; custom:boolean; frontier:boolean; purge?:boolean; difficulty:number; options:Options;
  research?:ResearchLevels; toggle:(key:keyof Options)=>void;
  deploy:(i:number)=>void; record:(run:Checkpoint,prev?:Checkpoint)=>Gains; loadout?:Loadout; edit:()=>void;
  home:()=>void; missions:()=>void; openResearch:()=>void;
};
type Panel="pause"|"settings"|"help"|"forecast"|"quit"|"restart"|"mod"|null;
function streakTitle(count:number,classical:boolean){
  if(classical){
    if(count>=28)return 'Symphony of gore';
    if(count>=18)return 'Opus magnum';
    if(count>=10)return 'Bravissimo';
    return 'Magnifico';
  }
  if(count>=28)return 'Hellstorm';
  if(count>=18)return 'Demonic carnage';
  if(count>=10)return 'Slaughter';
  return 'Bloodbath';
}

function Upgrade({r,t,close,refresh,move}:{r:Run;t:Tower;close:()=>void;refresh:()=>void;move?:()=>void}){
  const g=guns[t.kind],{price,power,range,min,delay}=stats(t);
  const blocked=r.plan&&!r.plan.canSell(t);
  const nextHeavy=stats({...t,level:t.level+1,path:t.level===1?1:t.path});
  const nextRapid=stats({...t,level:t.level+1,path:t.level===1?2:t.path});
  return <div className="upgrade">
    <div className="row"><label>Level {t.level} / 3</label><IconBtn icon={X} label="Close tower" action={close}/></div>
    <div className="unit"><Sprite i={t.kind} kind="a"/><div><h3>{g.name}</h3><small>{t.path===1?'Heavy':t.path===2?'Rapid':g.tag}</small></div></div>
    {(t.kills>0||(t.damage??0)>0)&&<div className="unit-telemetry">
      <span><b>{Math.round(t.damage??0).toLocaleString()}</b> dmg</span>
      <span><b>{t.kills}</b> slain</span>
    </div>}
    {t.crossfire&&<div className="synergy-pill">Crossfire · +18% rate</div>}
    {t.sightline&&<div className="synergy-pill">Straight lane · +20% damage</div>}
    {t.linkedPair&&<div className="synergy-pill"><Link2 size={13}/>Fire-control linked{t.linkHaste?` (+${Math.round(t.linkHaste*100)}% rate)`:''}</div>}
    {(t.stun??0)>0&&<div className="emp-pill"><AlertTriangle size={13}/>EMP disrupted ({t.stun!.toFixed(1)}s)</div>}
    <p>{t.kind===2&&'Ground targets only. '}{t.evolution?evolutions[t.kind][t.evolution-1][1]:r.frontier&&t.kind===2?'Avoid the red zone. +25% damage to chilled demons.':min?"Red marks the blind spot. Green shows where shells can land.":g.desc}</p>
    <div className="numbers">{[['Hit',power],['Range',min?min+'–'+range:range],['Rate',(1/delay).toFixed(1)+'/s']].map(([a,b])=><div key={a}><small>{a}</small><strong>{b}</strong></div>)}</div>
    <button className="option" onClick={()=>{t.target=(t.target+1)%4;refresh()}}><Target/>Target <b>{targets[t.target]}</b><ChevronRight/></button>
    {t.level===3?<label><ChevronsUp/>{t.evolution?evolutions[t.kind][t.evolution-1][0]:"Max level"}</label>:(t.level===2?
      r.frontier?evolutions[t.kind]:[['Overclock',`Hit ${power}→${nextHeavy.power} · Range ${range}→${nextHeavy.range}`]]:
      [['Heavy',`+90% dmg · Hit ${power}→${nextHeavy.power}`],['Rapid',`+45% rate · ${(1/delay).toFixed(1)}→${(1/nextRapid.delay).toFixed(1)}/s`]]
    ).map(([title,desc],i)=>
      <button key={i} className="option boost" disabled={price>r.money} onClick={()=>{r.upgrade(t,i+1);refresh()}}>
        <div>{title}<small>{desc}</small></div><Cost n={price}/>
      </button>)}
    {r.frontier?<button className="option" disabled={r.phase!=='build'||blocked||!r.frontier.ready} onClick={move}><Move/>{blocked?'Supports artillery':r.phase!=='build'?'Move between waves':'Move tower'}</button>:
    <button className="option sell" disabled={blocked} onClick={()=>{r.sell(t);close()}}>{blocked?'Supports artillery':<>Sell <Cost n={r.refund(t)}/></>}</button>}
  </div>;
}

export function Battle({mission,endless,custom,frontier,purge=false,difficulty,options,research,toggle,deploy,record,home,missions,openResearch,loadout,edit}:Props){
  const [r]=useState(()=>new Run(mission,endless,difficulty,custom,frontier,Math.random()*4294967296,research,loadout,purge));
  const [rewards,report]=useState<string[]>([]);
  const [camera]=useState(()=>new Camera());
  const [scout,scouting]=useState(false);
  const [earnedIntel,setEarnedIntel]=useState(0);
  const f=r.frontier;
  const p=r.plan;
  const [focus]=useState<Focus>(()=>({pad:-1,hover:-1,gun:-1,target:false,aim:null}));
  const [panel,overlay]=useState<Panel>(null),[speed,rate]=useState(1),[inspect,look]=useState(-1);
  const [showResult,setShowResult]=useState(false);
  const [,refresh]=useReducer(n=>n+1,0);
  const canvas=useRef<HTMLCanvasElement>(null);
  const [control]=useState(()=>({panel,speed,options,record}));
  useEffect(()=>{Object.assign(control,{panel,speed,options,record})},[control,panel,speed,options,record]);
  const build=r.phase==="build",won=r.phase==="victory",t=r.tower(focus.pad);
  const [dragging,setDragging]=useState(false);
  const drafting=!!f?.drafting&&!f.flying&&!scout&&(focus.gun<0||dragging);
  const g=guns[inspect>=0?inspect:focus.gun];
  useEffect(()=>{focus.preview=inspect},[focus,inspect]);
  function clear(){
    if(f)f.moving=undefined;
    focus.pad=focus.gun=focus.hover=-1;focus.target=false;focus.aim=null;look(-1);refresh();
  }
  function showCards(){clear();scouting(false)}
  function pick(id:number){
    if(!f?.drafting||!f.deck.includes(id))return;
    camera.reset();clear();scouting(false);focus.gun=id;refresh();
  }
  function place(){
    if(!f||focus.gun<0)return;
    if(f.moving?f.move(focus.pad):f.choose(focus.gun,focus.pad)){
      clear();scouting(false);camera.reset();
    }
  }
  function relocate(){
    if(!t||!f?.relocate(t))return;
    camera.reset();focus.gun=t.kind;focus.pad=focus.hover=-1;refresh();
  }
  function selectGun(i:number){
    if(p?.editing)return;
    if(p&&focus.pad!==-1&&!t&&!p.allows(focus.pad,i))clear();
    if(t)clear();
    focus.target=false;
    if(focus.pad!==-1&&r.build(focus.pad,i)){clear();return}
    focus.gun=i===focus.gun?-1:i;
    refresh();
  }
  function selectPad(i:number){
    if(focus.target)return;
    if(f){
      if(f.flying)return;
      if(focus.gun>=0){
        if(f.canPlace(focus.gun,i)){focus.pad=i;refresh()}
      }else if(r.tower(i)){focus.pad=focus.pad===i?-1:i;refresh()}
      return;
    }
    if(focus.pad===i){clear();return}
    if(r.tower(i))focus.gun=-1;
    else if(focus.gun!==-1&&r.build(i,focus.gun)){clear();return}
    focus.pad=i;
    refresh();
  }
  function confirm(){
    if(f?f.plan.confirmPiece():p?.lock()){clear();audio.cue("build")}
  }
  function start(){if(build){if(p?.editing){confirm();return}if(f&&!f.ready)return;clear();r.begin();refresh()}}
  function power(i:number){
    if(r.phase!=="wave"||r.charge[i])return;
    if(i===0){
      const target=!focus.target;
      clear();focus.target=target;
    }else r.activate(1);
    refresh();
  }
  function dragCard(id:number,e:MouseEvent,end:boolean){
    if(!f||!canvas.current)return;
    if(id<0){setDragging(false);showCards();return}
    if(focus.gun!==id)pick(id);
    const pt=position(e);
    let best=91,at=-1;
    r.pads.forEach((pad,i)=>{
      const d=Math.hypot(pt.x-pad.x,pt.y-pad.y);
      if(d<best&&f.canPlace(id,i)){best=d;at=i}
    });
    focus.pad=focus.hover=at;
    setDragging(!end);
    if(end){
      if(at<0)showCards();
      else if(!f.plan.blocksExit(id,at))place();
      else refresh();
    }else refresh();
  }
  function position(e: MouseEvent){
    const rect=canvas.current!.getBoundingClientRect();
    return {x:(e.clientX-rect.left)*W/rect.width,y:(e.clientY-rect.top)*H/rect.height};
  }
  function escape(){
    if(r.complete||panel==="mod")return;
    if(panel)overlay(panel==="pause"||panel==="forecast"?null:"pause");
    else if(drafting)scouting(true);
    else if(p?.editing&&p.cancellable){p.cancel();clear()}
    else if(focus.target||focus.pad!==-1||focus.gun!==-1)clear();
    else overlay("pause");
  }
  useEffect(()=>{
    function keys(e:KeyboardEvent){
      if(e.repeat||e.metaKey||e.ctrlKey||e.altKey||r.complete)return;
      if(dragging)return;
      if(e.key==="Escape")escape();
      if(panel)return;
      if(f?.flying&&e.code==="Space"){e.preventDefault();f.skipFlight();refresh();return}
      if(drafting){
        if(/^[1-3]$/.test(e.key))pick(f!.deck[Number(e.key)-1]);
        if(e.code==='KeyR'){f!.redraw();refresh()}
        return;
      }
      if(p?.editing){
        if(e.code==="Backspace"||e.code==="KeyZ"){e.preventDefault();p.undo();refresh()}
        if(f&&e.code==="KeyR"){e.preventDefault();f.plan.cycle();refresh()}
        if(e.code==="Space"){e.preventDefault();confirm()}
        return;
      }
      if(e.code==="Space"){
        e.preventDefault();
        if(f&&focus.gun>=0)place();else if(build)start();else overlay("pause");
      }
      if(e.code==="KeyQ")power(0);
      if(e.code==="KeyE")power(1);
      if(e.code==="KeyF")rate(speed%3+1);
      if(!f&&/^[1-9]$/.test(e.key))selectGun(Number(e.key)-1);
    }
    window.addEventListener("keydown",keys);
    return ()=>window.removeEventListener("keydown",keys);
  });
  useEffect(()=>{
    const c=canvas.current!.getContext("2d")!,art=loadArt(r);
    const viewport=c.canvas.parentElement!;
    let frame=0,prev=performance.now(),last=0,remaining=0,finishAt=0,modAt=0;
    let previous:Checkpoint|undefined;
    r.sound=audio.cue;
    const hide=()=>{if(document.hidden&&!r.complete&&!control.panel)overlay("pause")};
    document.addEventListener("visibilitychange",hide);
    function tick(now:number){
      const {panel,speed,options}=control;
      // Fixed simulation ticks keep targeting and fire rates consistent across displays.
      const dt=Math.min(.1,Math.max(0,(now-prev)/1000));
      const paused=panel||(f&&r.tower(focus.pad)&&!r.complete);
      remaining=paused?0:Math.min(.25,remaining+dt*(f&&r.phase==='build'?1:speed));
      prev=now;
      audio.combat=!paused&&r.phase==="wave";
      audio.intensity=!paused&&r.phase==="wave"&&(r.enemies.some(e=>isBoss(e.kind))||r.lives<=r.maxLives*.45||r.streak>=12)?1:0;
      if(!panel){
        art.stage.speed=speed;
        while(remaining>=1/60){
          if(r.complete)r.advanceEffects(1/60);
          else {
            const wave=r.wave;
            r.step(1/60,options.auto);
            if(f&&r.phase==='build'&&f.dropAt===r.time){
              camera.reset();focus.pad=focus.gun=focus.hover=-1;scouting(false);
            }
            if(f&&wave!==r.wave)focus.pad=-1;
          }
          art.stage.update(r,options.gore);
          remaining-=1/60;
        }
        if(r.needsMod){
          if(!modAt)modAt=r.time+.64;
          if(r.time>=modAt)overlay("mod");
        }
        if(r.phase!=="wave")focus.target=false;
        const kick=options.shake?r.shake*.5:0;
        const dx=Math.sin(now*.17)*kick,dy=Math.cos(now*.14)*kick;
        if(f)camera.frame(viewport,r,dt,dx,dy);
        else viewport.style.transform=kick?"translate("+dx+"px,"+dy+"px)":"";
        paint(c,r,art,focus,options);
        if(!paused&&now-last>=100){refresh();last=now}
        if((r.complete&&!finishAt)||(!r.complete&&r.cleared>(previous?.cleared??0))){
          const check:Checkpoint={mission,difficulty,operation:r.loadout?.operation,tour:r.loadout?.tour,endless,
            mode:r.purge?'purge':f?'frontier':r.plan?'custom':'classic',won:r.phase==='victory',stars:r.stars,
            kills:r.kills,cleared:r.cleared,reclaimed:f?.reclaimedCount??0,guns:r.towers.map(t=>t.kind),contractWon:f?.contractWon};
          const signal=check.contractWon&&!previous?.contractWon;
          const gains=control.record(check,previous);
          previous=check;
          const news=[...gains.unlocks.map(id=>guns[id].name+' unlocked'),...gains.promotions.map(id=>guns[id].name+' mastery up')];
          if(gains.promotion)news.unshift('Promoted to '+gains.promotion);
          if(signal)news.unshift('Signal secured +30 Intel');
          if(f){f.news=news;f.goal=gains.goal}
          if(news.length)report(old=>[...new Set([...old,...news])]);
          setEarnedIntel(total=>total+gains.intel);
          if(r.complete){
            finishAt=r.time+1.15;
          }
        }
      }
      if(!finishAt||r.time<finishAt)frame=requestAnimationFrame(tick);
      else {audio.combat=false;audio.intensity=0;setShowResult(true)}
    }
    frame=requestAnimationFrame(tick);
    return ()=>{cancelAnimationFrame(frame);r.listener=undefined;audio.combat=false;audio.intensity=0;document.removeEventListener("visibilitychange",hide)};
  },[control,endless,focus,r,f,camera,mission,difficulty]);

  const rear=artillery.includes(focus.gun);
  const post=p?.free.get(focus.pad);
  const order=p&&focus.gun>=0?(rear?
    ([...p.free.values()].some(slot=>slot.type==='rear')?'Choose a gold rear mount':r.towers.length?'Build a front tower with space behind':'Build a front tower first'):
    'Choose a + beside the road'):'Choose a + pad to build';
  const status=focus.target?"Choose a strike location":g&&r.money<g.cost?"Need "+(g.cost-r.money)+" more credits":
    focus.pad!==-1?(post?post.type==='rear'?'Select a rear weapon':'Select a front weapon':"Select a defence to build"):focus.gun!==-1?order:!r.towers.length?"Select a + pad to build":
    build?"Select a tower to upgrade":"Defend the bunker";
  const boss=r.enemies.find(e=>isBoss(e.kind));
  const remaining=r.queue.length+r.enemies.length;
  return <>
    <div className={'battle'+(f?' frontier':'')} inert={!!panel||r.complete||drafting} onContextMenu={e=>{e.preventDefault();clear()}}>
      <header className="hud">
        <div className="location"><label>{r.operation?"Challenge":endless?"Endless":"Mission 0"+(mission+1)}</label><h3>{r.map.name}</h3></div>
        {f&&<LevelMeter r={r}/>}
        <div className={'health'+(r.lives<r.maxLives*.5?' danger':r.lives<r.maxLives*.7?' warn':'')}>
          <Shield fill="currentColor"/>
          <div>
            <small>Bunker</small>
            <strong>{r.lives}<em>/{r.maxLives}</em></strong>
            <div className="hull-bar" aria-hidden><i style={{width:(100*r.lives/Math.max(1,r.maxLives))+'%'}}/></div>
          </div>
        </div>
        <div className="bank"><small>Credits</small><Cost n={r.money}/></div>
        <div className="kill-count"><Skull/><div><small>Slain</small><strong>{r.kills}</strong></div></div>
        <MusicModeBtn classical={options.classical} toggle={()=>{if(!options.music)toggle('music');toggle('classical')}}/>
        <button className="speed" onClick={()=>rate(speed%3+1)} aria-label={"Speed "+speed+"x"} title="Change speed (F)"><FastForward fill="currentColor"/>{speed}×</button>
        <IconBtn label="Pause" icon={Pause} action={()=>overlay("pause")}/>
      </header>
      <div className="field" style={f?{'--ground':'url(/'+r.map.art+'-open.webp)'} as React.CSSProperties:undefined}
        onWheel={e=>{if(f&&!p?.editing&&!f.flying){camera.wheel(e.deltaY);refresh()}}}>
        <div className={'board'+(p?' custom':'')+(focus.target?' aiming':'')} style={{backgroundImage:'url(/'+r.map.art+(p?'-open':'')+'.webp)'}}
          onPointerDown={e=>{if(f&&!p?.editing)camera.down(e.pointerId,e.clientX,e.clientY)}}
          onPointerMove={e=>{if(f&&!p?.editing&&camera.drag(e.pointerId,e.clientX,e.clientY))e.currentTarget.setPointerCapture(e.pointerId)}}
          onPointerUp={e=>camera.up(e.pointerId)} onPointerCancel={e=>camera.up(e.pointerId)}
          onClickCapture={e=>{if(f&&camera.dragged&&e.detail){e.stopPropagation();camera.dragged=false}}}
          onMouseMove={e=>{if(focus.target)focus.aim=position(e)}}
          onMouseLeave={()=>{focus.aim=null;focus.hover=-1}}
          onClick={e=>{if(focus.target)r.activate(0,position(e));if(f&&focus.gun>=0){focus.pad=-1;refresh()}else clear()}}>
          <canvas width={W} height={H} ref={canvas} aria-label="Battlefield"/>
          {p?.editing?<RoadGrid plan={p} refresh={refresh}/>:r.pads.map(({x,y},i)=>{
            const unit=r.tower(i);
            if(f?(focus.gun>=0?!f.canPlace(focus.gun,i):!unit):p&&!unit&&(!p.free.has(i)||focus.gun>=0&&!p.allows(i,focus.gun)))return null;
            const site=isTrap(focus.gun)?'Trap site '+square(i,p?.grid):p?(p.free.get(i)?.type==='rear'?'Rear mount ':'Front mount ')+square(i,p.grid):'Build on pad '+(i+1);
            return <button className={'pad'+(unit?' filled':'')} aria-label={unit?guns[unit.kind].name+' level '+unit.level+', '+(p?square(i,p.grid):'pad '+(i+1)):site} key={i}
              style={{left:x/W*100+'%',top:y/H*100+'%'}}
              onPointerEnter={()=>focus.hover=i} onPointerLeave={()=>focus.hover=-1}
              onFocus={e=>{if(e.target.matches(':focus-visible'))focus.hover=i}} onBlur={()=>focus.hover=-1}
              onClick={e=>{e.stopPropagation();selectPad(i)}}/>;
          })}
          {!f&&!focus.target&&focus.gun>=0&&<div className="order-hint"><b>{status}</b></div>}
        </div>
        {f&&<div className="visor-frame" aria-hidden><i/><i/><i/><i/></div>}
        {r.purge&&!r.complete&&<div className="purge-hud-pill"><Sun size={14}/>{r.purging?'PURGING HELLGATE...':'Divine Light · '+f!.plan.lightDistance+' tiles'}</div>}
        {boss&&<div className="boss"><div style={{width:100*boss.hp/boss.max+'%'}}/><b>{foes[boss.kind].name} · {foes[boss.kind].trait}</b></div>}
        {r.alert&&<div className="boss-alert" style={{'--alert':r.alert.color} as React.CSSProperties}><AlertTriangle/><div><b>{r.alert.title}</b><small>{r.alert.subtitle}</small></div></div>}
        {r.streak>=5&&<div className={'streak-pill'+(options.classical?' classical':'')} key={Math.floor(r.streak/5)}>
          <strong>{streakTitle(r.streak,options.classical)}</strong><span>×{r.streak}</span>
        </div>}
        {f&&<>
          {!p?.editing&&!f.flying&&<IconBtn icon={camera.zoom?ZoomOut:ZoomIn} label={camera.zoom?'Fit map':'Zoom in'} action={()=>{camera.toggle();refresh()}}/>}
          {!boss&&!r.alert&&!t&&!f.flying&&<div className={'field-cue'+(f.pressure&&build?' danger':'')}>
            {f.plan.forkPreview?'Fork · 1 in 3 main-lane troops take the shortcut':
              p?.editing?(p.warning||f.plan.road.length+' tiles · '+(f.onMission?'Reach ◇ '+square(f.onMission.cell)+' by wave 6 · +30 Intel':'Draw from the portal or rotate')):
              focus.gun>=0&&f.plan.blocksExit(focus.gun,focus.pad)?'Blocks portal growth · Move or confirm':
              focus.target?'Tap to strike':focus.gun>=0?focus.gun>=AMMO?'Apply bonus or return to choices':isTrap(focus.gun)?'Choose a ring on the road':rear?'Choose a gold rear mount':'Choose a + beside the road':
              build&&f.pressure?'Gate burn −'+f.pressure+' HP · Extend to '+f.required+' tiles':
              build&&f.risk?'Extra '+f.bounty[1]+' × '+foes[f.bounty[0]].name+' · Survive for +95 credits':camera.zoom?'Drag to pan':f.ambush?'Ambush · Second portal active':!build?remaining+' hostiles left':f.drafting?'Inspect a tower':f.elite?MUTATIONS[f.variant].desc:f.plan.expandable?'Extend toward a beacon for salvage':'Tap a tower to upgrade'}
          </div>}
        </>}
      </div>
      {f?<FrontierOrders r={r} focus={focus} auto={options.auto} showCards={showCards} confirm={place}
          clear={()=>{camera.reset();clear()}} refresh={refresh} forecast={()=>overlay('forecast')} start={start} power={power}/>:p?.editing?<RoadOrders plan={p} refresh={refresh}/>:<div className="orders">
        <button className="forecast" onClick={()=>overlay("forecast")} title="Preview enemies">
          <div>
            <small>{build?'Incoming':'In combat'}</small>
            <strong>Wave {r.number}<em>/{endless?'∞':r.map.waves.length}</em></strong>
            <span className="threat-badges">{waveThreats(r.groups).map(b=><i key={b.label} className={'tb tb-'+b.tone}>{b.label}</i>)}</span>
          </div>
          <div className="icons">{r.groups.slice(0,4).map(([type],i)=><Sprite kind="h" key={i} i={type}/>)}</div><CircleHelp/>
        </button>
        {p&&build?<button className="edit-route" onClick={()=>{clear();p.edit();refresh()}}><Route/><span>Edit route<small>{p.road.length} / {p.budget} tiles</small></span></button>:<div className="powers">{powers.map((p,i)=>
          <button className={(!i&&focus.target)||(i&&r.boost>0)?"hot":""} title={p.desc} disabled={build||!!r.charge[i]} key={i} onClick={()=>power(i)}>
            {i?<Zap/>:<Crosshair/>}<span>{p.name}<small>{i===1&&r.boost>0?Math.ceil(r.boost)+'s active':r.charge[i]>0?Math.ceil(r.charge[i])+'s':'Ready'}</small></span><kbd>{p.key}</kbd>
          </button>)}</div>}
      </div>}
      {f?t&&<div className={'tower-float'+(t.x<W/2?' opposite':'')}><Upgrade r={r} t={t} close={clear} refresh={refresh} move={relocate}/></div>:p?.editing?<RoadTools plan={p} confirm={confirm}/>:<aside className="arsenal">
        {t?<Upgrade r={r} t={t} close={clear} refresh={refresh}/>:<>
          <div className="row shop-title"><h3><Swords/>Arsenal</h3>{focus.pad!==-1||focus.gun!==-1||focus.target?<IconBtn icon={X} label="Cancel selection" action={clear}/>:<small>{guns.length} units</small>}</div>
          <div className="rack" onMouseLeave={()=>look(-1)}>
            {guns.map((item,i)=><button className={(focus.gun===i?'armed ':'')+(r.money<item.cost?'poor':'')}
              disabled={!!post&&!p?.allows(focus.pad,i)} aria-label={item.name+' '+item.cost} key={i} onPointerEnter={e=>{if(e.pointerType==='mouse'||post)look(i)}} onPointerLeave={e=>{if(e.pointerType!=='mouse')look(-1)}} onFocus={e=>{if(e.target.matches(':focus-visible'))look(i)}} onBlur={()=>look(-1)}
              onClick={()=>selectGun(i)}>
              <Sprite i={i} kind="a"/>{p&&artillery.includes(i)&&<ChevronsUp className="rear-badge" aria-hidden/>}<Cost n={item.cost}/>
            </button>)}
          </div>
          <div className="tip">
            {g?<><div className="row"><b>{g.name}</b><small>{g.tag}</small></div><p>{g.desc}</p></>:<><b>{status}</b><p>{focus.target?powers[0].desc:p?(post?.type==='rear'?'Hellfire, Longshot or Barrage.':'Gold chevrons mark rear weapons. Green shows road coverage.'):'Protect the bunker. Earn credits for each kill.'}</p></>}
          </div>
        </>}
        {build?<button className="launch primary" onClick={start}><Play fill="currentColor"/>Start wave {options.auto&&!!r.wave?Math.ceil(r.countdown):''}</button>:
          <div className="launch running"><div style={{width:100*(1-r.queue.length/r.total)+'%'}}/><b>{focus.target?'Aim orbital strike':remaining===1?'1 hostile left':remaining+' hostiles left'}</b></div>}
      </aside>}
    </div>
    {drafting&&!panel&&<SupplyChoice r={r} dragging={dragging} drag={dragCard} pick={pick} inspect={()=>scouting(true)} refresh={refresh}/>}
    {(panel||showResult)&&<div key={panel??"result"} className="curtain" role="dialog" aria-modal="true">
      {panel==='settings'?<Settings options={options} toggle={toggle} close={()=>overlay("pause")}/>:<div className="slab modal">
        <label>{r.map.name} &nbsp; / &nbsp; {levels[difficulty]}</label>
        {panel==="mod"?<>
          <h2>Field upgrade</h2>
          <p>Wave 3 clear. Choose one free upgrade for the rest of this run.</p>
          {mods.map(({name,desc},i)=><button className="option mod" key={name} onClick={()=>{r.install(i);overlay(null);refresh()}}>
            {i===0?<Crosshair/>:i===1?<Swords/>:<Shield/>}
            <span>{name}<small>{desc}</small></span>
          </button>)}
        </>:r.complete?<><h2>{won?r.purge?'BREACH PURGED':r.operation?'Challenge clear':mission===3?'Olympus reclaimed':'Mission clear':endless?'Last stand':'Bunker lost'}</h2>
          {won&&<Stars count={r.stars}/>}
          <p>{won?r.map.ending:r.defeatHint||(endless?'The line held for '+r.cleared+' waves. Your best run is saved on this device.':'The gate has fallen. Try a Frostbite tower beside a Hellfire, and use Overdrive when the horde closes in.')}</p>
          <div className="numbers"><div><small>Waves</small><strong>{r.cleared}</strong></div><div><small>Slain</small><strong>{r.kills}</strong></div><div><small>Best streak</small><strong>{r.bestStreak}</strong></div><div><small>Bunker</small><strong>{r.lives}/{r.maxLives}</strong></div></div>
          {earnedIntel>0&&!f&&<div className="intel-reward"><Cpu size={18}/><span>Earned <b>+{earnedIntel} Intel</b> for Mars Command R&amp;D</span></div>}
          {f&&<FieldReport r={r} intel={earnedIntel}/>}
          {f?.goal&&<p>Next · {f.goal}</p>}
          {!!rewards.length&&<p className="op-news">{rewards.join(' · ')}</p>}
          <Primary label={won?r.operation?'Challenges':mission<3?'Next briefing':'Campaign':'Retry'} go={won?missions:()=>deploy(mission)}/>
            {won&&f&&<button className="option" onClick={()=>deploy(mission)}><RotateCcw/>Run again · New seed</button>}
          <button className="option" onClick={edit}><Swords/>Armoury</button>
          <button className="option" onClick={openResearch}><Cpu/>Mars Command R&amp;D</button>
          <button className="option" onClick={home}><Home/>Main menu</button>
        </>:panel==="pause"?<>
          <h2>Paused</h2>
          {r.operation&&<p>{r.operation.rule}</p>}
          {f&&<FieldReport r={r}/>}
          {r.mod>=0&&<p><b>{mods[r.mod].name}</b> · {mods[r.mod].desc}</p>}
          <Primary label="Resume" go={()=>overlay(null)}/>
            {f&&<button className="option" aria-pressed={options.auto} onClick={()=>toggle('auto')}><FastForward/>Auto waves · {options.auto?'On':'Off'}<small>3s after planning</small></button>}
          <button className="option" onClick={()=>overlay("help")}><CircleHelp/>How to play</button>
          <button className="option" onClick={()=>overlay("settings")}><Cog/>Settings</button>
          <button className="option" onClick={()=>overlay("restart")}><RotateCcw/>Restart</button>
          <button className="option" onClick={()=>overlay("quit")}><Home/>Main menu</button>
        </>:panel==="forecast"?<>
          <h2>Wave {r.number}</h2>
          {f?.ambush&&<p>Ambush! Every third regular enemy enters through the purple portal partway down your road.</p>}
          {f?.elite&&<p>{MUTATIONS[f.variant].name} · {MUTATIONS[f.variant].desc} +25 credits on kill.</p>}
          {f?.plan.fork&&<p>One in three non-boss troops from the main portal takes the shortcut.</p>}
          {!!f?.pressure&&<p>Extend to {f.required} tiles to prevent {f.pressure} gate damage.</p>}
          {r.groups.map(([type,n],i)=><div className="enemy-row" key={i}><Sprite kind="h" i={type}/><div><b>{n} × {foes[type].name}</b><p>{foes[type].desc}</p></div></div>)}
          <Primary label="Back to battle" go={()=>overlay(null)}/>
        </>:panel==="help"?<>
          <h2>How to play</h2>
          {f?<><p>Tap a crate to preview or drag a weapon onto a mount. R swaps hands. Survey trades your drop for two road tiles and 65 credits. Risk adds a pack for 95 credits on survival.</p>
          <p>Tap a + beside the road to preview a front tower. Gold mounts behind it support artillery. Mortars cannot aim inside the red ring. Place traps on the road. Spike mines and Hell Saw hit ground troops. Sky Snare catches flyers. Each trap rearms every wave.</p>
          <p>Roads on two sides give a gun +18% fire rate. Rear guns covering three straight tiles gain +20% damage. A fork pays 100 credits but leaves a shortcut open. Short roads cost health at wave end.</p>
          <p>Spend credits on upgrades. Choose an evolution at level three. Tap a tower to pause combat and inspect it. Move towers for free between waves. Move artillery before its supporting tower.</p>
          <p>After each wave, extend from the red portal with up to two more tiles, or save them. Drag a path or preview and rotate a piece. Every fourth wave opens a second portal halfway along your road.</p></>:p?<><p>Tap waypoints or drag from the gate. Reach the blue bunker and confirm. After each wave you earn two road tiles, up to 24. Use Edit route to add bends, or tap an earlier road tile to redraw from there.</p>
          <p>Place a front tower beside the road. Gold chevrons mark mounts one tile behind a front tower for Hellfire, Longshot and Barrage. Green shows road coverage. The mortar cannot aim inside the red ring.</p>
          <p>Keep every rear gun connected. Sell it first if you need to move its support. Sales return all credits before wave one and 80% thereafter.</p></>:<p>Choose a defence and a + pad in either order. The ring shows its range. Tap a built tower to upgrade it, change targeting or sell for 80%.</p>}
          <p>Tap the wave preview to study incoming demons. Keep them out of the bunker. A boss gets through and the mission ends.</p>
          <p><b>Q</b> targets an orbital blast. <b>E</b> doubles all fire rates for 8 seconds. These powers recharge during combat.</p>
          <p><b>Space</b> starts a wave or pauses. <b>F</b> cycles speed. <b>Esc</b> cancels a selection or pauses.</p>
          <Primary label="Back" go={()=>overlay("pause")}/>
        </>:<>
          <h2>{panel==="quit"?"Leave battle?":"Restart?"}</h2>
          <p>This run will end. Rewards from cleared waves are saved.</p>
          <Primary label="Keep playing" go={()=>overlay(null)}/>
          <button className="option" onClick={panel==="quit"?home:()=>deploy(mission)}><Map/>{panel==="quit"?"Leave battle":"Restart"}</button>
        </>}
      </div>}
    </div>}
  </>;
}

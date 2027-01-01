"use client";

import {useEffect,useState} from 'react';
import {Infinity as Loop, BookOpen, Cpu, Settings as Cog, Volume2, VolumeX, Play, ChevronsRight, Maximize, Minimize, Crosshair, Skull, Shield, LockKeyhole, Sun, Swords} from 'lucide-react';
import {foes,guns,isBoss,levels,missions,fresh,defaults, type Profile,type Options} from '../game/data';
import {audio} from '../game/audio';
import {Back, Cost, IconBtn, MusicModeBtn, Primary, Settings, Sprite, Stars} from './common';
import {Battle} from './battle';
import {Showcase} from './showcase';
import {ResearchLab} from './research-lab';
import {nextCost,rankOf,researchNodes,spentIntel,type ResearchId} from '../game/research';
import {tour} from '../game/expedition';
import {migrate,bank,career,operations,prepare,type Checkpoint} from '../game/career';
import {Armoury,Challenges,LoadoutBar} from './armoury';
import {artillery} from '../game/supply';
import {radius,minimum} from '../game/planning';
import {encounters,dropSprite,isTrap,MINE,SNARE,SAW,CHRONO,PYRE,reward,trapRadius} from '../game/frontier';

const saveKey="hellfront.2089.v1";
type Screen='home'|'campaign'|'endless'|'research'|'codex'|'settings'|'battle'|'armoury'|'challenges';
const buttons=[
  {label:'Campaign',Icon:Play,to:'campaign'},
  {label:'Endless mode',Icon:Loop,to:'endless'},
  {label:'Challenges',Icon:Swords,to:'challenges'},
  {label:'Armoury',Icon:Cpu,to:'armoury'},
  {label:'Codex',Icon:BookOpen,to:'codex'},
  {label:'Settings',Icon:Cog,to:'settings'}
] as const;

function Embers(){
  return <div aria-hidden className="embers">{Array.from({length:64},(_,i)=>
    <i key={i} style={{left:(i*61%101)+'%',bottom:((i*37)%89-15)+'%',animationDuration:(3+(i%13)*.43)+'s',animationDelay:-(i*13%17)+'s',width:2+i%4}}/>)}</div>
}
function Codex({back,gore,custom}:{back:()=>void;gore:boolean;custom:boolean}){
  const [tab,change]=useState(0),[index,pick]=useState(0);
  const enemy=tab===2,trap=tab===1;
  const ids=trap?[MINE,SNARE,SAW,CHRONO,PYRE]:[...(enemy?foes:guns).keys()];
  const g=guns[index],e=foes[index],kind=enemy?"h":trap?"d":"a";
  const current=enemy?e:reward(index);
  const near=minimum(index,custom);
  const detail=enemy?[["Base HP",e.hp],["Speed",e.speed],["Base hit",e.hit]]:
    trap?[["Targets",index===SNARE?"Air":index===CHRONO||index===PYRE?"All":"Ground"],["Radius",trapRadius(index)],["Duration",index===MINE?"Burst":index===SNARE?"4s":index===CHRONO?"4.5s":index===PYRE?"3.5s":"3s"]]:
    [["Damage",g.damage],["Range",(near?near+'–':'')+radius(index,custom)],["Rate",(1/g.delay).toFixed(1)+"/s"]];
  return <section className="inner codex">
    <Back go={back}/>
    <div className="row heading"><h1>Codex</h1><div className="tabs">{['Guns','Traps','Demons'].map((name,i)=>
      <button key={i} className={tab===i?'on':''} aria-pressed={tab===i} onClick={()=>{change(i);pick(i===1?MINE:0)}}>{i===0?<Crosshair/>:i===1?<Shield/>:<Skull/>}{name}</button>)}</div></div>
    <div className="codex-body">
      <div className={'collection'+(trap?' trap-list':'')}>{ids.map(i=><button key={i} className={index===i?'chosen':''} onClick={()=>pick(i)}>
        <Sprite i={isTrap(i)?dropSprite(i):i} kind={kind}/><b>{enemy?foes[i].name:reward(i).name}</b>
      </button>)}</div>
      <article className="slab entry">
        <Showcase enemy={enemy} index={index} gore={gore}/>
        <div className="row"><label>{enemy?(isBoss(index)?'BOSS · ':'')+e.trait:reward(index).tag}</label>{trap?<small>Frontier drop</small>:!enemy&&<Cost n={g.cost}/>}</div>
        <h2>{current.name}</h2>
        <p>{current.desc}{trap?' Place on a free road tile between the portal and bunker.':!enemy&&custom&&(' '+(artillery.includes(index)?
          'Place behind a frontline tower.'+(near?' Cannot target inside the red ring.':''):'Build directly beside the road.'))}</p>
        {enemy&&(e.weak||e.resist)&&<div className="rx-tags">
          {e.weak&&<span className="rx-weak"><b>Weak:</b> {e.weak}</span>}
          {e.resist&&<span className="rx-resist"><b>Resists:</b> {e.resist}</span>}
        </div>}
        <div className="numbers">{detail.map(([title,val])=><div key={title}><small>{title}</small><strong>{val}</strong></div>)}</div>
      </article>
    </div>
  </section>
}
function Briefing({second,toggleTour,save,endless,selected,select,difficulty,mode,toggleResearch,openResearch,edit,go,back}:{
  second:boolean;toggleTour:()=>void;
  edit:()=>void;
  save:Profile;endless:boolean;selected:number;select:(i:number)=>void;difficulty:(i:number)=>void;
  mode:(custom:boolean,frontier?:boolean,purge?:boolean)=>void;toggleResearch:()=>void;openResearch:()=>void;go:()=>void;back:()=>void;
}){
  const theatres=second?missions.map((level,i)=>({...level,...tour[i]})):missions;
  const m=theatres[selected]??theatres[0];
  const invested=spentIntel(save.research);
  const purge=!!save.purge;
  return <section className="inner briefing">
    <div className="row">
      <Back go={back}/>
      <div className="brief-top-tools">
        <button className="brief-rd" onClick={openResearch}><Cpu size={16}/>R&amp;D Lab · {save.intel} Intel</button>
        <label>{purge?<Sun/>:endless?<Loop/>:<Swords/>}{purge?'Divine Purge':endless?'Endless mode':'Campaign'}</label>
      </div>
    </div>
    <div className="row heading">
      <h1>{purge?'Select breach':endless?'Choose arena':second?'Return tour':'Select mission'}</h1>
      <div className="tabs">{levels.map((name,i)=><button key={i} className={save.difficulty===i?'on':''} onClick={()=>difficulty(i)}>{name}</button>)}</div>
    </div>
    {save.frontier&&!endless&&!purge&&<button className="tour-switch" disabled={!save.stars[0]} onClick={toggleTour}>
      {second?'← First tour':save.stars[0]?'Return tour →':'Clear '+missions[0].name+' to unlock the return tour'}
      <small>{second?'10 waves per mission · +80 Intel per first clear':'4 additional missions'}</small>
    </button>}
    <div className="missions four-maps">{theatres.map((level,i)=>{
      const locked=second?!save.stars[i]:!endless&&!purge&&i>0&&!save.stars[i-1];
      const bossIcon=[9,10,11,19][i]??11;
      const purgeBest=save.purgeBest?.[i]??0;
      return <button disabled={locked} key={i} className={selected===i?'chosen':''} onClick={()=>select(i)}>
        <div className="map-art" style={{backgroundImage:'url(/'+level.art+(save.custom||save.frontier||purge?'-open':'')+'.webp)'}}>
          <Sprite kind="h" i={bossIcon}/>
          <label>{locked?<LockKeyhole size={17}/>:'0'+(i+1)}</label>
        </div>
        <div className="mission-info">
          <small>{level.place}</small><h3>{level.name}</h3>
          <div className="row">{locked?<small>Clear {missions[second?i:i-1].name}</small>:purge?<small>{purgeBest?'Purged · '+purgeBest+'w':'Connect to Light'}</small>:endless?<small>Best wave &nbsp; {(save.frontier?save.frontierBest:save.custom?save.routeBest:save.best)[i]}</small>:<><small>{!second&&save.frontier?encounters(level.waves,i).length:level.waves.length} waves</small><Stars count={second?save.career?.tour?.[i]??0:save.stars[i]}/></>}</div>
        </div>
      </button>
    })}</div>
    <div className="mode-choice">
      <div className="tabs">
        <button aria-pressed={!purge&&save.frontier} className={!purge&&save.frontier?'on':''} onClick={()=>mode(true,true,false)}>Frontier</button>
        <button aria-pressed={purge} className={'purge-tab'+(purge?' on':'')} onClick={()=>mode(true,true,true)}><Sun size={14}/>Divine Purge</button>
        <button aria-pressed={!purge&&!save.frontier&&save.custom} className={!purge&&!save.frontier&&save.custom?'on':''} onClick={()=>mode(true,false,false)}>Build your route</button>
        <button aria-pressed={!purge&&!save.frontier&&!save.custom} className={!purge&&!save.frontier&&!save.custom?'on':''} onClick={()=>mode(false,false,false)}>Classic</button>
      </div>
      <p>{purge?'Bigger 14×8 battlefield, smaller roads & ALL 20 weapons! Extend your road to the glowing Divine Light to unleash a purging beam and shatter the Hellgate.':save.frontier?'Lengthen the road to prevent gate burn. Corners boost fire rate. Straight roads boost rear guns.':save.custom?'Shape the road between waves. Connect artillery to your front line.':'Use a fixed road and build any weapon on the marked pads.'}</p>
      {(invested>0||(save.career?.waves??0)>=5||career(save).mastery.some(n=>n>=3))&&<button className={'rd-toggle'+(save.useResearch?' on':'')} onClick={toggleResearch}>
        <Cpu size={15}/>R&amp;D {save.useResearch?'Active':'Off'}
      </button>}
    </div>
    {save.frontier&&!purge&&<LoadoutBar save={save} open={edit}/>}
    <div className="brief slab">
      <div><label>{purge?<Sun/>:<Shield/>}{purge?'Purge orders':endless?'Survival orders':'Mission brief'}</label>
        <p>{purge?'A radiant Divine Light spire shines across the shrouded Martian map. Earn +3 free road tiles every wave and weave your highway straight into the Light to obliterate the Hellgate (+90 Intel first purge).':endless?'Hold '+m.name+' for as many waves as you can. A boss arrives every fifth wave. Each breach costs integrity. One boss through the gate ends the run.':m.story}</p>
      </div>
      <Primary go={go} label={purge?'Start Purge':'Deploy'}/>
    </div>
  </section>
}

export default function Game(){
  const [screen,show]=useState<Screen>("home"),[save,set]=useState(fresh),[loaded,ready]=useState(false);
  const [selected,select]=useState(0),[endless,loop]=useState(false),[session,restart]=useState(0);
  const [second,setTour]=useState(false);
  const [challenge,choose]=useState(0),[op,operation]=useState<number>();
  const [origin,from]=useState<Screen>('home'),[labOrigin,labFrom]=useState<Screen>('home');
  function edit(){from(screen==='battle'?'home':screen);show('armoury')}
  function lab(){labFrom(screen==='battle'?'home':screen);show('research')}
  const [full,fullscreen]=useState(false),[storage,stored]=useState(true);
  useEffect(()=>{
    try{
      const s=JSON.parse(localStorage.getItem(saveKey)||'null');
      if(s&&Array.isArray(s.stars)&&Array.isArray(s.best))set(migrate({...fresh,...s,options:{...defaults,...s.options}}));
    }catch{stored(false)}
    ready(true);
    const sync=()=>fullscreen(!!document.fullscreenElement);
    sync();document.addEventListener("fullscreenchange",sync);
    return ()=>document.removeEventListener("fullscreenchange",sync);
  },[]);
  useEffect(()=>{
    audio.sound=save.options.sound;
    audio.music=save.options.music;
    audio.classical=save.options.classical;
    if(loaded)try{localStorage.setItem(saveKey,JSON.stringify(save))}catch{stored(false)}
  },[loaded,save]);
  useEffect(()=>{
    const esc=(e:KeyboardEvent)=>{if(e.key==="Escape"&&screen!=="battle")show("home")};
    window.addEventListener("keydown",esc);return ()=>window.removeEventListener("keydown",esc);
  },[screen]);
  function toggle(key:keyof Options){
    set(prev=>({...prev,options:{...prev.options,[key]:!prev.options[key]}}));
  }
  function buyResearch(id:ResearchId){
    set(prev=>{
      const cost=nextCost(prev.research,id);
      if(cost===null||prev.intel<cost)return prev;
      audio.cue('build');
      return {
        ...prev,
        intel:prev.intel-cost,
        research:{...prev.research,[id]:rankOf(prev.research,id)+1}
      };
    });
  }
  function resetResearch(){
    set(prev=>{
      const refund=spentIntel(prev.research);
      if(!refund)return prev;
      audio.cue('deal');
      return {...prev,intel:prev.intel+refund,research:{}};
    });
  }
  function open(to:Screen){
    if(to==='armoury'){edit();return}
    if(to==="endless"||to==="campaign"){
      setTour(false);loop(to==="endless");
      select(to==="endless"?0:Math.min(missions.length-1,save.stars.filter(Boolean).length));
    }
    show(to);
  }
  function deploy(i:number,trial?:number){operation(trial);select(i);restart(n=>n+1);show("battle")}
  function record(run:Checkpoint,prev?:Checkpoint){
    const next=bank(save,run,prev);
    set(next.save);
    return next.gains;
  }
  const canAffordRD=researchNodes.some(n=>{
    const c=nextCost(save.research,n.id);
    return c!==null&&save.intel>=c;
  });
  const home=()=>show("home");
  const main=screen==="home";
  return <main className={main?'home':screen==='battle'?'combat':'sub'} onPointerDownCapture={()=>audio.unlock()} onKeyDownCapture={()=>audio.unlock()} onClickCapture={e=>{
    if((e.target as HTMLElement).closest('button'))audio.cue('click')
  }}>
    {screen!=='battle'&&<><div className="poster"/><Embers/></>}
    {main&&<>
      <div className="front">
        <h1 className="brand" aria-label="Hellfront Mars 2089"><span className="title-art"/><span className="subtitle"><i/>Mars 2089<i/></span></h1>
        <nav className="menu">{buttons.map(({label,Icon,to},i)=>
          <button onClick={()=>open(to)} key={to} className={i===0?'start':''}>
            <Icon className="menu-icon" fill={i===0?'currentColor':'none'}/>{label}
            {to==='armoury'&&canAffordRD&&<span className="menu-pip">{save.intel}</span>}
            {i===0?<ChevronsRight strokeWidth={3.5}/>:to==='armoury'&&canAffordRD?null:<i/>}
          </button>)}</nav>
      </div>
      <div className="version"><i/>V.6.0 · Abyssal Bestiary</div>
      <div className="utilities">
        <MusicModeBtn classical={save.options.classical} toggle={()=>{
          set(prev=>({...prev,options:{...prev.options,music:true,classical:!prev.options.classical}}));
        }}/>
        <IconBtn icon={save.options.sound||save.options.music?Volume2:VolumeX} label={save.options.sound||save.options.music?"Mute all":"Enable audio"} action={()=>{
          const on=!(save.options.sound||save.options.music);set({...save,options:{...save.options,sound:on,music:on}});
        }}/>
        {loaded&&document.fullscreenEnabled&&<IconBtn icon={full?Minimize:Maximize} label={full?"Exit full screen":"Full screen"} action={()=>{void (full?document.exitFullscreen():document.documentElement.requestFullscreen()).catch(()=>{})}}/>}
      </div>
    </>}
    {screen==="settings"&&<Settings options={save.options} toggle={toggle} close={home}/>}
    {screen==="research"&&<ResearchLab intel={save.intel} research={save.research} totalKills={save.totalKills} buy={buyResearch} reset={resetResearch} back={()=>show(labOrigin)}/>}
    {screen==="armoury"&&<Armoury save={save} back={()=>show(origin)} research={lab} change={deck=>set({...save,career:{...career(save),deck}})} challenge={n=>{choose(n);show('challenges')}}/>}
    {screen==="challenges"&&<Challenges save={save} back={home} edit={edit} selected={challenge} choose={choose} difficulty={difficulty=>set({...save,difficulty})} start={()=>{loop(false);deploy(operations[challenge].map,challenge)}}/>}
    {screen==="codex"&&<Codex back={home} gore={save.options.gore} custom={save.custom||save.frontier}/>}
    {(screen==="campaign"||screen==="endless")&&<Briefing second={second} toggleTour={()=>{setTour(!second);select(0)}} endless={endless} selected={selected} select={select} difficulty={difficulty=>set({...save,difficulty})} mode={(custom,frontier=false,purge=false)=>{if(!frontier||purge)setTour(false);set({...save,custom,frontier,purge})}} toggleResearch={()=>set(prev=>({...prev,useResearch:!prev.useResearch}))} openResearch={lab} edit={edit} go={()=>deploy(selected)} save={save} back={home}/>}
    {screen==="battle"&&<Battle purge={op===undefined&&!!save.purge} frontier={op!==undefined||save.frontier||!!save.purge} custom={save.custom} key={session} mission={selected} endless={endless} difficulty={save.difficulty} options={save.options} research={save.useResearch?save.research:undefined} loadout={op!==undefined||(save.frontier&&!save.purge)?prepare(save,op,second&&!endless&&op===undefined):undefined} toggle={toggle} deploy={i=>deploy(i,op)} record={record} home={home} missions={()=>{
      if(second&&op===undefined&&!endless){
        const next=save.stars.findIndex((stars,i)=>stars&&!save.career?.tour?.[i]);
        select(next<0?selected:next);show('campaign');
      }else open(op!==undefined?'challenges':endless?"endless":"campaign");
    }} openResearch={lab} edit={edit}/>}
    {!storage&&<small className="no-store">Local saving unavailable</small>}
  </main>
}

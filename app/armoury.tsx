import {useState} from 'react';
import {ChevronsRight,LockKeyhole,Cpu,Check,Trophy,Target,ArrowLeftRight} from 'lucide-react';
import {guns,levels,missions,type Profile} from '../game/data';
import {rank as commandRank,ranks} from '../game/expedition';
import {goal,career,operations,proficiency,tiers,unlocked} from '../game/career';
import {artillery} from '../game/supply';
import {Back,Sprite,Stars} from './common';

type Props={save:Profile;back:()=>void};

export function LoadoutBar({save,open}:{save:Profile;open:()=>void}){
  return <button className="loadout-bar" onClick={open}>
    <span><small>Frontier</small>Battle deck</span>
    <span className="weapon-strip">{career(save).deck.map(id=><Sprite key={id} i={id} kind="a"/>)}</span>
    <span>Edit <ChevronsRight/></span>
  </button>
}
export function Armoury({save,back,change,research,challenge}:{change:(deck:number[])=>void;research:()=>void;challenge:(n:number)=>void}&Props){
  const c=career(save);
  const [slot,pick]=useState(0);
  const [inspect,look]=useState(c.deck[0]);
  const gun=guns[inspect],index=operations.findIndex(o=>o.gun===inspect);
  const owned=unlocked(save,inspect),op=operations[index];
  const count=c.mastery[inspect],rank=proficiency(count);
  const active=c.deck.indexOf(inspect);
  const tier=commandRank(c.waves),next=ranks[tier+1];
  function equip(){
    if(!owned||active===slot)return;
    const deck=c.deck.slice();
    if(active>=0)deck[active]=deck[slot];
    deck[slot]=inspect;change(deck);
  }
  return <section className="inner ops-room">
    <div className="row"><Back go={back}/><button className="brief-rd" onClick={research}><Cpu size={16}/>Research lab · {save.intel} Intel</button></div>
    <div className="row ops-heading"><h1>Armoury</h1><label>{guns.filter((_,i)=>unlocked(save,i)).length} / {guns.length} unlocked</label></div>
    <div className="career-line"><b>{save.totalKills} kills</b><span>{c.waves} waves</span><span>{c.salvage} sites reclaimed</span><span>{c.medals.filter(Boolean).length}/{operations.length} challenges</span></div>
    <div className="command-rank">
      <div><small>Command rank · {save.useResearch?'Active':'Enable R&D to use perks'}</small>
        <strong>{ranks[tier].name}</strong>
        <span>{goal(save)}</span>
      </div>
      <div>{tier>0&&<span>{ranks.slice(1,tier+1).map(a=>a.perk).join(' ')}</span>}
        {next&&<><progress value={c.waves-ranks[tier].waves} max={next.waves-ranks[tier].waves}/>
          <span>{next.name} in {next.waves-c.waves} waves · {next.perk}</span></>}
      </div>
    </div>
    <div className="deck-slots">{c.deck.map((id,i)=><button key={i} aria-label={'Slot '+(i+1)+' '+guns[id].name} aria-pressed={slot===i} onClick={()=>{pick(i);look(id)}}>
      <small>0{i+1}</small><Sprite kind="a" i={id}/><b>{guns[id].name}</b></button>)}</div>
    <p>Choose a slot, then a weapon below. Slots 1–3 form your opening hand. All six can drop as you level up.</p>
    <div className="store-grid">
      <div className="weapon-list">{guns.map((item,i)=><button key={i} aria-pressed={inspect===i} className={unlocked(save,i)?'':'locked'} onClick={()=>look(i)}>
        <Sprite kind="a" i={i}/><b>{item.name}</b>
        {unlocked(save,i)?c.deck.includes(i)&&<Check/>:<LockKeyhole/>}
        <span className="notches">{tiers.map(n=><i className={c.mastery[i]>=n?'done':''} key={n}/>)}</span>
      </button>)}</div>
      <article className="slab gun-dossier">
        <div className="gun-title"><Sprite kind="a" i={inspect}/><div><label>{artillery.includes(inspect)?'Artillery':'Front line'}</label><h2>{gun.name}</h2></div></div>
        <p>{gun.desc}</p>
        {owned?<><div className="gun-progress">
          <small>Mastery {rank}/3 · +{rank*4}% damage</small>
          <span>{rank===3?'Fully mastered':(tiers[rank]-count)+' more cleared waves with this weapon to rank up'}</span></div>
          <button className="primary" disabled={active===slot} onClick={equip}><ArrowLeftRight/>{active===slot?'Equipped':active>=0?'Swap into slot '+(slot+1):'Equip in slot '+(slot+1)}</button></>:
          <><div className="gun-progress"><small>{save.totalKills} / {op.kills} lifetime kills</small><progress max={op.kills} value={save.totalKills}/><span>Or beat {op.name} to unlock it now.</span></div>
          <button className="primary" onClick={()=>challenge(index)}>Play challenge<ChevronsRight/></button></>}
      </article>
    </div>
    <p>Each mastery rank adds 4% damage on your next Frontier deployment with R&amp;D enabled. The Codex, Classic and Build your route include every weapon.</p>
  </section>
}
export function Challenges({save,back,start,difficulty,selected,choose,edit}:Props&{start:()=>void;difficulty:(i:number)=>void;selected:number;choose:(n:number)=>void;edit:()=>void}){
  const c=career(save),op=operations[selected];
  return <section className="inner ops-room challenges">
    <div className="row"><Back go={back}/><button className="brief-rd" onClick={edit}><Target size={16}/>Edit deck</button></div>
    <div className="row ops-heading"><h1>Challenges</h1>
      <div className="tabs">{levels.map((name,i)=><button key={i} className={save.difficulty===i?'on':''} onClick={()=>difficulty(i)}>{name}</button>)}</div>
    </div>
    <div className="op-grid">{operations.map((o,i)=><button key={i} style={{backgroundImage:'linear-gradient(90deg,#100e12 12%,#130f15af 70%,#130f1522),url(/'+missions[o.map].art+'.webp)'}} aria-pressed={i===selected} onClick={()=>choose(i)}>
      <Sprite kind="a" i={o.gun}/><small>0{i+1} / {o.groups.length} waves</small>
      <b>{o.name}</b><span>{guns[o.gun].name}</span><Stars count={c.medals[i]}/>
    </button>)}</div>
    <div className="brief slab">
      <div><label><Trophy/>{missions[op.map].name} · {c.medals[selected]?'Cleared':'First clear +60 Intel'}</label>
      <p>{op.rule} {guns[op.gun].name} joins your opening hand. {unlocked(save,op.gun)?'':"Win to keep it."}</p></div>
      <button className="primary" onClick={start}>Deploy<ChevronsRight/></button>
    </div>
  </section>
}

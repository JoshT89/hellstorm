import { ArrowLeft, Check, ChevronsRight, Disc3, Music, Star, X, type LucideIcon, Hexagon } from 'lucide-react';
import {defaults, type Options} from '../game/data';

export function IconBtn({icon:Icon,label,action}:{icon:LucideIcon;label:string;action:()=>void}) {
  return <button className="icon-btn" aria-label={label} title={label} onClick={action}><Icon/></button>;
}
export function Cost({n}:{n:number}) {
  return <span className="cost"><Hexagon fill="currentColor"/>{n}</span>
}
export function Back({go}:{go:()=>void}) {
  return <button className="back" onClick={go}><ArrowLeft size={19}/> Back</button>
}
export function Primary({label,go,disabled=false}:{label:string;go:()=>void;disabled?:boolean}){
  return <button className="primary" disabled={disabled} onClick={go}>{label}<ChevronsRight/></button>
}
export function Stars({count}:{count:number}){
  return <div className="stars" aria-label={count+' stars'}>{[1,2,3].map(i=><Star key={i} className={count>=i?'earned':''} fill="currentColor"/>)}</div>
}
export function Sprite({kind,i}:{kind:string;i:number}){
  return <span className="sprite" style={{backgroundImage:'url(/'+kind+i+'.webp)'}}/>
}
export function MusicModeBtn({classical,toggle}:{classical:boolean;toggle:()=>void}) {
  return (
    <button
      className={'music-toggle' + (classical ? ' classical' : '')}
      onClick={toggle}
      aria-label={classical ? 'Switch soundtrack to heavy Drum & Bass' : 'Switch soundtrack to Classical Orchestra'}
      title={classical ? 'Classical Carnage active — click for Heavy Drum & Bass' : 'Heavy Drum & Bass active — click for Classical Orchestra!'}
    >
      {classical ? <Music /> : <Disc3 />}
      <span>{classical ? 'Classical' : 'Heavy DnB'}</span>
    </button>
  );
}
const labels:Record<keyof Options,[string,string]>={
  sound:['Sound effects','Weapons, demonic roars and impacts'],
  music:['Music','Enable soundtrack playback'],
  classical:['Classical mode','Swap heavy 180 BPM DnB for refined Baroque strings during carnage'],
  gore:['Cartoon gore','Arterial sprays, ribcages, hearts and demon chunks'],
  shake:['Screen shake','Camera kick on heavy impacts and boss slams'],
  auto:['Auto waves','3 seconds after Frontier planning, 5 in other modes']
};
export function Settings({options,toggle,close}:{options:Options;toggle:(k:keyof Options)=>void;close:()=>void}){
  return <div className="slab settings">
    <div className="row"><h2>Settings</h2><IconBtn label="Close" icon={X} action={close}/></div>
    {(Object.keys(defaults) as (keyof Options)[]).map(k=><button key={k} role="switch" aria-checked={options[k]} onClick={()=>toggle(k)}>
      <span><b>{labels[k][0]}</b><small>{labels[k][1]}</small></span><i>{options[k]&&<Check size={17}/>}</i>
    </button>)}
    <Primary label="Done" go={close}/>
  </div>
}

import {useRef,type PointerEvent} from 'react';
import {ArrowRight,Check,CornerDownRight,RotateCcw,Route,Undo2,X} from 'lucide-react';
import {W,H} from '../game/data';
import {type Plan} from '../game/planning';
import {audio} from '../game/audio';
import {Sprite} from './common';
import {FrontierPlan} from '../game/frontier-plan';

type Props={plan:Plan;refresh:()=>void};

export function RoadGrid({plan,refresh}:Props){
  const frontier=plan instanceof FrontierPlan;
  const g=plan.grid;
  const drag=useRef<{id:number;at:number;done:boolean}|null>(null);
  function index(e:PointerEvent<HTMLDivElement>){
    const box=e.currentTarget.getBoundingClientRect();
    const x=Math.floor((e.clientX-box.left)/box.width*g.cols),y=Math.floor((e.clientY-box.top)/box.height*g.rows);
    return x<0||x>=g.cols||y<0||y>=g.rows?-1:x+y*g.cols;
  }
  function pave(i:number){
    if(i<0)return;
    if(plan.pave(i))audio.cue('click');
    refresh();
  }
  const left=(g.ox-g.spacing/2)/W*100+'%';
  const top=(g.oy-g.spacing/2)/H*100+'%';
  const width=(g.cols*g.spacing)/W*100+'%';
  const height=(g.rows*g.spacing)/H*100+'%';
  return <>
    <div className="road-grid" role="group" aria-label={frontier?"Extend the road from the portal":"Plot a road from the gate to the bunker"}
      style={{left,top,width,height,gridTemplateColumns:`repeat(${g.cols},1fr)`,gridTemplateRows:`repeat(${g.rows},1fr)`}}
      onPointerDown={e=>{
        if(!e.isPrimary||e.button!==0)return;
        const at=index(e);
        e.currentTarget.setPointerCapture(e.pointerId);
        if(frontier){plan.drawing=true;plan.previewPiece(-1)}
        pave(at);
        drag.current={id:e.pointerId,at,done:plan.finished};
      }}
      onPointerMove={e=>{
        const i=index(e),d=drag.current;
        if(!d){plan.highlight(i);return}
        if(d.id!==e.pointerId||(!frontier&&d.done)||i<0||d.at===i)return;
        d.at=i;
        if(plan.road.includes(i)&&(frontier?plan.road[1]:plan.road.at(-2))!==i)return;
        pave(i);
        d.done=plan.finished;
      }}
      onPointerLeave={()=>plan.highlight(-1)}
      onLostPointerCapture={()=>{drag.current=null;if(frontier)plan.drawing=false;plan.highlight(-1)}}
      onClick={e=>e.stopPropagation()}>
      {g.sites.map((_,i)=>{
        const light=frontier&&plan.divineLight===i;
        const name=light?'Divine Light':plan.map.goal===i?(frontier?'Bunker':'Finish at bunker'):plan.map.blocked.includes(i)?'Rock':
          plan.road.includes(i)?'Road':plan.detours.has(i)?'Add bend':'Pave';
        return <button key={i} aria-label={name+' '+g.square(i)} aria-disabled={plan.map.blocked.includes(i)}
          onFocus={e=>{if(e.target.matches(':focus-visible'))plan.highlight(i)}}
          onBlur={()=>plan.highlight(-1)} onClick={e=>{if(e.detail===0)pave(i)}}/>;
      })}
    </div>
    {!frontier&&<button className="bunker-target" aria-label="Connect to bunker" style={{top:plan.map.exit.y/H*100+'%'}}
      onClick={e=>{e.stopPropagation();pave(plan.map.goal)}}/>}
  </>;
}

export function RoadOrders({plan:p,refresh}:Props){
  return <div className="orders road-orders">
    <div className="tile-count"><Route/><div><small>Road tiles</small><strong>{p.road.length}<em> / {p.budget}</em></strong></div></div>
    <div className="tile-meter" aria-hidden>{Array.from({length:p.budget},(_,i)=>
      <i key={i} className={i<p.road.length?'used':''}/>)}</div>
    <button onClick={()=>{p.undo();refresh()}} disabled={!p.undoable}><Undo2/>Undo</button>
    <button onClick={()=>{p.reset();refresh()}} disabled={!p.resettable}><RotateCcw/>Reset</button>
    {p.cancellable&&<button onClick={()=>{p.cancel();refresh()}}><X/>Cancel</button>}
  </div>;
}

export function RoadTools({plan:p,confirm}:{plan:Plan;confirm:()=>void}){
  const issue=p.finished&&p.disconnected.length>0;
  const bend=p.detours.size>0;
  const title=issue?'Lost connection':p.ready?'Route linked':'Plot your route';
  const tip=issue?'Keep front towers against the road and rear guns one tile back.':
    p.ready?(bend?'Tap a gold + to add a bend, or confirm your route.':'Confirm to place towers. Tap an earlier tile to trim the road.'):
    p.warning||'Tap or drag across tiles. Finish on the blue ring at the bunker.';
  return <aside className="arsenal road-tools">
    <div className="road-heading">
      <label><Route/>Route planning</label>
      <h3>{title}</h3>
      <p aria-live="polite" className={issue||p.warning?'warning':''}>{tip}</p>
    </div>
    <div className="placement-guide">
      <div className="sample"><span/><Sprite kind="a" i={1}/><i/><Sprite kind="a" i={2}/></div>
      <div><b>Front line</b><p>Build on a + beside the road.</p></div>
      <div><b>Rear line</b><p>Hellfire, Longshot and Barrage need a front tower next to them.</p></div>
    </div>
    <div className="road-foot"><CornerDownRight/>{p.budget<24?'Earn 2 tiles each wave':'Maximum tiles reached'}</div>
    <button className="launch primary" disabled={!p.ready} onClick={confirm}>{p.ready?<Check/>:<ArrowRight/>}Confirm route</button>
  </aside>;
}

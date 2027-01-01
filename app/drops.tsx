import {useRef,type MouseEvent,type CSSProperties} from 'react';
import {
  ArrowRight,Check,ChevronsUp,ChevronRight,Cpu,Crosshair,
  Eye,Flame,Hammer,Map,PackageOpen,Radar,RotateCcw,Route,Shield,Sparkles,Sun,Swords,Undo2,X,Zap
} from 'lucide-react';
import {guns,foes,isBoss,powers,waveThreats} from '../game/data';
import {MINE,CHRONO,PYRE,AMMO,isTrap,dropSprite,reward,descriptions,category,cardInsight,boostPercent} from '../game/frontier';
import {MUTATIONS} from '../game/expedition';
import type {FrontierPlan} from '../game/frontier-plan';
import {artillery} from '../game/supply';
import {square} from '../game/planning';
import type {Run} from '../game/sim';
import type {Focus} from '../game/paint';
import {audio} from '../game/audio';
import {Sprite,IconBtn} from './common';

export function DropArt({id}:{id:number}){
  return <Sprite kind={id<MINE?'a':'d'} i={id<MINE?id:dropSprite(id)}/>;
}

const catMeta = {
  weapons: {label:'Weapons', Icon:Flame, tint:'#ff5d2e'},
  engineering: {label:'Engineering', Icon:Hammer, tint:'#ffcb45'},
  technology: {label:'Technology', Icon:Zap, tint:'#4fefff'}
} as const;

const role=(id:number)=>isTrap(id)?'Road trap':id>=AMMO?'Tech boost':artillery.includes(id)?'Rear artillery':'Front line';

export function SupplyChoice({r,pick,inspect,refresh,drag,dragging}:{r:Run;dragging:boolean;drag:(id:number,e:MouseEvent,end:boolean)=>void;pick:(id:number)=>void;inspect:()=>void;refresh:()=>void}){
  const f=r.frontier!,boss=r.groups.find(([n])=>isBoss(n));
  const stock=f.plan.budget-f.plan.road.length;
  const pointer=useRef<{x:number;y:number;active:boolean;pointer:number}|null>(null);
  const suppress=useRef(false);
  return <section className={'supply-choice'+(dragging?' dragging':'')} role="dialog" aria-modal="true" aria-labelledby="supply-title">
    <div className="drop-frame">
      <div className="drop-caption">
        <span className="crate" aria-hidden/>
        <div>
          <label>{r.wave?'Wave '+r.wave+' clear   /   Level '+f.level:'Level 1   /   '+r.map.name}</label>
          <h2 id="supply-title">{r.wave?'Military supply drop':'First deployment'}</h2>
          <p>
            {r.operation&&!r.wave?r.operation.rule:'Tap to preview or drag to place.'}
            {stock?'  '+stock+' road tiles ready.':''}
            {f.onMission&&!f.news.length?<span className="drop-goal"> ◇ Reach {f.onMission.name} ({square(f.onMission.cell)}) by wave 6 · +30 Intel</span>:
              f.goal&&!f.news.length&&<span className="drop-goal"> · {f.goal}</span>}
            {!!f.news.length&&<b className="op-news"> {f.news.join(' · ')}</b>}
          </p>
        </div>
        <button className="scout" onClick={inspect}><Eye/>View map</button>
      </div>
      <div className="hand" key={Number(f.rerolled)+'-'+f.bonusDraws}>
        {f.deck.map((id,i)=>{
          const item=reward(id);
          const cat=category(id);
          const meta=catMeta[cat];
          const CatIcon=meta.Icon;
          const Badge=id>=MINE?Shield:artillery.includes(id)?ChevronsUp:Crosshair;
          const insight=cardInsight(r,id);
          return <button key={id} className={'supply-card cat-'+cat} aria-label={'Choose '+item.name}
            style={{'--accent':item.color,'--cat':meta.tint,'--n':i} as CSSProperties} onPointerDown={e=>{
              suppress.current=false;
              if(id>=AMMO||!e.isPrimary||e.button!==0)return;
              pointer.current={x:e.clientX,y:e.clientY,active:false,pointer:e.pointerId};
              e.currentTarget.setPointerCapture(e.pointerId);
            }}
            onPointerMove={e=>{
              const input=pointer.current;
              if(!input||input.pointer!==e.pointerId)return;
              if(!input.active&&Math.hypot(e.clientX-input.x,e.clientY-input.y)<12)return;
              input.active=true;suppress.current=true;drag(id,e,false);
            }}
            onPointerUp={e=>{
              if(pointer.current?.pointer!==e.pointerId)return;
              if(pointer.current.active)drag(id,e,true);
              pointer.current=null;
            }}
            onLostPointerCapture={e=>{
              if(pointer.current?.pointer!==e.pointerId)return;
              if(pointer.current.active)drag(-1,e,true);
              pointer.current=null;
            }}
            onClick={e=>{if(!suppress.current||!e.detail)pick(id)}}>
            <span className="crate-cat"><CatIcon/>{meta.label}<kbd>0{i+1}</kbd></span>
            <span className="stripe"><Badge/>{role(id)}</span>
            <span className={id<AMMO?"prize draggable":"prize"}><i/><DropArt id={id}/></span>
            <span className="details">
              <b>{item.name}</b>
              <small>{item.tag}</small>
              <span>{descriptions[id]??item.desc}</span>
            </span>
            <span className="insight"><Sparkles size={13}/>{insight}</span>
            <span className="choose">Deploy crate <ArrowRight/></span>
          </button>;
        })}
      </div>
      <div className="drop-foot">
        <div className="coming">
          <div className="icons">{r.groups.slice(0,4).map(([id],i)=><Sprite kind="h" key={i} i={id}/>)}</div>
          <div>
            <small>Wave {r.number}{f.elite?' · '+MUTATIONS[f.variant].name:''}</small>
            <b>{boss?foes[boss[0]].name+' (Boss)':f.ambush?'Dual portals active':r.groups.length===1?foes[r.groups[0][0]].name+' × '+r.groups[0][1]:r.groups.reduce((a,g)=>a+g[1],0)+' demons'}</b>
            <span className="threat-badges">{waveThreats(r.groups).map(b=><i key={b.label} className={'tb tb-'+b.tone}>{b.label}</i>)}</span>
          </div>
        </div>
        <div className="drop-actions">
          {f.bonusDraws>0&&<button className="swap bonus-swap" onClick={()=>{f.freshReroll();refresh()}}><Sparkles/>Fresh drop ({f.bonusDraws})</button>}
          <button className="swap" onClick={()=>{f.redraw();refresh()}}><RotateCcw/>{f.rerolled?'Original picks':'Free reroll'}<kbd>R</kbd></button>
        </div>
      </div>
    </div>
  </section>;
}

export function FrontierRoad({r,p,done,refresh}:{r:Run;p:FrontierPlan;done:()=>void;refresh:()=>void}){
  const preview=p.piece,index=p.pieceIndex;
  const count=p.budget-p.road.length;
  const shrouded=r.frontier?.landmarks.filter(l=>!l.reclaimed).length??0;
  const gain=preview?p.coverageGain(preview.tiles):0;
  const groups=p.pieceGroups();
  const purgeReady=!!preview&&r.purge&&preview.tiles[0]===p.divineLight;

  function cycle(){
    p.cycle();refresh();
  }
  return <div className={'command-strip paving'+(r.purge?' purge-pave':'')}>
    <div className="task">
      {r.purge?<Sun/>:<Route/>}
      <div>
        <strong>
          {purgeReady?'PURGE LINK READY — CONNECT TO DESTROY GATE!':p.forkPreview?'Fork · 2 tiles · +100 credits':preview?preview.label+' · '+(preview.tiles.length-p.road.length)+' / '+count+' tiles':count?count+' tile'+(count>1?'s':'')+' left':'Road ready'}
          {preview&&gain>0&&<em className="cov-badge">+{gain} turret coverage</em>}
          {r.purge&&!purgeReady&&<em className="purge-dist"><Sun size={12}/>{p.lightDistance} to Divine Light</em>}
        </strong>
        {groups.length>0?<div className="shape-palette" role="group" aria-label="Road shapes">
          {groups.map(label=><button key={label} className={'shape-pill'+(preview?.label===label?' active':'')+(label==='Purge Link'?' purge-pill':'')}
            onClick={()=>{p.selectGroup(label);refresh()}}>{label}</button>)}
        </div>:<span>
          {p.warning||(p.forkPreview?'One in three takes the shortcut. Tap Fork to move it.':!count?'Confirm to push the Hellgate back & reclaim territory.':
            shrouded?'Extend toward pulsing radar blips in the fog to reclaim salvage!':'Draw from the portal or choose a shape.')}
        </span>}
      </div>
    </div>
    <div className="cmd-buttons">
      <IconBtn label="Cancel road" icon={X} action={()=>{p.cancel();done()}}/>
      <button className="icon-btn" aria-label="Undo tile" disabled={!p.undoable} onClick={()=>{p.undo();refresh()}}><Undo2/></button>
      {!!p.forkOptions.length&&<button className="ghost-action fork" aria-pressed={!!p.forkPreview} onClick={()=>{p.cycleFork();refresh()}}>Fork +100</button>}
      {p.pieces.length>0&&<button className="ghost-action" onClick={cycle} disabled={!!preview&&p.pieces.length===1}><RotateCcw/>{preview?'Rotate':'Preview'}<kbd>R</kbd></button>}
      <button className={'primary'+(purgeReady?' purge-confirm':'')} disabled={!preview&&!p.forkPreview&&!p.resettable} onClick={()=>{if(p.confirmPiece()){audio.cue('build');done()}}}><Check/>{purgeReady?'PURGE!':'Confirm'}</button>
    </div>
  </div>;
}

type Controls={
  r:Run;focus:Focus;auto:boolean;showCards:()=>void;confirm:()=>void;
  clear:()=>void;refresh:()=>void;forecast:()=>void;start:()=>void;power:(i:number)=>void;
};
export function FrontierOrders({r,focus,auto,showCards,confirm,clear,refresh,forecast,start,power}:Controls){
  const f=r.frontier!,p=f.plan;
  const id=focus.gun,at=focus.pad;
  const stock=p.budget-p.road.length;
  const build=r.phase==='build';
  if(p.editing)return <FrontierRoad r={r} p={p} done={clear} refresh={refresh}/>;
  if(f.flying)return <div className="command-strip dropping"><PackageOpen/> Wave {r.wave} clear <button className="ghost-action" onClick={()=>{f.skipFlight();refresh()}}>Open crates</button></div>;
  if(id>=0){
    const item=reward(id),tech=id>=AMMO;
    const rear=artillery.includes(id);
    const ready=tech||at>=0;
    return <div className="command-strip placing">
      <div className="task">
        <DropArt id={id}/>
        <div><strong>{item.name}{at>=0?' · '+square(at,p.grid):''}</strong>
          <span>{tech?item.desc:at>=0?id===2?'Red is blind spot. Green marks kill zone.':'Tap another site to adjust.':isTrap(id)?(id===CHRONO||id===PYRE?'Tap a ring on the road (hits ground & air).':'Tap a glowing ring on the road.'):rear?'Tap a gold mount behind a frontline tower.':'Tap a + socket beside the road.'}</span></div>
      </div>
      <div className="cmd-buttons">
        <button className="ghost-action" onClick={f.moving?clear:showCards}><Undo2/>{f.moving?'Cancel':'Choices'}</button>
        <button className="primary" disabled={!ready} onClick={confirm}><Check/>{tech?'Apply':f.moving?'Move':'Place'}</button>
      </div>
    </div>;
  }
  const shrouded=f.landmarks.filter(l=>!l.reclaimed).length;
  return <div className="command-strip">
    <button className="forecast" onClick={forecast} aria-label={'Preview wave '+r.number}>
      <div>
        <small>{build?'Incoming':'In combat'}</small>
        <strong>Wave {r.number}<em>/{r.endless?'∞':r.map.waves.length}</em></strong>
        <span className="threat-badges">{waveThreats(r.groups).map(b=><i key={b.label} className={'tb tb-'+b.tone}>{b.label}</i>)}</span>
      </div>
      <div className="icons">{r.groups.slice(0,4).map(([type],i)=><Sprite kind="h" key={i} i={type}/>)}</div><ChevronRight/>
    </button>
    {build?<div className="cmd-buttons">
      {f.drafting?<button className="primary" onClick={showCards}><PackageOpen/>Supply drop</button>:<>
        {(r.endless||r.number<r.map.waves.length)&&<button className="ghost-action risk" aria-pressed={f.risk} title={'Add '+f.bounty[1]+' × '+foes[f.bounty[0]].name+' for 95 credits on survival'} onClick={()=>{f.risk=!f.risk;r.countdown=3;refresh()}}>{f.risk?'Risk on':'Risk +95'}</button>}
        {stock>0&&<button className="ghost-action extend" disabled={!p.expandable} onClick={()=>{clear();if(p.edit())p.previewPiece(0);refresh()}}
          title={shrouded?shrouded+' Martian salvage signals remain in the fog':undefined}>
          <Route/>{p.expandable?'Extend road':'No space'}<b>+{stock}</b>
          {shrouded>0&&p.expandable&&<Radar className="radar-pip" size={14}/>}
        </button>}
        <button className="primary" onClick={start}><Swords/>{f.pressure?'Start −'+f.pressure+' HP':'Start wave'} {auto&&!f.pressure&&!!r.wave?Math.ceil(r.countdown):''}</button>
      </>}
    </div>:r.operation?.blackout?<label>Powers offline</label>:<div className="cmd-buttons abilities">
      {powers.map((a,i)=><button className={'ghost-action'+((i===0?focus.target:r.boost>0)?' active':'')} aria-label={a.name} title={a.desc} disabled={!!r.charge[i]} key={i} onClick={()=>power(i)}>
        {i?<Zap/>:<Crosshair/>}<span>{i?'Overdrive':focus.target?'Cancel':'Orbital'}</span>
        <em>{i&&r.boost>0?Math.ceil(r.boost)+'s':r.charge[i]>0?Math.ceil(r.charge[i])+'s':a.key}</em>
      </button>)}
    </div>}
  </div>;
}

export function LevelMeter({r}:{r:Run}){
  const f=r.frontier!;
  return <div className="level-readout" aria-label={'Level '+f.level}>
    <div><b>LV {f.level}</b><small>{r.phase==='wave'?Math.round(f.progress*100)+'%':'Frontier'}</small></div>
    <div className="xp"><i style={{width:(r.phase==='wave'?100*f.progress:100)+'%'}}/></div>
  </div>;
}

export function FieldReport({r,intel}:{r:Run;intel?:number}){
  const f=r.frontier!;
  const rows=[...r.towers].sort((a,b)=>(b.damage??0)-(a.damage??0)).slice(0,3);
  const linked=r.towers.filter(t=>t.linkedPair).length;
  return <div className="field-report">
    <div className="row">
      <label><Map/>Battle report</label>
      {intel!==undefined&&intel>0&&<span className="intel-gain"><Cpu size={14}/>+{intel} Intel</span>}
    </div>
    {rows.map(t=><div className="report-line" key={t.pad}>
      <Sprite kind="a" i={t.kind}/><b>{guns[t.kind].name} · {square(t.pad,f.plan.grid)}</b><span>{Math.round(t.damage??0).toLocaleString()} dmg</span></div>)}
    <small>
      {f.plan.road.length} road tiles · {r.towers.length} towers · {f.mines.length} traps · {Math.round(f.mineDamage)} trap damage
      {f.reclaimedCount>0?' · '+f.reclaimedCount+' landmarks reclaimed':''}
      {f.contractWon?' · Signal secured (+30 Intel)':f.onMission?' · Reach ◇ '+square(f.onMission.cell)+' by wave 6 (+30 Intel)':''}
      {linked>0?' · '+linked+' fire-control linked':''}
    </small>
    {!!(f.cores+f.ammo)&&<small>+{boostPercent(f.ammo,20)}% damage · +{boostPercent(f.cores,18)}% fire rate</small>}
  </div>;
}

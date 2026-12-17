import {useEffect,useState,type CSSProperties} from 'react';
import {
  ArrowRight,Check,ChevronsUp,ChevronRight,CornerDownLeft,Cpu,Crosshair,
  Eye,Flame,Hammer,Map,PackageOpen,Radar,RotateCcw,Route,Shield,Sparkles,Swords,Undo2,X,Zap
} from 'lucide-react';
import {guns,foes,powers} from '../game/data';
import {MINE,reward,descriptions,category,cardInsight} from '../game/frontier';
import type {FrontierPlan} from '../game/frontier-plan';
import {artillery} from '../game/supply';
import {square} from '../game/planning';
import type {Run} from '../game/sim';
import type {Focus} from '../game/paint';
import {audio} from '../game/audio';
import {Sprite,IconBtn} from './common';

export function DropArt({id}:{id:number}){
  return <Sprite kind={id<MINE?'a':'d'} i={id<MINE?id:id-MINE}/>;
}

const catMeta = {
  weapons: {label:'Weapons', Icon:Flame, tint:'#ff5d2e'},
  engineering: {label:'Engineering', Icon:Hammer, tint:'#ffcb45'},
  technology: {label:'Technology', Icon:Zap, tint:'#4fefff'}
} as const;

const role=(id:number)=>id===MINE?'Road trap':id>MINE?'Tech boost':artillery.includes(id)?'Rear artillery':'Front line';

export function SupplyChoice({r,pick,inspect,refresh}:{r:Run;pick:(id:number)=>void;inspect:()=>void;refresh:()=>void}){
  const f=r.frontier!,boss=r.groups.find(([n])=>n>=9);
  const stock=f.plan.budget-f.plan.road.length;
  const shrouded=f.landmarks.filter(l=>!l.reclaimed).length;
  return <section className="supply-choice" role="dialog" aria-modal="true" aria-labelledby="supply-title">
    <div className="drop-frame">
      <div className="drop-caption">
        <span className="crate" aria-hidden/>
        <div>
          <label>{r.wave?'Wave '+r.wave+' clear   /   Level '+f.level:'Level 1   /   '+r.map.name}</label>
          <h2 id="supply-title">{r.wave?'Military supply drop':'First deployment'}</h2>
          <p>
            Dropship delivered three crates. Choose one free drop.
            {stock?'  '+stock+' road tile'+(stock>1?'s':'')+' ready to extend.':''}
            {shrouded?'  '+shrouded+' Martian signal'+(shrouded>1?'s':'')+' detected in fog.':''}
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
            style={{'--accent':item.color,'--cat':meta.tint,'--n':i} as CSSProperties} onClick={()=>pick(id)}>
            <span className="crate-cat"><CatIcon/>{meta.label}<kbd>0{i+1}</kbd></span>
            <span className="stripe"><Badge/>{role(id)}</span>
            <span className="prize"><i/><DropArt id={id}/></span>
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
            <small>Next · Wave {r.number}</small>
            <b>{boss?foes[boss[0]].name+' (Boss)':f.ambush?'Dual portals active':r.groups.length===1?foes[r.groups[0][0]].name+' × '+r.groups[0][1]:r.groups.reduce((a,g)=>a+g[1],0)+' demons'}</b>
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

export function FrontierRoad({r,p,done,refresh,rotateSeq}:{r:Run;p:FrontierPlan;done:()=>void;refresh:()=>void;rotateSeq:number}){
  const [idx,set]=useState(-1);
  const index=p.hover===-2&&p.pieces[idx]?idx:-1;
  const preview=p.pieces[index];
  const count=p.budget-p.road.length;
  const shrouded=r.frontier?.landmarks.filter(l=>!l.reclaimed).length??0;
  const gain=preview?p.coverageGain(preview.tiles):0;

  useEffect(()=>{
    if(!rotateSeq||!p.pieces.length)return;
    set(prev=>{
      const cur=p.hover===-2&&p.pieces[prev]?prev:-1;
      const n=(cur+1)%p.pieces.length;
      p.previewPiece(n);
      refresh();
      return n;
    });
  },[rotateSeq,p,refresh]);

  function cycle(){
    if(!p.pieces.length)return;
    const n=(index+1)%p.pieces.length;
    set(n);p.previewPiece(n);refresh();
  }
  return <div className="command-strip paving">
    <div className="task">
      <Route/>
      <div>
        <strong>
          {count?count+' tile'+(count>1?'s':'')+' left':'Road ready'}
          {preview&&gain>0&&<em className="cov-badge">+{gain} turret coverage</em>}
        </strong>
        <span>
          {p.warning||(!count?'Confirm to push the Hellgate back & reclaim territory.':
            preview?preview.label+' · '+(index+1)+' / '+p.pieces.length+' (press R to rotate)':
            p.detours.size?'Tap a gold pair to fold a U-bend.':
            shrouded?'Extend toward pulsing radar blips in the fog to reclaim salvage!':'Draw from the portal or preview & rotate a piece.')}
        </span>
      </div>
    </div>
    <div className="cmd-buttons">
      <IconBtn label="Cancel road" icon={X} action={()=>{p.cancel();done()}}/>
      <button className="icon-btn" aria-label="Undo tile" disabled={!p.undoable} onClick={()=>{p.undo();refresh()}}><Undo2/></button>
      {p.pieces.length>0&&<button className="ghost-action" onClick={cycle}><RotateCcw/>{preview?'Rotate':'Preview'}<kbd>R</kbd></button>}
      {preview?<button className="primary" onClick={()=>{p.addPiece(index);audio.cue('build');refresh()}}><CornerDownLeft/>Add {preview.label}</button>:
      <button className="primary" onClick={()=>{if(p.lock()){audio.cue('build');done()}}}><Check/>Confirm</button>}
    </div>
  </div>;
}

type Controls={
  r:Run;focus:Focus;auto:boolean;showCards:()=>void;confirm:()=>void;rotateSeq:number;
  clear:()=>void;refresh:()=>void;forecast:()=>void;start:()=>void;power:(i:number)=>void;
};
export function FrontierOrders({r,focus,auto,showCards,confirm,rotateSeq,clear,refresh,forecast,start,power}:Controls){
  const f=r.frontier!,p=f.plan;
  const id=focus.gun,at=focus.pad;
  const stock=p.budget-p.road.length;
  const build=r.phase==='build';
  if(p.editing)return <FrontierRoad r={r} p={p} done={clear} refresh={refresh} rotateSeq={rotateSeq}/>;
  if(f.flying)return <div className="command-strip dropping"><PackageOpen/> Wave {r.wave} clear &nbsp; / &nbsp; Dropship releasing 3 supply crates…</div>;
  if(id>=0){
    const item=reward(id),tech=id>MINE;
    const rear=artillery.includes(id);
    const ready=tech||at>=0;
    return <div className="command-strip placing">
      <div className="task">
        <DropArt id={id}/>
        <div><strong>{item.name}{at>=0?' · '+square(at):''}</strong>
          <span>{tech?item.desc:at>=0?id===2?'Red is blind spot. Green marks kill zone.':'Tap another site to adjust.':id===MINE?'Tap a glowing ring on the road.':rear?'Tap a gold mount behind a frontline tower.':'Tap a + socket beside the road.'}</span></div>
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
      <div><small>{build?'Incoming':'In combat'}</small><strong>Wave {r.number}<em>/{r.endless?'∞':r.map.waves.length}</em></strong></div>
      <div className="icons">{r.groups.slice(0,4).map(([type],i)=><Sprite kind="h" key={i} i={type}/>)}</div><ChevronRight/>
    </button>
    {build?<div className="cmd-buttons">
      {f.drafting?<button className="primary" onClick={showCards}><PackageOpen/>Supply drop</button>:<>
        {stock>0&&<button className="ghost-action extend" disabled={!p.expandable} onClick={()=>{clear();p.edit();refresh()}}
          title={shrouded?shrouded+' Martian salvage signals remain in the fog':undefined}>
          <Route/>{p.expandable?'Extend road':'No space'}<b>+{stock}</b>
          {shrouded>0&&p.expandable&&<Radar className="radar-pip" size={14}/>}
        </button>}
        <button className="primary" onClick={start}><Swords/>Start wave {auto&&!!r.wave?Math.ceil(r.countdown):''}</button>
      </>}
    </div>:<div className="cmd-buttons abilities">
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
      <Sprite kind="a" i={t.kind}/><b>{guns[t.kind].name} · {square(t.pad)}</b><span>{Math.round(t.damage??0).toLocaleString()} dmg</span></div>)}
    <small>
      {f.plan.road.length} road tiles · {r.towers.length} towers · {f.mines.length} mines
      {f.reclaimedCount>0?' · '+f.reclaimedCount+' landmarks reclaimed':''}
      {linked>0?' · '+linked+' fire-control linked':''}
    </small>
    {!!(f.cores+f.ammo)&&<small>+{f.ammo*20}% damage · +{f.cores*18}% fire rate</small>}
  </div>;
}

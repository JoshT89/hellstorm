import {Plan} from './planning';
import {adjacent,polyline,sites} from './route';
import {distance,stats,type Run} from './sim';
import {artillery} from './supply';

// The leftmost element always spawns enemies. Growth adds to this end, so
// movement and targeting still measure forward from distance zero.
const starts=[
  [26,27,28,29],
  [28,38,48,49],
  [27,28,29,19]
];
type Piece={label:string;tiles:number[]};

export class FrontierPlan extends Plan {
  pieces:Piece[]=[];
  pieceIndex=-1;
  drawing=false;
  fork?:[number,number];
  bypass:typeof this.line=[];
  bonusTiles=0;
  editArea=new Set<number>();
  private area?:{road:number[];cells:Set<number>};

  constructor(run:Run){
    super(run,starts[run.mission]);
  }

  get end(){return this.road[0]}
  get open(){
    const f=this.run.frontier;
    return super.open&&!!f?.claimed&&!f.moving;
  }
  get budget(){
    const b=this.run.bonuses;
    return Math.min(this.run.operation?.cap??24+b.roadCapBonus+this.bonusTiles,this.map.start.length+this.run.cleared*2+b.startingRoadBonus+this.bonusTiles+Number((this.run.loadout?.rank??0)>=4));
  }
  get resettable(){return this.road.length>this.saved.length}
  get finished(){return !this.editing||this.road.length>=this.budget}
  get ready(){return this.road.at(-1)===this.map.goal&&!this.disconnected.length}
  lock(){
    const added=this.road.filter(i=>!this.saved.includes(i));
    if(!super.lock())return false;
    for(const cell of added){
      this.run.effect(sites[cell],'pulse','#ffca4d',.58,{size:88});
    }
    this.run.frontier?.reclaimLandmarks();
    return true;
  }
  coverageGain(tiles:number[]){
    const added=tiles.filter(i=>!this.road.includes(i));
    let hits=0;
    for(const cell of added){
      const pt=sites[cell];
      for(const t of this.run.towers){
        const {range,min}=stats(t),d=distance(t,pt);
        if(d>=min&&d<=range)hits++;
      }
    }
    return hits;
  }

  // Cache the two-tile border for painting. Every legal mount is within it,
  // and the player can see both tiles of a new piece before committing.
  get revealed(){
    if(this.area?.road!==this.road){
      const cells=new Set(this.road);
      for(let d=0;d<2;d++)for(const i of [...cells])for(const n of adjacent(i))cells.add(n);
      this.area={road:this.road,cells};
    }
    return this.area.cells;
  }
  protected trace(road:number[]){
    return polyline([...road.map(i=>sites[i]),this.map.exit]);
  }
  protected valid(road:number[]){
    if(road.length>this.budget||road.at(-1)!==this.map.goal)return false;
    const taken=new Set([...this.map.blocked,...this.occupied]);
    let confirmed=0;
    for(const [i,tile] of road.entries()){
      if(!sites[tile]||taken.has(tile)||i>0&&!adjacent(road[i-1]).includes(tile))return false;
      taken.add(tile);
      if(tile===this.saved[confirmed])confirmed++;
    }
    // Detours can insert cells, but every confirmed tile (including mines)
    // must still be visited in the original order.
    return confirmed===this.saved.length;
  }
  private reserved(){
    const used=new Set([...this.map.blocked,...this.road,...this.occupied]);
    // Adding road next to artillery would turn it into a frontline gun.
    for(const t of this.run.towers)if(artillery.includes(t.kind)){
      for(const i of adjacent(t.pad))used.add(i);
    }
    return used;
  }
  get expandable(){
    if(!this.open||this.road.length>=this.budget)return false;
    const used=this.reserved();
    return adjacent(this.end).some(i=>!used.has(i))||
      (this.road.length+2<=this.budget&&this.bends(0).size>0);
  }
  // Check room before offering bonus tiles, even if the current budget is spent.
  get surveySpace(){
    const used=this.reserved();
    if(adjacent(this.end).some(i=>!used.has(i)))return true;
    return this.road.some((a,i)=>{
      const b=this.road[i+1];
      if(b===undefined)return false;
      const side=Math.abs(a-b)===1?10:1;
      return [side,-side].some(n=>adjacent(a).includes(a+n)&&adjacent(b).includes(b+n)&&
        !used.has(a+n)&&!used.has(b+n));
    });
  }
  blocksExit(kind:number,pad:number){
    if(pad<0||this.road.length>=12||this.run.operation)return false;
    const used=this.reserved();
    const exits=adjacent(this.end).filter(i=>!used.has(i));
    return exits.length>0&&exits.every(i=>i===pad||(artillery.includes(kind)&&adjacent(pad).includes(i)));
  }
  edit(){
    if(!this.expandable||!super.edit())return false;
    // Keep the same framing while a finger is drawing. Include space for
    // banked tiles, even those not surveyed until the next segment lands.
    this.editArea=new Set(this.revealed);
    for(let i=2;i<this.budget-this.road.length;i++){
      for(const id of [...this.editArea])for(const n of adjacent(id))this.editArea.add(n);
    }
    return true;
  }
  get piece(){return this.pieces[this.pieceIndex]}
  forkOptions:number[][]=[];
  private forkIndex=-1;
  get forkPreview(){return this.forkIndex>=0?this.forkOptions[this.forkIndex]:undefined}
  cycleFork(){
    const choices=this.forkOptions;
    if(!choices.length)return;
    const index=(this.forkIndex+1)%choices.length;
    this.previewPiece(-1);
    this.forkIndex=index;
    this.preview=this.trace(choices[index]);
  }
  cycle(){
    if(this.pieces.length)this.previewPiece((this.pieceIndex+1)%this.pieces.length);
  }
  confirmPiece(){
    const fork=this.forkPreview;
    if(fork){
      const start=fork.findIndex(i=>!this.road.includes(i));
      if(start<1||!this.change(fork))return false;
      this.fork=[fork[start-1],fork[start+2]];
      if(!this.lock()){this.fork=undefined;this.undo();return false}
      this.run.money+=100;
      this.run.effect(sites[fork[start]],'text','#ffd365',1.4,{text:'FORK +100'});
      return true;
    }
    if(this.piece&&!this.addPiece(this.pieceIndex))return false;
    return this.resettable&&this.lock();
  }
  highlight(to:number){
    if(!this.piece&&this.forkIndex<0)super.highlight(to);
  }
  reset(){return this.open&&this.editing&&this.resettable&&this.change(this.saved.slice())}
  update(){
    this.map.entry={...sites[this.end]};
    this.pieceIndex=-1;
    this.forkIndex=-1;
    this.pieces=[];
    super.update();
    this.forkOptions=!this.fork&&this.editing&&!this.resettable&&this.road.length+2<=this.budget?
      [...new Set(this.bends(0).values())]:[];
    if(this.fork){
      const a=this.road.indexOf(this.fork[0]),b=this.road.indexOf(this.fork[1]);
      const branch=this.trace([...this.road.slice(0,a+1),...this.road.slice(b)]);
      const offset=this.line.at(-1)!.dist-branch.at(-1)!.dist;
      // Use distance to the common bunker for target order on both lanes.
      this.bypass=branch.map(pt=>({...pt,dist:pt.dist+offset}));
    }
  }
  protected choices(){
    if(this.finished)return;
    const used=this.reserved();
    const straight=2*this.end-this.road[1];
    this.moves=adjacent(this.end).filter(i=>!used.has(i));
    this.moves.sort((a,b)=>Number(b===straight)-Number(a===straight));
    if(this.road.length+2<=this.budget){
      if(!this.moves.length){
        // A blocked portal can still gain length by wrapping around a tower.
        this.detours=this.bends(0);
        for(const tiles of new Set(this.detours.values()))this.pieces.push({label:'Detour',tiles});
        return;
      }
      const corners:Piece[]=[];
      for(const a of this.moves)for(const b of adjacent(a)){
        if(used.has(b))continue;
        const tiles=[b,a,...this.road];
        if(b-a===a-this.end)this.pieces.push({label:'Straight',tiles});
        else corners.push({label:'Bend',tiles});
      }
      this.pieces.push(...corners);
    }
    if(!this.pieces.length)this.pieces=this.moves.map(i=>({label:'One tile',tiles:[i,...this.road]}));
  }
  previewPiece(index:number){
    this.forkIndex=-1;
    const piece=this.pieces[index];
    this.pieceIndex=piece?index:-1;
    this.hover=piece?-2:-1;
    this.preview=piece?this.trace(piece.tiles):[];
  }
  addPiece(index:number){
    const piece=this.pieces[index];
    return !!piece&&this.editing&&this.open&&this.change(piece.tiles.slice());
  }
  protected next(to:number):number[]|null{
    if(!this.editing||!this.open||!sites[to]||to===this.end)return null;
    const i=this.road.indexOf(to);
    if(i>0)return i<=this.road.indexOf(this.saved[0])?this.road.slice(i):null;
    if(this.finished)return null;
    if(this.detours.has(to))return this.detours.get(to)!;
    const used=this.reserved();
    if(used.has(to))return null;
    // Breadth-first search finds the cheapest tap-to-pave route. Prefer to
    // continue straight on ties. Dragging can still dictate every bend.
    const queue=[this.road];
    for(const path of queue){
      if(path.length===this.budget)break;
      const tip=path[0],straight=2*tip-path[1];
      const choices=adjacent(tip);
      choices.sort((a,b)=>Number(b===straight)-Number(a===straight));
      for(const tile of choices){
        if(used.has(tile))continue;
        const extension=[tile,...path];
        if(tile===to)return extension;
        used.add(tile);
        queue.push(extension);
      }
    }
    return null;
  }
  pave(to:number){
    if(!this.editing||!this.open||to===this.end)return false;
    const road=this.next(to);
    if(road)return this.change(road);
    this.warning=this.map.blocked.includes(to)?'Rock blocks that tile.':
      this.occupied.includes(to)?'A tower occupies this tile.':
      this.road.includes(to)?'Confirmed road is fixed.':
      this.finished?'No tiles left. Confirm or undo.':
      this.reserved().has(to)?'Keep a gap beside artillery.':'Choose a highlighted tile near the portal.';
    return false;
  }
}

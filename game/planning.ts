import {extend,layout,limit,trace,validate} from "./route";
import {STANDARD_GRID, type Grid} from "./grid";
import {accepts,assignments,link,supported} from "./supply";
import type {Run,Tower} from "./sim";
import {guns} from "./data";

// Frontline reach rewards wrapping the road around a tower. A rear gun
// exchanges that easy placement for enough reach to fire over the first row.
const reach=[256,223,490,256,201,636,254,286,480,253,206,290,318,224,310,275,265,265,245,340];
export const radius=(kind:number,custom:boolean)=>custom?reach[kind]:guns[kind].range;
export const minimum=(kind:number,custom:boolean)=>custom&&kind===2?242:0;
export const square=(i:number,grid:Grid=STANDARD_GRID)=>grid.square(i);
type Site=NonNullable<ReturnType<typeof link>>;

export class Plan {
  readonly grid:Grid;
  readonly map:ReturnType<typeof layout>;
  private history:number[][]=[];
  protected saved:number[]=[];
  road:number[];
  line:ReturnType<typeof trace>=[];
  editing=true;
  links=new Map<number,Site>();
  free=new Map<number,Site>();
  detours=new Map<number,number[]>();
  moves:number[]=[];
  preview:ReturnType<typeof trace>=[];
  hover=-1;
  warning='';
  constructor(protected run:Run,initialRoad?:number[],grid:Grid=STANDARD_GRID,customMap?:ReturnType<typeof layout>){
    this.grid=grid;
    this.map=customMap??layout(run.mission);
    if(initialRoad){
      this.map.start=initialRoad.slice();
      this.saved=initialRoad.slice();
      this.editing=false;
    }
    this.road=this.map.start.slice();
    this.update();
  }
  get budget(){return limit(this.run.mission,this.run.wave)}
  get end(){return this.road[this.road.length-1]}
  get finished(){return this.end===this.map.goal}
  get undoable(){return this.history.length>0}
  get resettable(){return this.road.length>this.map.start.length}
  get cancellable(){return this.saved.length>0}
  get disconnected(){return this.run.towers.filter(t=>!this.links.has(t.pad))}
  get ready(){return this.finished&&!this.disconnected.length}
  get occupied(){return this.run.towers.map(t=>t.pad)}
  get open(){return this.run.phase==='build'&&!this.run.needsMod}
  protected trace(road:number[]){return trace(this.run.mission,road)}
  protected valid(road:number[]){return validate(this.run.mission,road,this.budget,this.occupied)}
  protected next(to:number){
    if(!this.editing||!this.open)return null;
    const index=this.road.indexOf(to);
    if(index!==-1){
      if(index<this.map.start.length-1||this.end===to)return null;
      return this.road.slice(0,index+1);
    }
    if(this.finished)return this.detours.get(to)??null;
    return extend(this.run.mission,this.road,to,this.budget,this.occupied);
  }
  highlight(to:number){
    if(to===this.hover)return;
    this.hover=to;
    const next=to>=0?this.next(to):null;
    this.preview=next&&next.length>this.road.length?this.trace(next):[];
  }
  // Fold a road edge around two free cells, keeping all existing sites supplied.
  protected bends(first:number){
    const pairs=new Map<number,number[]>();
    const cols=this.grid.cols;
    for(let i=first;i<this.road.length-1;i++){
      const a=this.road[i],b=this.road[i+1];
      const side=Math.abs(a-b)===1?cols:1;
      for(const step of [side,-side]){
        const x=a+step,y=b+step;
        if(pairs.has(x)||pairs.has(y))continue;
        if(!this.grid.adjacent(a).includes(x)||!this.grid.adjacent(b).includes(y))continue;
        const path=this.road.slice();
        path.splice(i+1,0,x,y);
        if(this.valid(path)&&supported(this.run.mission,path,this.run.towers,this.grid,this.map.blocked)){
          pairs.set(x,path);
          pairs.set(y,path);
        }
      }
    }
    return pairs;
  }
  protected choices(){
    this.moves=this.finished?[]:this.grid.adjacent(this.end).filter(i=>!this.road.includes(i)&&this.next(i));
    if(this.ready&&this.road.length+2<=this.budget)this.detours=this.bends(1);
  }
  update(){
    this.warning='';
    this.hover=-1;
    this.preview=[];
    this.line=this.trace(this.road);
    const {mission,towers}=this.run;
    this.links=assignments(mission,this.road,towers,this.grid,this.map.blocked);
    this.free.clear();
    this.detours.clear();
    this.moves=[];
    if(this.editing)this.choices();
    else{
      for(let i=0;i<this.grid.sites.length;i++){
        const source=link(mission,this.road,towers,i,this.grid,this.map.blocked);
        if(source)this.free.set(i,source);
      }
    }
  }
  protected change(next:number[]){
    this.history.push(this.road);
    if(this.history.length>100)this.history.shift();
    this.road=next;
    this.update();
    return true;
  }
  pave(to:number){
    if(!this.editing||!this.open||to===this.end)return false;
    const next=this.next(to);
    if(next)return this.change(next);
    this.warning=this.map.blocked.includes(to)?'Rock blocks that tile.':this.occupied.includes(to)?'A tower occupies this tile.':
      this.map.start.includes(to)?'The first two tiles are fixed.':this.finished?'Tap an earlier tile to reroute.':'Leave room to reach the bunker.';
    return false;
  }
  undo(){
    if(!this.open||!this.editing||!this.undoable)return false;
    this.road=this.history.pop()!;
    this.update();
    return true;
  }
  reset(){
    if(!this.open||!this.editing||!this.resettable)return false;
    return this.change(this.map.start.slice());
  }
  edit(){
    if(this.editing||!this.open)return false;
    this.history=[];
    this.editing=true;
    this.update();
    return true;
  }
  cancel(){
    if(!this.open||!this.editing||!this.cancellable)return false;
    this.road=this.saved;
    this.editing=false;
    this.update();
    return true;
  }
  lock(){
    if(!this.open||!this.editing||!this.ready)return false;
    if(!this.valid(this.road))return false;
    this.saved=this.road.slice();
    this.editing=false;
    this.update();
    this.run.route=this.line;
    this.run.refreshSynergies();
    return true;
  }
  allows(pad:number,kind:number){
    const spot=this.free.get(pad);
    return !this.editing&&!!spot&&accepts(kind,spot.type);
  }
  canSell(t:Tower){
    return !this.editing&&supported(this.run.mission,this.road,this.run.towers.filter(o=>o!==t),this.grid,this.map.blocked);
  }
}

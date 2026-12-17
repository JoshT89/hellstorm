import type {Point} from "./data";

const columns=10, rows=5, spacing=136;
export const sites:Point[]=Array.from({length:columns*rows},(_,i)=>({
  x:180+spacing*(i%columns),y:198+spacing*Math.floor(i/columns)
}));

const neighbours=sites.map((_,i)=>{
  const list:number[]=[];
  if(i%columns!==columns-1)list.push(i+1);
  if(i>=columns)list.push(i-columns);
  if(i+columns<sites.length)list.push(i+columns);
  if(i%columns!==0)list.push(i-1);
  return list;
});

export function adjacent(index:number):number[]{
  return neighbours[index]?.slice()??[];
}

const boards=[
  {start:[20,21],goal:29,blocked:[14,37],budget:14},
  {start:[0,1],goal:49,blocked:[16,24,37],budget:16},
  {start:[10,11],goal:19,blocked:[14,18,26,33],budget:18}
];

export function layout(mission:number){
  const {start,goal,blocked}=boards[mission];
  return {
    start:start.slice(),goal,blocked:blocked.slice(),
    entry:{x:-40,y:sites[start[0]].y},exit:{x:1540,y:sites[goal].y}
  };
}

export function limit(mission:number,wave:number){
  return Math.min(24,boards[mission].budget+wave*2);
}

// Check the whole prefix, including occupied cells. This also guards against
// an old draft crossing a tower built since the player last edited the route.
function prefix(mission:number,road:number[],budget:number,occupied:number[]){
  const {start,goal,blocked}=boards[mission];
  if(road.length>budget||road[0]!==start[0]||road[1]!==start[1])return null;
  const used=new Set([...blocked,...occupied]);
  for(let i=0;i<road.length;i++){
    const cell=road[i];
    if(used.has(cell)||(cell===goal&&i!==road.length-1))return null;
    if(i>0&&!neighbours[road[i-1]].includes(cell))return null;
    used.add(cell);
  }
  return used;
}

export function validate(mission:number,road:number[],budget:number,occupied:number[]=[]):boolean{
  return road.at(-1)===boards[mission].goal&&prefix(mission,road,budget,occupied)!==null;
}

// Flood backwards from the waypoint. The bunker can be reached, but never
// crossed while paving towards a different cell.
function distances(to:number,goal:number,used:Set<number>){
  const costs=new Int8Array(sites.length).fill(-1);
  const queue=[to];
  costs[to]=0;
  for(let i=0;i<queue.length;i++){
    const cell=queue[i];
    if(cell===goal&&to!==goal)continue;
    for(const next of neighbours[cell]){
      if(costs[next]>=0||used.has(next))continue;
      costs[next]=costs[cell]+1;
      queue.push(next);
    }
  }
  return costs;
}

export function extend(mission:number,road:number[],to:number,budget:number,occupied:number[]=[]):number[]|null{
  const {goal}=boards[mission];
  const used=prefix(mission,road,budget,occupied);
  const tip=road.at(-1)!;
  if(!used||tip===goal||!sites[to]||used.has(to))return null;
  const costs=distances(to,goal,used);
  if(costs[goal]<0)return null;
  let steps=Infinity;
  for(const cell of neighbours[tip]){
    if(cell===goal&&to!==goal)continue;
    if(costs[cell]>=0)steps=Math.min(steps,costs[cell]+1);
  }
  if(road.length+steps+costs[goal]>budget)return null;

  // The first shortest approach may seal the only exit. Try the other
  // shortest approaches too, preferring the one with the fewest new bends.
  const path=road.slice();
  let best:number[]|null=null, fewestTurns=Infinity;
  const walk=(remaining:number,turns:number)=>{
    if(turns>=fewestTurns)return;
    if(!remaining){
      const reserve=to===goal?0:distances(to,goal,used)[goal];
      if(reserve<0||path.length+reserve>budget)return;
      best=path.slice();
      fewestTurns=turns;
      return;
    }
    const last=path.at(-1)!,direction=last-path.at(-2)!;
    for(const next of neighbours[last]){
      if(costs[next]!==remaining-1||(next===goal&&to!==goal))continue;
      path.push(next);
      used.add(next);
      walk(remaining-1,turns+Number(next-last!==direction));
      used.delete(next);
      path.pop();
    }
  };
  walk(steps,0);
  return best;
}

// Terrain, targeting and movement all use the same polyline. Measure distance
// along the rounded corners so demons keep a steady speed through the bend.
export function trace(mission:number,road:number[]):(Point & {dist:number})[]{
  const {entry,goal,exit}=layout(mission);
  const cells=[entry,...road.map(i=>sites[i])];
  if(road.at(-1)===goal)cells.push(exit);
  return polyline(cells);
}

export function polyline(cells:Point[]){
  const route:(Point & {dist:number})[]=[];
  function add({x,y}:Point){
    const prev=route.at(-1);
    const dist=prev?prev.dist+Math.hypot(x-prev.x,y-prev.y):0;
    route.push({x,y,dist});
  }
  for(let i=0;i<cells.length;i++){
    const a=cells[i-1],b=cells[i],c=cells[i+1];
    if(!a||!c||a.x===c.x||a.y===c.y){add(b);continue}
    const dx=36*Math.sign(a.x-b.x),dy=36*Math.sign(a.y-b.y);
    const ex=36*Math.sign(c.x-b.x),ey=36*Math.sign(c.y-b.y);
    for(let n=0;n<=5;n++){
      const t=n/5,incoming=(1-t)**2,outgoing=t*t;
      add({x:b.x+dx*incoming+ex*outgoing,y:b.y+dy*incoming+ey*outgoing});
    }
  }
  return route;
}

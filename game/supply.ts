import {guns} from "./data";
import {STANDARD_GRID, type Grid} from "./grid";
import {layout} from "./route";

type Built = readonly {pad:number;kind:number}[];
type Link = {type:"front"|"rear";via:number};

export const artillery = [2,5,8];

export function accepts(kind:number,type:Link["type"]){
  return Number.isInteger(kind)&&!!guns[kind]&&type===(artillery.includes(kind)?"rear":"front");
}

function occupant(towers:Built,pad:number){
  let found:Built[number]|undefined;
  for(const tower of towers){
    if(tower.pad!==pad)continue;
    if(found)return undefined;
    found=tower;
  }
  return found;
}

// A road contact always takes priority. A second row needs its own direct
// neighbour on that front, so one gun can never relay through another rear gun.
function connection(mission:number,road:readonly number[],towers:Built,pad:number,grid:Grid=STANDARD_GRID,blockedList?:readonly number[]):Link|null{
  if(!Number.isInteger(pad)||!grid.sites[pad]||road.includes(pad))return null;
  const blocked=blockedList??layout(mission).blocked;
  if(blocked.includes(pad))return null;
  const neighbours=grid.adjacent(pad);
  const source=neighbours.find(n=>road.includes(n));
  if(source!==undefined)return {type:"front",via:source};
  for(const n of neighbours){
    const anchor=occupant(towers,n);
    if(!anchor||!accepts(anchor.kind,"front")||blocked.includes(n))continue;
    if(grid.adjacent(n).some(i=>road.includes(i)))return {type:"rear",via:n};
  }
  return null;
}

export function link(mission:number,road:readonly number[],towers:Built,pad:number,grid:Grid=STANDARD_GRID,blocked?:readonly number[]):Link|null{
  return towers.some(t=>t.pad===pad)?null:connection(mission,road,towers,pad,grid,blocked);
}

// Recompute the links after a sale or route change. A battery can switch
// to another anchor regardless of which tower was built first.
export function assignments(mission:number,road:readonly number[],towers:Built,grid:Grid=STANDARD_GRID,blocked?:readonly number[]){
  const links=new Map<number,Link>();
  for(const {pad,kind} of towers){
    if(!occupant(towers,pad))continue;
    const supply=connection(mission,road,towers,pad,grid,blocked);
    if(supply&&accepts(kind,supply.type))links.set(pad,supply);
  }
  return links;
}

export function supported(mission:number,road:readonly number[],towers:Built,grid:Grid=STANDARD_GRID,blocked?:readonly number[]){
  return assignments(mission,road,towers,grid,blocked).size===towers.length;
}

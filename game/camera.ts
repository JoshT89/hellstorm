import {H,W} from './data';
import type {Run} from './sim';
import {clamp} from './ink';

// The entire board (canvas, art and interactive pads) shares one transform.
// Supports smooth auto-framing, mouse wheel zoom, 1-finger drag pan, and
// native 2-finger pinch-to-zoom on phones and tablets.
export class Camera {
  zoom=false;
  zoomLevel=1;
  pan?:{x:number;y:number};
  private x=0;
  private y=0;
  private scale=0;
  private pointers=new Map<number,{x:number;y:number}>();
  private anchor?:{x:number;y:number;ox:number;oy:number};
  private pinch?:{dist:number;zoom:number;midX:number;midY:number;ox:number;oy:number};
  dragged=false;

  reset(){
    this.pan=undefined;
    this.zoom=false;
    this.zoomLevel=1;
    this.pointers.clear();
    this.anchor=undefined;
    this.pinch=undefined;
  }

  toggle(){
    const on=!this.zoom;
    this.reset();
    this.zoom=on;
    this.zoomLevel=on?1.65:1;
  }

  wheel(deltaY:number){
    const next=clamp(this.zoomLevel*(deltaY<0?1.14:.88),1,2.2);
    this.zoomLevel=next;
    this.zoom=next>1.04;
    if(!this.zoom)this.pan=undefined;
  }

  down(id:number,x:number,y:number){
    this.pointers.set(id,{x,y});
    if(this.pointers.size===1){
      this.dragged=false;
      this.pinch=undefined;
      if(this.zoom)this.anchor={x,y,ox:this.x,oy:this.y};
    }else if(this.pointers.size===2){
      const [a,b]=[...this.pointers.values()];
      this.dragged=true;
      this.anchor=undefined;
      this.pinch={
        dist:Math.max(10,Math.hypot(a.x-b.x,a.y-b.y)),
        zoom:this.zoomLevel,
        midX:(a.x+b.x)*.5,
        midY:(a.y+b.y)*.5,
        ox:this.x,
        oy:this.y
      };
    }
  }

  drag(id:number,x:number,y:number){
    if(!this.pointers.has(id))return false;
    this.pointers.set(id,{x,y});
    if(this.pinch&&this.pointers.size>=2){
      const [a,b]=[...this.pointers.values()];
      const dist=Math.max(10,Math.hypot(a.x-b.x,a.y-b.y));
      const midX=(a.x+b.x)*.5,midY=(a.y+b.y)*.5;
      const next=clamp(this.pinch.zoom*(dist/this.pinch.dist),1,2.2);
      this.zoomLevel=next;
      this.zoom=next>1.04;
      if(this.zoom){
        this.pan={x:this.pinch.ox+(midX-this.pinch.midX),y:this.pinch.oy+(midY-this.pinch.midY)};
      }else{
        this.pan=undefined;
      }
      this.dragged=true;
      return true;
    }
    if(!this.anchor)return false;
    const p=this.anchor;
    const dx=x-p.x,dy=y-p.y;
    if(!this.dragged&&Math.hypot(dx,dy)<7)return false;
    this.dragged=true;
    this.pan={x:p.ox+dx,y:p.oy+dy};
    return true;
  }

  up(id:number){
    this.pointers.delete(id);
    if(this.pointers.size<2)this.pinch=undefined;
    if(this.pointers.size===1&&this.zoom){
      const only=[...this.pointers.values()][0];
      this.anchor={x:only.x,y:only.y,ox:this.x,oy:this.y};
    }else if(this.pointers.size===0){
      this.anchor=undefined;
    }
  }

  frame(board:HTMLElement,r:Run,dt:number,shakeX:number,shakeY:number){
    const area=board.parentElement!,w=area.clientWidth,h=area.clientHeight;
    if(!w||!h)return;
    const f=r.frontier!,p=f.plan,sites=p.grid.sites;
    const points=[...p.road.map(i=>sites[i]),...r.towers];
    if(r.purge&&p.divineLight>=0)points.push(sites[p.divineLight]);
    if(p.editing){
      for(const i of p.editArea)points.push(sites[i]);
    }else if(f.drafting||f.moving){
      for(const i of p.free.keys())points.push(sites[i]);
    }
    const left=Math.max(0,Math.min(...points.map(a=>a.x))-155);
    const top=Math.max(0,Math.min(...points.map(a=>a.y))-169);
    const bottom=Math.min(H,Math.max(...points.map(a=>a.y))+122);
    const fit=Math.min(w/(W-left),h/(bottom-top));
    const scale=Math.min(fit,Math.max(w/W,h/H)*1.28)*(this.zoom?this.zoomLevel:1);
    const bound=(d:number,space:number)=>space>=0?space/2:clamp(d,space,0);
    const x=bound(this.pan?.x??w/2-(left+W)*.5*scale,w-W*scale);
    const y=bound(this.pan?.y??h/2-(top+bottom)*.5*scale,h-H*scale);
    const factor=!this.scale||this.pan||this.pinch?1:p.editing&&p.drawing?0:1-Math.exp(-dt*12);
    this.x+=(x-this.x)*factor;
    this.y+=(y-this.y)*factor;
    this.scale+=(scale-this.scale)*factor;
    board.style.transform='translate3d('+(this.x+shakeX).toFixed(2)+'px,'+(this.y+shakeY).toFixed(2)+'px,0) scale('+this.scale.toFixed(5)+')';
  }
}

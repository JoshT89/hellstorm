import {before,test} from 'node:test';
import assert from 'node:assert/strict';
import {createCanvas,loadImage,Path2D} from '@napi-rs/canvas';
import {defaults,foes,guns,W,H} from '../game/data';
import {Run} from '../game/sim';
import {loadArt,paint} from '../game/paint';
import {Stage} from '../game/stage';
import {flight} from '../game/travel';
import {FrontierArt} from '../game/frontier-art';
import {SNARE,SAW,CHRONO,PYRE} from '../game/frontier';
import {sites} from '../game/route';

// Use real sprites and a raster canvas. A simulation test alone won't catch
// a disconnected renderer, a blank atlas or a beam drawn off the battlefield.
before(async()=>{
  const names=['fx',...guns.map((_,i)=>'a'+i),...foes.map((_,i)=>'h'+i),'dropship','dropbox','d0','d4','d5','d6','d7','landmarks'];
  const assets=await Promise.all(names.map(n=>loadImage('public/'+n+'.webp')));
  const stock=new Map(names.map((name,i)=>['/'+name+'.webp',assets[i]]));
  // Keep the native drawImage handle while adapting the browser's src setter.
  const pool=[...assets];
  function Image(){
    const img=pool.shift()!;
    Object.defineProperty(img,'src',{set(v:string){
      assert.equal(stock.get(v),img,'unexpected sprite '+v);
    }});
    return img;
  }
  const createElement=()=>Object.assign(createCanvas(1,1),{addEventListener(){}});
  Object.assign(globalThis,{Image,Path2D,document:{createElement}});
  art=loadArt(run);
});
const run=new Run(0,false,1);
let art:ReturnType<typeof loadArt>;
const focus={pad:-1,hover:-1,gun:-1,target:false,aim:null};
function surface(){
  return createCanvas(W,H).getContext('2d') as unknown as CanvasRenderingContext2D;
}
function coverage(c:CanvasRenderingContext2D,x:number,y:number,w:number,h:number){
  const data=c.getImageData(x,y,w,h).data;
  let pixels=0;
  for(let i=3;i<data.length;i+=4)if(data[i]>80)pixels++;
  return pixels;
}

test('the live battle renderer receives a real attack and draws the projectile between tower and victim',()=>{
  assert.equal(run.listener,art.stage);
  run.build(1,1);
  run.begin();
  for(let frame=0;frame<49;frame++){
    run.step(1/60);
    art.stage.update(run,true);
  }
  assert.ok(art.stage.poses.has(run.towers[0]));
  const frame=surface();
  paint(frame,run,art,focus,defaults);
  const idle=surface();
  const empty=new Stage();
  empty.poses=art.stage.poses;
  paint(idle,run,{...art,stage:empty},focus,defaults);
  const sample=(c:CanvasRenderingContext2D)=>c.getImageData(85,396,80,114).data;
  const a=sample(frame),b=sample(idle);
  assert.ok(a.filter((n,i)=>Math.abs(n-b[i])>40).length>550,'ice bolt is missing on the map');
});

test('air net, saw, chrono well and solar pyre draw distinct active fields over real road tiles',()=>{
  const field=new FrontierArt();
  const pixels=[];
  for(const id of [SNARE,SAW,CHRONO,PYRE]){
    const r=new Run(0,false,1,true,true),f=r.frontier!,pad=f.minePads[0];
    const {x,y}=sites[pad],c=surface();
    f.deck=[id];
    assert.ok(f.choose(id,pad));
    field.roadObjects(c,r,focus);
    assert.ok(coverage(c,x-34,y-34,68,68)>600);
    r.spawn(id===SNARE?3:0,136);
    f.checkMines(.01);
    field.roadObjects(c,r,focus);
    const area=coverage(c,x-180,y-180,360,360);
    assert.ok(area>6000);
    pixels.push(area);
  }
  assert.equal(new Set(pixels).size,4);
});

test('all defences visibly fire, draw moving effects, and keep the turret and demon visible',()=>{
  const canvas=surface();
  const times=[.045,.084,.18,.062,.094,.065,.135,.061,.14,.13,.154,.075,.07,.055,.26,.14,.32,.18,.12,.14];
  const signatures=new Set<number>();
  for(let i=0;i<guns.length;i++){
    const r=new Run(0,false,1);
    const stage=r.listener=new Stage();
    r.build(0,i);r.begin();
    const e=r.spawn(2,215);
    const t=r.towers[0];
    r.fire(t);
    assert.ok(stage.poses.has(t),guns[i].name);
    const frames=[];
    for(const time of [times[i],times[i]+.06]){
      r.advanceEffects(time-r.time);
      stage.update(r,true);
      canvas.clearRect(0,0,W,H);
      stage.air(canvas,r.time,false);
      const pixels=coverage(canvas,0,40,472,552);
      frames.push(pixels);
      assert.ok(pixels>100,guns[i].name+' produced too few pixels at '+time);
    }
    assert.notEqual(frames[0],frames[1],guns[i].name+' should move');
    signatures.add(frames[0]);
    r.advanceEffects(4);
    stage.update(r,true);
    paint(canvas,r,{...art,stage},focus,defaults);
    assert.ok(coverage(canvas,t.x-50,t.y-81,100,76)>2600,guns[i].name+' tower disappeared');
    assert.ok(coverage(canvas,e.x-38,e.y-92,76,81)>1250,'monster disappeared');
  }
  assert.equal(signatures.size,guns.length);
});

test('a fatal shell leaves its target visible until landing, then renders gore only when enabled',()=>{
  const c=surface();
  for(const gore of [true,false]){
    const r=new Run(0,false,1);
    const stage=r.listener=new Stage();
    r.build(0,2);r.begin();
    const e=r.spawn(0,212);
    r.fire(r.towers[0]);
    const pending=()=>{
      const shown:number[]=[];
      stage.dying(v=>{if(v.hp>0)shown.push(v.id)});
      return shown;
    };
    r.advanceEffects(flight[2]-.01);
    stage.update(r,gore);
    assert.deepEqual(pending(),[e.id]);
    r.advanceEffects(.02);
    stage.update(r,gore);
    assert.deepEqual(pending(),[]);
    r.advanceEffects(.18);
    c.clearRect(0,0,W,H);
    stage.ground(c,r.time,gore);
    c.clearRect(0,0,W,H);
    stage.air(c,r.time,gore);
    const impact=c.getImageData(0,250,420,345).data;
    assert.ok(coverage(c,0,250,420,345)>18500);
    c.clearRect(0,0,W,H);
    stage.air(c,r.time,false);
    const clean=c.getImageData(0,250,420,345).data;
    assert.equal(impact.some((n,i)=>n!==clean[i]),gore);
  }
});

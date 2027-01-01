import {foes, isAir, isBoss} from "./data";
import {getRig, piece} from "./demon-rig";
import type {Unit} from "./sim";

type C = CanvasRenderingContext2D;
const TAU = Math.PI*2;
const {sin, cos, max, min, abs, pow} = Math;
const foot = [285,265,277,285,270,261,271,251,284,289,294,288,282,272,286,262,286,290,290,288];
const stride = [81,134,78,84,61,140,98,53,87,94,110,105,68,90,82,126,84,96,92,108];
const hues = [
  "#ff5f13","#ff650d","#ffa52d","#f450ff","#c9fa04","#37efff",
  "#ff2313","#ff9900","#ff5c0c","#ff5412","#ffc635","#ff2110",
  "#ff3442","#c968ff","#ff6a14","#d44cff","#88ff2a","#e61a38","#86f222","#ffba30"
];
const eyes = [
  [208,114],[248,124],[198,77],[243,142],[202,73],[227,84],
  [169,103],[182,64],[215,94],[230,106],[209,98],[223,86],
  [202,162],[192,128],[208,108],[220,102],[198,96],[172,78],[198,120],[162,84]
];

function oval(c:C,x:number,y:number,r:number,ry:number,color:string,angle=0){
  c.beginPath();
  c.ellipse(x,y,r,ry,angle,0,TAU);
  c.fillStyle=color;
  c.fill();
}

function glow(c:C,x:number,y:number,r:number,color:string){
  const g=c.createRadialGradient(x,y,0,x,y,r);
  g.addColorStop(0,color+"bf");
  g.addColorStop(.4,color+"68");
  g.addColorStop(1,color+"00");
  c.fillStyle=g;
  c.fillRect(x-r,y-r,r*2,r*2);
}

function line(c:C,x:number,y:number,dx:number,dy:number,color:string,width:number){
  c.strokeStyle=color;
  c.lineWidth=width;
  c.beginPath(); c.moveTo(x,y); c.lineTo(x+dx,y+dy); c.stroke();
}

function spark(c:C,x:number,y:number,r:number,color:string){
  glow(c,x,y,r*3,color);
  oval(c,x,y,r,r*.8,"#fff7af");
  line(c,x-r*1.8,y,r*3.6,0,"#fff8c7",r*.36);
}

function circle(c:C, x:number, y:number, r:number, ry:number,color:string,width:number){
  c.beginPath();
  c.ellipse(x,y,r,ry,0,0,TAU);
  c.lineWidth=width;
  c.strokeStyle=color;
  c.stroke();
}

function heat(c:C,x:number,y:number,w:number,h:number,phase:number,color:string,shear=0){
  // Alternating tongues of fire follow the direction of movement.
  for(let j=0;j<5;j++){
    const dx=x+(j-2)*w*.38;
    const v=(phase+j*.317)%1;
    const dy=y-h*(1-.09*abs(2-j))*(.68+.3*cos(v*TAU));
    const wind=shear+sin(v*TAU)*.44*w;
    c.fillStyle=j%2?color:"#fe4808";
    c.beginPath(); c.moveTo(dx-w*.46,y);
    c.quadraticCurveTo(dx-w*.55,y-h*.32,dx+wind,dy);
    c.quadraticCurveTo(dx+w*.58,y-h*.26,dx+w*.4,y);
    c.fill();
    oval(c,dx+w*.02,y-h*.07,w*.32,h*.21,"#ffda48",wind/h);
  }
}

function rune(c:C,x:number,y:number,r:number,t:number,color:string){
  c.save();
  c.translate(x,y);
  c.scale(1,.36);
  c.rotate(t);
  circle(c,0,0,r,r,color,4);
  circle(c,0,0,r*.82,r*.82,color+"8c",5);
  for(let i=0;i<12;i++){
    c.rotate(Math.PI/6);
    const a=i%3===0?r*.65:r*.82;
    line(c,0,r,0,a-r,color,5);
    if(i%3===0)line(c,-8,r+10,8,10,color,5);
  }
  c.restore();
}

function motes(c:C,t:number,color:string,count:number,spread=1){
  c.save();
  for(let i=0;i<count;i++){
    const age=(t*.84+i*.618)%1;
    const x=154+spread*(147*cos(i*13.7)+sin(age*11+i)*22)-age*45;
    const y=262-age*(220+75*cos(i*3));
    c.globalAlpha=sin(age*Math.PI);
    line(c,x,y,-4,-11,color,6);
    line(c,x,y,-2,-6,"#fff5ad",3);
  }
  c.restore();
}

function stomp(c:C,a:number,side:number,color:string){
  const q=(a/Math.PI+.5)%1;
  if(q>.6)return;
  const x=150+side*60-80*q;
  c.save();
  c.globalAlpha=1-q/.6;
  circle(c,x,0,44+q*130,15+q*36,color,8);
  for(let i=0;i<5;i++){
    const sign=i%2?1:-1;
    const width=8+i;
    const dx=x+sign*(30+q*(80+i*40));
    const dy=6-q*(110+i*17)+q*q*260;
    oval(c,dx,dy,width,width*.65,"#47251d",i+q*5);
    line(c,dx-8,dy-6,10,-2,color,5);
  }
  c.restore();
}

function ground(c:C,e:Unit,phase:number,t:number,lift:number){
  const k=e.kind;
  c.save();
  oval(c,155,7,Math.max(76,128-lift*.4),34,"#240a1170",.06);
  oval(c,153,3,Math.max(58,98-lift*.38),22,"#18060dc4",.06);
  if(k===2||k===8||k===9||k===11||k===14||k===17)stomp(c,phase,cos(phase)>0?1:-1,k===2?"#ffbc74":hues[k]);
  if(k===6||k===16)rune(c,150,2,86,t*1.8,k===16?"#88ff2a":"#df2e3c");
  if(isBoss(k)&&k!==9)rune(c,150,0,141,t*(k===10||k===19?1.2:-1.35),k===18&&e.molted?"#46f2ff":hues[k]);
  if(k===4||k===12||e.acid>0){
    oval(c,150,8,106,22,"#a5e9156d");
    circle(c,150,8,111,22,"#d2ff47",4);
    for(let i=0;i<5;i++){
      const a=(t*1.4+i*.2)%1;
      const x=152+111*sin(i*4.5+a*3),y=5-64*a;
      oval(c,x,y,10-7*a,10-7*a,"#74960f");
      oval(c,x-2,y-2,6-5*a,6-5*a,"#deff32");
    }
  }
  if(e.slow>0){
    oval(c,150,0,133,33,"#6de9ff9d");
    circle(c,150,0,138,35,"#c4ffff",5);
  }
  c.restore();
}

function status(c:C,e:Unit,t:number,gore:boolean){
  const k=e.kind;
  if(e.slow>0){
    // A broken crown of ice around the contact patch.
    for(let i=0;i<7;i++){
      const x=54+32*i, y=foot[k]+10-abs(3-i)*5;
      const h=33+21*cos(1.7*i)+7*cos(t*3+i);
      const xTip=x+(i-3)*9;
      c.strokeStyle="#056486"; c.fillStyle="#74e8fc"; c.lineWidth=4;
      c.beginPath();c.moveTo(x-19,y);c.lineTo(xTip,y-h);c.lineTo(x+19,y);
      c.lineTo(x,y+7);c.closePath();c.fill();c.stroke();
      line(c,x-8,y-3,(xTip-x)*.76+6,-h*.65,"#f1ffff",5);
    }
  }
  if(e.burn>0){
    heat(c,131,foot[k]-8,45,71,t*3.5,"#ff9822",-15);
    motes(c,t*2.4,"#ff6e0b",7,.63);
  }
  if(e.acid>0)glow(c,112,129,101,"#c0ff0a");
  if(gore&&e.hp<e.max*.66&&k!==5){
    for(let i=0;i<3;i++){
      const q=(t*2.2+i*.411)%1;
      const x=122-52*i-54*q;
      const y=163+97*q*q;
      oval(c,x,y,7,10,"#670319",.47);
      oval(c,x-1,y-3,5,6,k===4?"#c4ff2d":"#ff3021",.47);
    }
  }
}

function health(c:C,e:Unit,y:number,size:number){
  if(e.hp>=e.max&&!isBoss(e.kind))return;
  const boss=isBoss(e.kind);
  const w=boss?size*.92:Math.min(92,size*.78),h=boss?12:8;
  const frac=max(0,min(1,e.hp/e.max));
  const ink=e.slow>0?"#81f6ff":e.acid>0?"#cfff33":e.burn>0?"#ff962c":
    boss||frac<.23?"#ff4b38":frac<.5?"#ffcc43":"#91f647";
  c.save();
  c.translate(e.x-w/2,e.y+y);
  c.fillStyle="#170b12";
  c.beginPath();c.moveTo(-4,0);c.lineTo(0,-4);c.lineTo(w+5,-4);
  c.lineTo(w+5,h);c.lineTo(w,h+4);c.lineTo(-4,h+4);c.closePath();c.fill();
  c.fillStyle="#502027"; c.fillRect(0,0,w,h);
  c.fillStyle=ink;c.fillRect(0,0,Math.ceil(w*frac),h);
  c.fillStyle="#fff2afaa";c.fillRect(0,0,Math.ceil(w*frac),2);
  if(boss){
    for(let i=1;i<5;i++)line(c,w*i/5,0,0,h,"#210d14",2);
  }
  // Crisp status pips beside wounded demon HP bars for instant readability.
  let px=w+9;
  if((e.shield??0)>0){
    oval(c,px,h/2,5.5,5.5,"#240836");
    oval(c,px,h/2,3.6,3.6,"#e46cff");
    px+=11;
  }
  if((e.aegis??0)>0){
    oval(c,px,h/2,5.5,5.5,"#1a1004");
    oval(c,px,h/2,3.6,3.6,"#ffe268");
    px+=11;
  }
  if(e.acid>0){
    oval(c,px,h/2,5,5,"#1a2408");
    oval(c,px,h/2,3.4,3.4,"#d2ff36");
    px+=10;
  }
  if(e.slow>0){
    c.fillStyle="#0d2638";
    c.beginPath();c.moveTo(px,h/2-5.5);c.lineTo(px+5.5,h/2);c.lineTo(px,h/2+5.5);c.lineTo(px-5.5,h/2);c.closePath();c.fill();
    c.fillStyle="#7ef6ff";
    c.beginPath();c.moveTo(px,h/2-3.5);c.lineTo(px+3.5,h/2);c.lineTo(px,h/2+3.5);c.lineTo(px-3.5,h/2);c.closePath();c.fill();
    px+=10;
  }
  if(e.burn>0){
    oval(c,px,h/2,5,5,"#2e1008");
    oval(c,px,h/2,3.4,3.4,"#ff9824");
  }
  c.restore();
}

function render(c:C,e:Unit,img:HTMLImageElement,time:number,gore:boolean,portrait:boolean){
  if(!img?.naturalWidth||e.hp<=0)return;
  const rig=getRig(img,e.kind);
  const k=e.kind, color=hues[k], size=foes[k].size;
  const p=TAU*(e.dist/stride[k]+(e.id*.61803)%1);
  const s=sin(p), a=cos(p), left=max(0,s), right=max(0,-s);
  const t=time+(e.id*.37)%13, wave=sin(7*t), flap=sin(t*16);
  const charging=k===9&&e.age%5>=3.8;
  const frenzy=e.hp<e.max*.5;
  const cast=k===6?pow(min(1,e.pulse/2),6):k>=10?pow(min(1,e.pulse/4),8):0;
  const lift=[
    29*abs(s),38*max(0,-a)+14*abs(s),14*s*s,94+21*wave-10*flap,9*abs(s),
    58+28*sin(5*t),17+8*wave,13*abs(s),10*s*s,12*s*s,21*abs(s),12*s*s,
    12*abs(s),96+24*wave-12*flap,12*s*s,64+24*sin(5*t),14*abs(s),12*s*s,14*abs(s),56+20*sin(4*t)
  ][k]??12*abs(s);
  const roll=[
    .095*a, .14*s, .063*a, .10*wave, -.085*a, -.09*wave,
    .044*wave, .084*a, .049*a, .059*s+(charging?.15:0), .056*s, .051*a,
    .06*a, .11*wave, .055*a, .08*wave, .07*s, .06*s, .05*a, .06*wave
  ][k]??.05*a;
  const hit=max(0,e.flash/.09);
  const flash=(e.burn>0?.16:.48)*hit;
  const part=(name:string,angle=0,x=0,y=0,sx=1,sy=1)=>
    piece(c,rig,name,flash,angle,x,y,sx,sy);

  c.save();
  c.translate(e.x,e.y+size*.09);
  c.scale(e.face*size/300,size/300);
  c.translate(-150,0);
  ground(c,e,p,t,lift);
  c.translate(150-hit*10,-foot[k]-lift+150);
  c.rotate(roll-hit*.062);
  c.translate(-150,-150);

  if(isBoss(k)||isAir(k)||k===5||k===15)glow(c,150,127,isBoss(k)?190:144,color);
  if(e.slow>0)glow(c,150,196,180,"#30ddff");
  if(e.burn>0){
    glow(c,150,172,195,"#ff450b");
    heat(c,128,228,79,245,t*2.4,"#ef2e0e",-37);
  }
  if(k===7&&frenzy)glow(c,150,132,191,"#ff091f");

  // Each rig has its own centre of mass, gait, articulation and attack timing.
  switch(k){
    case 0: // Bounds from toe to toe. Arms pump against the hips.
      part("joints");
      part("tail",-.28*s);
      part("far",-.57+.61*a,-3+8*a,-10-30*right);
      part("fist",-.18*a,2*a,-10*s);
      part("body");
      part("leg",.46-.53*a,5*a,-7-27*left);
      part("claw",.36*a,-8*a,10*s);
      break;
    case 1: // Gallop. Rear feet fold in, then the forelegs reach.
      motes(c,t*2.7,"#ff9829",5,.86);
      heat(c,121,104,48,117,t*4,"#ff9400",-109);
      part("joints");
      part("tail",.33*s);
      part("far",.6*s,34*a,12*s);
      part("leg",.85-.35*a,27,-24,.86,.89);
      part("body");
      part("back",-.41+.56*a,11*a,-21*left);
      part("leg",.34-.45*a,-6,-38*right);
      for(let i=0;i<3;i++){
        const v=(t*2+i*.37)%1;
        line(c,94-120*v,87+i*20,38-10*v,-7,"#ff8127",6);
      }
      break;
    case 2: // Shoulder-led heavy march with counter-swinging fists.
      part("joints");
      part("far",-.53+.54*a,6*a,-11-20*right);
      part("claw",.14*a,9*a,13*s);
      part("body");
      part("leg",.14-.53*a,9*a,-16*left);
      part("fist",.27*a,-8*a,-20*s);
      break;
    case 3: // Wing stroke and recovery have separate articulation.
      part("joints");
      part("farWing",-.27*flap,0,1,1,.78+.22*flap);
      part("wing",.42*flap,0,0,1,.82+.16*flap);
      part("leg",.18*wave-.26);
      part("body");
      part("claw",-.24*wave,0,6*flap);
      motes(c,t,color,4,.95);
      break;
    case 4: // Weighty waddle with trailing, bursting pustules.
      part("joints");
      part("far",.38*a,-15*a,-14*right);
      part("fist",.25*a,6*a,6*s);
      part("leg",-.30+.4*a,12*a,-19*left);
      part("body");
      part("claw",-.24*a,0,13*s);
      for(let i=0;i<4;i++){
        const q=(t*1.2+i*.35)%1;
        const x=84+32*sin(i*7+q),y=86-84*q,r=15*(1-q);
        oval(c,x,y,r,r,"#57760e");
        oval(c,x,y-2,r*.86,r*.78,"#dfff21");
        oval(c,x-4,y-4,r*.36,r*.26,"#fcffe9");
      }
      line(c,199,153,1,30+13*wave,"#70ff44",7);
      break;
    case 5: // The spectral ribcage drifts ahead of trailing ectoplasm.
      c.save();
      for(let i=0;i<3;i++){
        c.globalAlpha=.11+i*.085;
        part("body",0,-108+28*i,24*sin(t*7-.75*i));
        part("tail",sin(t*8+i)*.31,-85+18*i,7*i);
      }
      c.restore();
      part("tail",.21*wave);
      part("fist",-.29*wave,4,-4*wave);
      part("body");
      part("claw",.41*wave-.26,0,-14*s);
      motes(c,t*1.2,color,5);
      break;
    case 6: { // The staff is raised before the priest emits a healing pulse.
      const angle=.12*a-.28*cast;
      part("joints");
      part("cloak",.23*wave);
      part("leg",.17*a);
      part("body");
      part("claw",.17*wave-.3*cast,13*cast,-8*wave);
      part("staff",angle,0,-31*cast);
      c.save(); c.translate(221,148-31*cast);c.rotate(angle);
      spark(c,34,-78,9+cast*14,cast>.6?"#91fa52":"#ff3014");
      c.restore();
      if(cast>.05)motes(c,t*1.6,"#c7ff37",5);
      break;
    }
    case 7: // Rapid alternating, pointed leg strikes.
      part("joints");
      part("far",-.14+.22*a,8*a,-18*right);
      part("back",-.17-.36*a,14*a,-27*left);
      part("claw",.28*a,9*s,-28*right);
      part("body");
      part("leg",-.45*a,12*a,-31*left);
      if(frenzy){
        spark(c,237,95,9,"#ff3200");
        spark(c,170,92,10,"#ff3200");
      }
      break;
    case 8: // Slow slabs of basalt shed cinders when they land.
      motes(c,t*1.5,color,8);
      part("joints");
      part("far",-.44+.48*a,11*a,-9-22*right);
      part("claw",-.15*a,10*a,-15*s);
      part("body");
      part("leg",.21-.39*a,0,-20*left);
      part("fist",.21*a,3*s,11*s);
      glow(c,92,93,44+11*wave,color);
      break;
    case 9: // The Warden's vents ignite as it drops into a charge.
      for(let i=0;i<2;i++){
        const x=42+48*i,y=39-20*i;
        glow(c,x,y,33+12*wave,color);
        heat(c,x,y,15,charging?125:39,t*4+i*.15,"#ff7c0c",charging?-98:-19);
      }
      part("joints");
      part("far",-.53+.46*a,-7*a,-13-19*right);
      part("claw",.29*a,9*a,-13*s);
      part("body");
      part("leg",.24-.41*a,-4*a,-23*left);
      part("fist",.29*a,-13*a,-17*s);
      spark(c,161,160,9+3*wave,color);
      if(charging)for(let j=0;j<5;j++)line(c,39,92+j*25,-55-j*11,24,"#ffb12b",5);
      break;
    case 10: // Royal stride, turning cloak and an outstretched summoning hand.
      part("joints");
      part("cloak",.17*wave);
      part("far",-.43+.48*a,5*a,-28*right);
      part("claw",.23*a-cast*.49,15*cast,-18*cast);
      part("body");
      part("leg",.28-.4*a,7*a,-25*left);
      part("fist",.25*a+cast*.28,-7*cast,-14*s-16*cast);
      spark(c,178,184,9+cast*13,color);
      if(cast>.08)rune(c,257,180-58*cast,45+51*cast,t*3.5,"#ffe07d");
      motes(c,t,color,9);
      break;
    case 11: // Malachar braces to cast, then lunges once wounded.
      heat(c,135,171,65+22*cast,195+47*cast,t*2.1,"#ff2711",-42);
      part("joints");
      part("far",-.27+.35*a,18*a,-22*right);
      part("claw",.24*a-.38*cast,8*a,-14*s-14*cast);
      part("body");
      part("leg",-.36*a,2*a,-26*left);
      part("fist",.19*a+.24*cast,-17*a,12*s-19*cast);
      motes(c,t*(frenzy?2.5:1.7),color,frenzy?15:8);
      if(cast>.05||frenzy)glow(c,221,73,65+25*cast,color);
      break;
    case 12: // Broodmother: pulsing crimson egg sacs & scuttling bob.
      glow(c,128,125,84+16*wave,"#ff2a3c");
      part("body",0,0,4*abs(s),1+.04*wave,1-.04*wave);
      motes(c,t*1.1,"#ff4c58",4,.7);
      break;
    case 13: // Dread Shrieker: swooping skeletal bat-horror with ectoplasmic mist.
      motes(c,t*1.4,"#cf6aff",6,.95);
      part("body",-.06*flap,0,6*wave,1+.05*flap,1-.06*flap);
      break;
    case 14: // Brimstone Hulk: incandescent volcanic glow & surging embers.
      if((e.surge??0)>0)glow(c,150,145,165+24*wave,"#ff7812");
      motes(c,t*2.2,"#ff9a22",9,.9);
      part("body",0,0,-8*abs(s),1+.03*s,1-.03*s);
      break;
    case 15: // Void Leech: hovering parasite wrapped in crackling violet Null Shield!
      part("body",.06*wave,0,6*sin(t*6));
      if((e.shield??0)>0){
        glow(c,150,150,155,"#c84cff");
        circle(c,150,150,136+6*wave,132-6*wave,"#e888ff",5);
        circle(c,150,150,118,118,"#a64cff88",3);
      }
      motes(c,t*1.5,"#e082ff",6,.8);
      break;
    case 16: // Plague Butcher: toxic green mist & heavy bloodied stride.
      motes(c,t*1.2,"#9cff2e",6,.78);
      part("body",0,0,-5*abs(s),1+.02*a,1-.02*a);
      if((e.antiHeal??0)>0)circle(c,150,150,112,112,"#fff066",5);
      break;
    case 17: // Goremaw the Flayer (BOSS): roaring crimson maw aura & heavy stride.
      glow(c,150,158,150+24*wave,"#e61a38");
      part("body",0,0,-6*abs(s),1+.03*wave,1-.03*wave);
      motes(c,t*(frenzy?2.4:1.6),"#ff3044",frenzy?14:8);
      break;
    case 18: // Vexis the Fleshweaver (BOSS): shifting toxic-green -> icy-cyan adaptive aura!
      glow(c,150,145,155+22*wave,e.molted?"#46f2ff":"#8ef224");
      part("body",0,0,-5*abs(s),1+.025*sin(t*5),1-.025*sin(t*5));
      motes(c,t*1.7,e.molted?"#7efaff":"#a6ff36",10);
      break;
    case 19: // Azrael the Sun-Eater (BOSS): blazing eclipse halo & spinning Dark Solar Aegis!
      glow(c,150,120,175+25*wave,"#ffb830");
      part("body",-.03*flap,0,8*wave,1+.03*flap,1-.03*flap);
      if((e.aegis??0)>0){
        c.save();c.translate(150,150);c.rotate(t*2.8);
        circle(c,0,0,152,152,"#180804",12);
        circle(c,0,0,152,152,"#ffe468",6);
        circle(c,0,0,132,132,"#ff6824",4);
        c.restore();
      }
      motes(c,t*2.2,"#ffcf54",14);
      break;
  }

  const [ex,ey]=eyes[k];
  spark(c,ex,ey,(isBoss(k)?6:8)+1.3*sin(10*t),color);
  status(c,e,t,gore);
  c.restore();

  if(!portrait)health(c,e,-size*((foot[k]+lift-8)/300),size);
}

export function drawDemon(c:C,e:Unit,img:HTMLImageElement,time:number,gore:boolean){
  render(c,e,img,time,gore,false);
}

export function drawDemonPortrait(c:C,e:Unit,img:HTMLImageElement,time:number,gore:boolean){
  render(c,e,img,time,gore,true);
}

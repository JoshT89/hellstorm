import type {Sound} from "./sim";
import { CombatAudio, type DemonAction } from "./combat-audio";
import { ClassicalOrchestra } from "./classical-audio";

// The two instrumental stems share a clock. Combat adds a layer without
// interrupting the breakbeat, even when the simulation runs at 2x or 3x.
// Toggle Classical Mode anytime for refined Baroque carnage!
class Mixer {
  ctx?:AudioContext;
  out?:GainNode;
  fuzz?:AudioBuffer;
  private score?:GainNode;
  private attack?:GainNode;
  private subBoost?:BiquadFilterNode;
  private orchestra?:ClassicalOrchestra;
  private loading=false;
  private enabled=true;
  private fighting=false;
  private highIntensity=false;
  private classicalMode=false;
  busy:Partial<Record<Sound,number>>={};
  private effects?:CombatAudio;
  private effectsEnabled=true;
  set sound(enabled:boolean){
    this.effectsEnabled=enabled;
    this.syncEffects();
  }
  get sound(){return this.effectsEnabled}
  private syncEffects=()=>this.effects?.enable(this.sound&&!document.hidden);
  weapon=(kind:number, pan:number, level:number, speed=1, impactPan=pan)=>{
    this.effects?.weapon(kind,pan,level,speed,impactPan);
  };
  demon=(kind:number,action:DemonAction,pan:number)=>{
    this.effects?.demon(kind,action,pan);
  };
  set music(enabled:boolean){
    this.enabled=enabled;
    this.syncMusic();
  }
  set classical(enabled:boolean){
    if(enabled===this.classicalMode)return;
    this.classicalMode=enabled;
    this.syncMusic();
  }
  get classical(){return this.classicalMode}
  set combat(active:boolean){
    if(active===this.fighting)return;
    this.fighting=active;
    this.syncMusic();
  }
  set intensity(level:number){
    const high=level>0;
    if(high===this.highIntensity)return;
    this.highIntensity=high;
    this.syncMusic();
  }
  private syncMusic=()=>{
    const c=this.ctx;
    if(!c)return;
    const audible=this.enabled&&!document.hidden;
    const playDnb=audible&&!this.classicalMode;
    const playClassical=audible&&this.classicalMode;
    if(playDnb&&!this.score&&!this.loading)void this.loadScore(c);
    this.score?.gain.setTargetAtTime(playDnb?.38:0,c.currentTime,.045);
    const boost=this.fighting&&this.highIntensity;
    this.attack?.gain.setTargetAtTime(this.fighting?(boost?1.38:1.15):0,c.currentTime,this.fighting?.045:.2);
    this.subBoost?.gain.setTargetAtTime(boost?7.6:4.8,c.currentTime,.18);
    if(playClassical&&!this.orchestra)this.orchestra=new ClassicalOrchestra(c);
    this.orchestra?.setState(playClassical,this.fighting,boost);
  }
  private async loadScore(c:AudioContext){
    this.loading=true;
    const load=async (name:string)=>{
      const response=await fetch("/"+name+".mp3");
      if(!response.ok)throw new Error("Could not load "+name);
      return c.decodeAudioData(await response.arrayBuffer());
    };
    try{
      const layers=await Promise.all([load("pit-signal"),load("pit-signal-combat")]);
      // Heavy DnB sub-bass boost & tight punch compressor
      const subBoost=this.subBoost=c.createBiquadFilter();
      subBoost.type="lowshelf";
      subBoost.frequency.value=86;
      subBoost.gain.value=4.8;
      const punch=c.createDynamicsCompressor();
      punch.threshold.value=-12;
      punch.knee.value=8;
      punch.ratio.value=4.5;
      punch.attack.value=0.004;
      punch.release.value=0.14;
      this.score=c.createGain();
      this.score.gain.value=0;
      this.score.connect(subBoost).connect(punch).connect(c.destination);
      this.attack=c.createGain();
      this.attack.gain.value=0;
      this.attack.connect(this.score);
      const start=c.currentTime+.045;
      layers.forEach((buffer,index)=>{
        const source=c.createBufferSource();
        source.buffer=buffer;
        source.loop=true;
        source.loopEnd=Math.min(buffer.duration,64*4*60/180);
        source.connect(index===0?this.score!:this.attack!);
        source.start(start);
      });
      this.syncMusic();
    }catch(error){
      console.warn("Soundtrack unavailable",error);
    }finally{
      this.loading=false;
    }
  }
  unlock(){
    if(!window.AudioContext)return;
    if(!this.ctx){
      const c=this.ctx=new AudioContext();
      this.effects=new CombatAudio(c);
      this.syncEffects();
      document.addEventListener("visibilitychange",this.syncEffects);
      const out=this.out=c.createGain();
      out.gain.value=.44;
      out.connect(c.createDynamicsCompressor()).connect(c.destination);
      this.fuzz=c.createBuffer(1,c.sampleRate*.5,c.sampleRate);
      const data=this.fuzz.getChannelData(0);
      for(let i=0;i<data.length;i++)data[i]=Math.random()*2-1;
      document.addEventListener("visibilitychange",this.syncMusic);
    }
    if(!this.score&&!this.loading)this.syncMusic();
    if(this.ctx.state==="suspended")void this.ctx.resume();
  }
  note(start:number,end:number,length:number,volume:number,shape:OscillatorType|"noise"="sine",offset=0){
    const c=this.ctx;
    if(!c||!this.out)return;
    const now=c.currentTime+offset;
    const envelope=c.createGain();
    envelope.gain.setValueAtTime(.0001,now);
    envelope.gain.exponentialRampToValueAtTime(volume,now+.009);
    envelope.gain.exponentialRampToValueAtTime(.0001,now+length);
    envelope.connect(this.out);
    if(shape==="noise"){
      const n=c.createBufferSource();n.buffer=this.fuzz!;
      const f=c.createBiquadFilter();f.type="lowpass";f.frequency.value=start;
      n.connect(f).connect(envelope);n.start(now);n.stop(now+length);
    }else{
      const o=c.createOscillator();o.type=shape;
      o.frequency.setValueAtTime(start,now);
      o.frequency.exponentialRampToValueAtTime(end,now+length);
      o.connect(envelope);o.start(now);o.stop(now+length);
    }
  }
  cue=(s:Sound)=>{
    if(!this.sound||!this.ctx||document.hidden)return;
    const now=this.ctx.currentTime;
    if((this.busy[s]??-1)>now)return;
    this.busy[s]=now+(s==="boom"?.24:.072);
    switch(s){
      case "supply":
        for(let i=0;i<7;i++)this.note(440+i*170,0,.28,.08+.09*Math.sin(i*.5),"noise",i*.08);
        this.note(94,234,.46,.12,"triangle");this.note(205,56,.47,.17,"triangle",.4);
        this.note(98,26,.36,.54,"sine",.82);this.note(1420,0,.22,.31,"noise",.82);
        [330,495,660].forEach((n,i)=>this.note(n,n,.45,.2,"triangle",.92+i*.095));break;
      case "deal":
        [220,440,660].forEach((n,i)=>this.note(n,n*1.3,.15,.17,"triangle",i*.052));break;
      case "click":this.note(670,230,.085,.15,"triangle");break;
        case "snare":
          this.note(280,2200,.28,.17,"triangle");
          for(let i=0;i<6;i++)this.note(1480-i*117,530,.11,.068,"square",.15+i*.086);
          break;
      case "saw":
        this.note(60,285,.5,.19,"sawtooth");this.note(285,82,1.2,.14,"sawtooth",.5);
        for(let i=0;i<13;i++)this.note(870,0,.064,.1,"noise",.1+i*.084);
        break;
      case "chrono":
        [880,659,523,659,988,1318].forEach((hz,i)=>this.note(hz,hz*.92,.28,.13,"triangle",i*.06));
        this.note(220,110,.62,.16,"sine",.04);
        break;
      case "pyre":
        this.note(1400,260,.48,.22,"noise");
        [293.66,440,587.33].forEach((hz,i)=>this.note(hz,hz*1.04,.56,.16,"triangle",i*.045));
        this.note(110,55,.42,.24,"sawtooth");
        break;
      case "purge":
        this.note(140,24,.95,.62,"sine");
        this.note(1800,420,.85,.28,"noise");
        [261.63,329.63,392,523.25,659.25,783.99,1046.5].forEach((hz,i)=>this.note(hz,hz*1.01,1.6,.18,"triangle",i*.095));
        [523.25,659.25,1046.5].forEach((hz)=>this.note(hz,hz*1.005,2.2,.15,"sine",.75));
        break;
      case "shatter":
        this.note(2600,680,.26,.22,"noise");
        [1320,1760,2349,3135].forEach((hz,i)=>this.note(hz,hz*.82,.24,.11,"triangle",i*.028));
        this.note(135,38,.28,.34,"sine");
        break;
      case "sear":
        this.note(4200,1100,.24,.2,"noise");
        this.note(520,240,.2,.12,"triangle");
        break;
      case "boss":
        this.note(73.4,69,.98,.38,"sawtooth");
        this.note(110,104,.94,.3,"sawtooth",.04);
        this.note(92,28,.85,.44,"sine");
        this.note(900,180,.55,.18,"noise",.06);
        break;
      case "boom":this.note(127,26,.49,.64);this.note(760,0,.42,.62,"noise");break;
      case "alarm":this.note(210,70,.45,.19,"square");break;
      case "build":this.note(250,340,.16,.18);this.note(520,610,.22,.14,"triangle",.08);break;
      case "power":this.note(110,1320,.88,.18,"triangle");break;
      case "wave":this.note(162,89,.94,.19,"sawtooth");this.note(225,146,.84,.14,"triangle",.19);break;
      case "win":case "lose":(s==="win"?[220,330,440,550,660]:[220,164,147,110,55]).forEach((hz,i)=>this.note(hz,hz,1.4,.25,"triangle",i*.18));break;
    }
  }
}
export const audio=new Mixer();

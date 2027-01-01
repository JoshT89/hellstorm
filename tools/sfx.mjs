// Run "node tools/sfx.mjs" to rebuild both the mono sample bank and its cue sheet.
// Everything here is synthesised offline. No external recordings or dependencies.
import { writeFileSync } from 'node:fs';

const SR = 24000, TAU = 2 * Math.PI;
const {sin, cos, exp, abs, tanh, min, max, floor} = Math;
const samples = t => Math.round(t * SR);
const limit = x => min(1, max(x, 0));
let seed;
function random() {
  seed = (1664525 * seed + 1013904223) >>> 0;
  return seed / 4294967296;
}
const pick = (a, b) => a + random() * (b - a);
const hiss = () => pick(-1, 1);
const wave = freq => {
  let phase = 0;
  return t => (phase += TAU * freq(t) / SR);
};

// A moving bandpass with constant peak gain. Used for mouth formants, air,
// the ignition of a jet and the crackle behind an arc.
function band(q) {
  let z1 = 0, z2 = 0;
  return (x, hz) => {
    const omega = TAU * min(10800, max(28, hz)) / SR;
    const alpha = sin(omega) / (2 * q), a = 1 / (1 + alpha);
    const b = alpha * a;
    const y = b * x + z1;
    z1 = z2 + 2 * cos(omega) * a * y;
    z2 = -b * x - (1 - alpha) * a * y;
    return y;
  };
}

let signal;
function layer(start, duration, gain, fn, attack=.0006, release=.01) {
  const offset = samples(start), n = samples(duration);
  for (let i = 0; i < n && i+offset < signal.length; i++) {
    const t = i / SR, u = i / n;
    const window = limit(t / attack) * limit((duration - t) / release);
    signal[i+offset] += fn(t, u) * window * gain;
  }
}
function noise(at, duration, gain, from, to=from, decay=5, q=.77, attack=.001) {
  const filter = band(q);
  layer(at, duration, gain, (t,u) => filter(hiss(), from*(to/from)**u) * exp(-decay*u), attack);
}
function pitch(at, duration, gain, from, to=from, decay=5, curve=4, attack=.001) {
  let p = 0;
  layer(at, duration, gain, (t,u) => {
    const f = to + (from-to)*(1-u)**curve;
    p += TAU * f / SR;
    return sin(p)*exp(-decay*u);
  }, attack);
}
function clank(at, gain, hz, length=.11) {
  noise(at, .024, gain*.9, 3900, 870);
  for (const [n,m] of [1,1.615,2.53,3.25,4.08].entries()) {
    const f = hz*m*pick(.97,1.03);
    pitch(at, length, gain*.34/(1+n*.25), f, f*.976, 5+n*.5);
  }
}
function punch(at, gain=1, size=1) {
  noise(at, .028*size, gain*1.1, 3600, 950);
  noise(at, .16*size, gain, 650/size, 130/size);
  pitch(at, .13*size, gain*.65, 292/size, 84/size, 4, 14);
  pitch(at, .21*size, gain*.62, 153/size, 65/size, 4, 10);
}
function glass(at, gain) {
  noise(at, .095, gain, 8200, 2500);
  clank(at, gain*.7, 1120, .25);
  for (let i=0; i<21; i++) {
    const t = at + random()**2*.22, f = pick(1400,5800);
    pitch(t, pick(.03,.19), gain*pick(.03,.16), f, f*1.025, 5);
    noise(t, .017, gain*.41, f, 3700);
  }
}
function fire(at, duration, gain, attack=.012) {
  const gust = band(.56), flame = band(.91);
  layer(at, duration, gain, (t,u) => {
    const x = hiss(), flicker = 1+.24*sin(77*t+3*sin(41*t))+.15*sin(311*t);
    const f = 118 + 438*(1-u)**2;
    return (gust(x,f)*3.2+flame(x,3400*(1-u)+300)*.45)*flicker*(1-u)**1.1;
  }, attack);
  for (let i=0; i<duration*64; i++) {
    const t=pick(.01,duration);
    noise(at+t,.012,gain*.65*(1-t/duration)*min(1,t/attack),pick(3700,8000),750);
  }
}
function explode(at, gain, size) {
  punch(at,gain*1.5,size);
  noise(at,.73*size,gain*2.4,290,75,3.6,.56);
  noise(at+.01,.51*size,gain*1.12,1688,180,4,.62);
  pitch(at+.005,.55*size,gain,121/size,42/size,3.7,11);
  fire(at+.036,.59*size,.68*gain);
  for (let i=0; i<8; i++) clank(at+pick(.055,.51)*size,gain*pick(.03,.16),pick(360,1900));
}
function liquid(at, duration, gain, depth=1) {
  noise(at, duration, gain*.52, 790*depth, 158*depth, 4);
  for (let i=0; i<duration*60; i++) {
    const u=random()**1.45, t=at+duration*u;
    const f=pick(106,580)*depth, vol=gain*pick(.25,.65)*(1-u*.82);
    pitch(t,pick(.022,.088),vol,f,f*pick(1.48,3.65),3,.55);
    noise(t,.046,vol*1.28,pick(460,1760),180);
  }
}
function crack(at, gain, scale=1) {
  for (let i=0; i<7; i++) {
    const t=at+random()**2*.08*scale;
    noise(t,.024*scale,gain,pick(900,5400),435);
    pitch(t,.051*scale,gain*.31,pick(210,840)/scale,128/scale,5,4);
  }
}
function splatter(at, gain, size) {
  punch(at,gain,.86*size);
  crack(at+.003,gain*.7,size);
  liquid(at+.013,.265*size,gain*.96,1/size);
  for (let i=0; i<7; i++) {
    const t = at+pick(.087,.38)*size;
    noise(t,.049,gain*.49,2850,460);
    pitch(t,.045,gain*.14,pick(390,870)/size,138/size,4,2);
  }
}
function arc(at, gain, dur, base) {
  const filter=band(1.6);
  let p=0;
  layer(at,dur,gain,(t,u)=>{
    const f=base*(1-u*.74)*(1+.51*sin(t*582)+.32*sin(t*989));
    p+= TAU*f / SR;
    const sputter=limit(1.6*sin(107*t+1.5*sin(54*t))+.84);
    const spark=tanh(3.7*sin(p+sin(t*2513)*.74));
    return (spark*.62+filter(hiss(),f*4)*.83)*sputter*(1-u);
  });
  noise(at,.028,gain,6800,2360);
}
function motor(at, duration, gain, from, to) {
  const p = wave(t => from+(to-from)*t/duration);
  layer(at,duration,gain,(t,u)=>{
    const r=p(t);
    return tanh(1.5*(sin(r)+.6*sin(r*3.01)+sin(r*6.94)*.35))*(1-u);
  },.006);
}
function beam(at,duration,gain,freq) {
  let phase=0;
  layer(at,duration,gain,(t,u)=>{
    phase+=TAU*freq*(.5+1.25*exp(-u*5))/SR;
    return tanh(1.8*sin(phase+sin(phase*1.499)*(.3+2.4*(1-u)**3)))*(1-u)**1.36;
  });
}


// Durations and cue layers follow the tower order in game/data.ts. Delayed hits
// occupy separate regions of the bank so fast-forward needn't transpose them.
const guns = [
  // Shredder. Dry short report, cycling mechanism, ricochet.
  [.19, () => {
    punch(0,1.3,.66);
    noise(0,.07,1.46,2500,870);
    motor(.005,.11,.39,121,183);
    clank(.025,.84,479,.056);
    clank(.062,.38,1182,.071);
  }, .12, () => {
    crack(0,.86,.57); pitch(.003,.108,.13,2180,571,4,2);
    pitch(0,.082,.35,374,141,4,1.5);
  }],
  // Frostbite. A pressure release followed by a shearing ice cluster.
  [.29, () => {
    noise(0,.24,1,5200,1800,1.9,1.6,.006);
    pitch(.005,.19,.29,634,1800,1.9,2);
    pitch(.014,.22,.15,1150,2760,2.1,2);
    punch(0,.7,.52);
  }, .52, () => {
    glass(0,.86); crack(.02,.7);
    for (const [i,f] of [1467,2198,3110].entries()) pitch(.027*i,.39,.15,f,f*.992,5);
  }],
  // Hellfire. Heavy launch, whistling arc, combustion and falling debris.
  [.42, () => {
    punch(0,1.18,1.54); clank(.044,.67,249,.23);
    noise(.02,.27,.81,570,1250,2);
    pitch(.027,.337,.16,1170,224,1.5,.56);
    pitch(.029,.31,.13,1480,321,1.7,.63);
  }, 1.16, () => {
    explode(0,1.27,1.28);
    explode(.069,.58,.88);
    punch(.175,.44,1.18);
  }],
  // Arc coil. Three staggered electrical strikes.
  [.39, () => {
    punch(0,.66,.73);
    arc(0,.83,.145,1020); arc(.081,.64,.16,1602); arc(.143,.58,.197,563);
    pitch(.003,.135,.31,2497,390,4.1,2);
    pitch(.084,.14,.25,1743,568,3.7,2);
    pitch(.149,.176,.21,1388,117,3,2);
    noise(.029,.26,.39,5800,200);
  }],
  // Scorcher. Broad roaring oxygen jet, turbulent flames and pops.
  [.48, () => {
    fire(0,.46,1.1,.087); noise(0,.397,.61,2200,434,1.84,2.25,.074);
    pitch(.008,.36,.43,65,129,1.46,1.24,.065);
    pitch(.03,.36,.32,407,180,1.7,.95,.08);
  }, .34, () => {
    fire(0,.32,.91,.034); noise(.012,.298,.87,4650,1800,2.75,.75,.045);
  }],
  // Longshot. One fast spike with a sliding harmonic tail reflected twice.
  [.86, () => {
    punch(0,1.2); noise(0,.096,1.95,3900,1450,3);
    beam(.004,.24,.59,1155); clank(.063,.55,384);
    pitch(.066,.552,.213,2412,488,4,3,.007);
    punch(.125,.45,1.09); punch(.26,.16,1.47);
    noise(.077,.69,.54,820,290);
  }],
  // Blight. Gurgling pressure vessel, glob, sustained acid fizz.
  [.32, () => {
    punch(0,.67,1.19); liquid(.006,.216,1,.69);
    pitch(.054,.22,.26,402,97,2,1.6);
  }, .56, () => {
    liquid(0,.38,.79,1.78); noise(0,.53,.69,6450,2940,2.8);
    for(let i=0;i<27;i++) noise(random()*.41,.021,.33,pick(2800,7100),1300);
  }],
  // Redline. Sustained electrical buzz with a train of resonant pulses.
  [.177, () => {
    layer(0,.177,.72,(t,u)=>{
      const p=TAU*t*171;
      return tanh(1.51*sin(p+.5*sin(p*3.008)+.48*sin(143*t))) *
        (.65+.28*sin(TAU*t*30))*(1-u**2);
    }, .012,.035);
    noise(.005,.14,.46,2350,475,2);
  }],
  // Barrage. Four ignitions, then a staggered cluster of blasts.
  [.46, () => {
    for(let i=0;i<4;i++){
      const t=i*.049;
      punch(t,.81,.72); fire(t,.28,.51);
      pitch(t,.267,.17,1190-i*53,265,3,3);
    }
  }, .654, () => {
    for(let i=0;i<4;i++) explode(i*.051,.83-i*.127,.6);
  }],
  // Rift well. Draw inwards, then reverse into a downward pitch bend.
  [.25, () => {
    pitch(0,.214,.48,64,531,.05,.61,.145);
    pitch(0,.214,.49,81,966,.05,.76,.152);
    layer(0,.217,.74,(t,u)=>hiss()*u**3,.016);
  }, 1.07, () => {
    punch(0,1.28,1.31); beam(0,.61,.57,153);
    pitch(.005,.72,.74,317,44,3,10);
    for (let i=0;i<4;i++) pitch(i*.077,.74,.19,590-i*61,72+i*36,3,4);
    noise(.058,.77,.83,792,109,3.45);
  }],
  // Ripper. A pitch-swept rotary whine and a serrated shredding texture.
  [.393, () => {
    motor(0,.34,.38,229,87);
    const filter=band(1.24);
    layer(0,.34,1.27,(t,u)=>{
      const teeth=.4+.6*max(0,sin(TAU*(106*t-84*t*t)));
      return filter(hiss(),3920-2620*u)*teeth*sin(Math.PI*u)**.63;
    });
    for(let i=0;i<6;i++) clank(i*.036,.38,pick(670,970),.073);
    crack(.047,.57,.78);
  }],
  // Gemini. Tuned pairs fire out of phase and meet in a resonant spark.
  [.324, () => {
    beam(0,.137,.76,652); beam(.073,.211,.76,978);
    punch(0,.67,.61); punch(.073,.76,.54);
  }, .26, () => {
    pitch(0,.24,.46,562,244); pitch(.025,.213,.47,834,366);
    noise(0,.14,.67,2135,552);
    }],
  // Skybreaker: alternating breeches, then an electrical airburst.
  [.32,()=>{
    for(const t of [0,.047]){
      punch(t,.72,.62);clank(t,.47,1320,.095);
      pitch(t,.17,.47,1370,236);noise(t,.12,.68,3900,670);
    }
    clank(.19,.31,810);
  },.29,()=>{arc(0,.45,.19,810);crack(.01,.6,.72);noise(.04,.22,.35,4800,670);}],
  // Breach Hammer: compressed gas, a low slug and the returning piston.
  [.61,()=>{
    punch(0,1.2,1.28);pitch(.004,.24,.91,190,32);noise(.006,.24,.75,3200,250);
    clank(.27,.73,368,.18);clank(.39,.42,645);motor(.23,.28,.31,91,173);
  },.32,()=>{punch(0,.81,1);stone(.01,.52,.26);}],
  // Sunlance: rising harmonic solar charge beam, searing celestial flare impact.
  [.58,()=>{
    beam(0,.28,.62,520);
    for(const [i,f] of [523,659,1046].entries()) pitch(i*.03,.42,.21,f*.85,f*1.32,2.4,2,.015);
    noise(.04,.32,.48,6200,1900,2.2,1.4,.01);
  },.72,()=>{
    punch(0,1.15,1.3);fire(.01,.52,.92,.008);
    for(const [i,f] of [440,880,1320].entries()) pitch(i*.02,.5,.26,f*1.2,f*.72,3.4);
    noise(0,.42,.86,4800,620,3.2);
  }],
  // Harpoon: heavy pneumatic winch blast, chain clank & impale impact.
  [.44,()=>{
    punch(0,1.28,1.08);
    clank(.02,.85,540,.14);clank(.09,.62,890,.12);
    motor(.11,.29,.42,260,115);
    noise(0,.18,1.15,3100,480,2.5);
  },.36,()=>{
    punch(0,1.15,.92);clank(.01,.92,720,.16);splatter(.02,.72,.88);
  }],
  // Magma Vat: deep pressurized crucible thump, bubbling molten splash.
  [.48,()=>{
    punch(0,1.22,1.42);liquid(.02,.28,.95,.55);
    pitch(.01,.3,.38,168,54,2.8,6);noise(.03,.24,.62,740,210);
  },.82,()=>{
    explode(0,.78,.95);liquid(.02,.65,1.1,.85);fire(.05,.55,.78);
  }],
  // Prism Disc: crisp magnetic rail whine, crystalline glass ricochet.
  [.34,()=>{
    pitch(.004,.22,.46,880,2480,2.1,2,.008);
    beam(.006,.18,.48,1420);clank(.01,.5,1840,.08);
    noise(0,.11,.85,7800,2600);
  },.42,()=>{
    glass(0,.78);
    for(const [i,f] of [1760,2349,3136].entries()) pitch(i*.03,.26,.18,f,f*1.04,4.5);
  }],
  // War Drum: booming deep command gong + resonant harmonic shockwave (instant).
  [.68,()=>{
    punch(0,1.45,1.65);
    for(const [i,f] of [98,146.8,196,293.6].entries()) pitch(0,.62,.42/(1+i*.3),f*1.08,f*.96,3.2);
    clank(.01,.55,392,.45);noise(0,.28,.65,1200,180,2.6,.9);
  }],
  // Valkyrie Bay: twin micro-turbine launch whoosh + sharp plasma burst.
  [.36,()=>{
    for(const t of [0,.065]){
      noise(t,.22,.78,1900,5200,1.8,1.5,.01);
      pitch(t,.18,.34,420,1640,2.2,2);
    }
    clank(.01,.32,960,.08);
  },.28,()=>{
    punch(0,.88,.72);arc(0,.48,.16,1380);crack(.01,.55,.62);
  }]
];


// A variable-length vocal tract driven by two irregular vibrating folds. The
// three moving resonances, subharmonic, breath and pitch envelope change with
// the species. These are wordless non-human calls.
const tract = {
  snarl:[715,1470,2270], howl:[381,796,1935], hiss:[515,2180,3120],
  growl:[452,1130,1920], yell:[827,1240,2520], groan:[295,898,1738]
};
function voice(at, length, gain, fundamental, size, start, end, rough=.5, curve=1){
  const from=tract[start], to=tract[end], jitter=band(.68);
  const f1=band(3.7), f2=band(5.21), f3=band(6.28);
  const rate=pick(3.1,7.4), vibrato=pick(0,6), tr=pick(14,42);
  let p=0, q=0;
  layer(at,length,gain,(t,u)=>{
    const flutter=sin(TAU*t*rate+vibrato), randomPitch=jitter(hiss(),69);
    const y = u*(fundamental.length-1), j = floor(y);
    const hz = (fundamental[j]+(fundamental[j+1]-fundamental[j])*(y-j)) *
       (1+.047*flutter+rough*(randomPitch*.92+.05*sin(t*251)));
    p += TAU * hz/SR;
    q += TAU * hz*(.48+.028*sin(t*32)+randomPitch*.15)/SR;
    const air = hiss()*(.14+.7*rough);
    const pulse = tanh(3.2*(sin(p+.33*sin(q+1))-.57)) + .34;
    const src = pulse*(1+rough*.87*sin(q)) + air + .37*rough*sin(q);
    const v = limit(u**curve + .065*flutter + rough*.17*randomPitch);
    const f = i => (from[i]+v*(to[i]-from[i]))*size;
    const mouth = f1(src,f(0)) + .81*f2(src,f(1)) + .43*f3(src,f(2));
    return tanh(2.25*mouth+.19*src)*(.83+.13*flutter+.095*sin(TAU*tr*t)) *
      min(1,(1-u)*3.3);
  },min(.036,length*.11),.015);
}
function wings(at,gain){
  for (const t of [at,at+.138]) {
    noise(t,.149,gain,1170,123,2,.65,.041);
    noise(t,.12,gain*.4,5600,880,1.57,1.4,.03);
  }
}
function bones(at,gain){
  for(let i=0;i<11;i++){
    const t=at+random()**1.4*.32;
    clank(t,.28*gain,pick(490,1260),.068);
    pitch(t,.065,.44*gain,pick(219,515),123);
  }
}
function stone(at,gain,duration){
  noise(at,duration,gain*2,350,42,2,.58);
  for(let i=0;i<23;i++) {
    const t=at+duration*random()**1.6;
    pitch(t,.102,gain*pick(.11,.47),pick(95,226),75);
    noise(t,.054,gain*.44,pick(460,1580),230);
  }
}
function hydra(at,gain,duration){
  voice(at,duration,gain,[51,77,63,47,37],.65,"growl","yell",.99,.48);
  voice(at+.13,duration*.84,gain*.58,[94,151,116,66],.86,"snarl","growl",.83);
  voice(at+.19,duration*.62,gain*.57,[277,235,190,172],1.11,"hiss","yell",.65);
  pitch(at,duration,gain*.79,81,36,1.48);
  fire(at,duration,gain*.42,.13);
}

const spawn = [
  // Cinderling: a sharp, chattering two-syllable cackle.
  [.47, () => {
    voice(0,.135,1,[250,462,291],1.42,"hiss","yell",.74);
    voice(.125,.244,.91,[312,406,165],1.36,"snarl","growl",.57);
    noise(.102,.081,.22,4360,2920);
  }],
  // Ash hound: hack, bark and a low trailing snarl.
  [.59, () => {
    noise(0,.119,.65,1220,343);
    voice(.006,.275,1.2,[126,227,147,85],.93,"yell","howl",.86,.54);
    voice(.184,.319,.71,[104,86,67],.92,"snarl","growl",.82);
  }],
  // Ironhide: strapped steel plates over a guttural grunt.
  [.79, () => {
    clank(0,.76,269,.24); clank(.113,.61,475,.23);
    voice(.049,.57,.87,[61,95,73,53],.78,"groan","snarl",.94);
    punch(.292,.61,1.22);
  }],
  // Nightwing: leather flaps and a high two-part bat call.
  [.57, () => {
    wings(0,1.28);
    voice(.077,.188,.62,[483,905,649],1.61,"hiss","snarl",.46);
    voice(.213,.238,.68,[617,794,334],1.48,"yell","hiss",.54);
  }],
  // Bile sac: a bubbling, ragged belch.
  [.73, () => {
    liquid(0,.553,1.22,.67);
    voice(.085,.485,.64,[66,132,123,54,42],.72,"howl","yell",.91,.58);
    liquid(.307,.329,.61,1.1);
  }],
  // Wraith: breath pulled backwards into a wavering distant cry.
  [.99, () => {
    noise(0,.713,.77,5400,1200,.71,1.7,.31);
    voice(.106,.711,.54,[266,481,622,313],1.3,"hiss","howl",.36);
    pitch(.058,.85,.18,1242,406,.9,1.55,.26);
    pitch(.081,.88,.18,1188,415,.76,1.54,.27);
  }],
  // Blood priest: struck bell and a dissonant three-tone chant.
  [1.11, () => {
    clank(.003,.86,445,.7);
    for(const [i,f] of [87.3,123.5,174.6].entries()){
      voice(.04+i*.028,.86,.41,[f*.79,f,f*.965],.93,"groan","howl",.19);
    }
    pitch(.08,.83,.29,262,261,2.48);
  }],
  // Mawling: staggered chitin clicks and a rasp.
  [.52, () => {
    for(let i=0;i<7;i++) clank(.033*i,.51,pick(670,1090),.032);
    voice(.115,.28,.77,[274,223,302,169],1.17,"growl","hiss",.98);
    crack(.138,.5);
  }],
  // Basalt: deep boulder tumble, volcanic breath.
  [1.19, () => {
    stone(0,.83,.88); fire(.27,.73,.32,.095);
    voice(.094,.82,1.16,[41,62,49,40],.57,"growl","groan",.99);
  }],
  // The Warden: hydraulics, a short klaxon and a distorted bellow.
  [1.55, () => {
    motor(.005,1.14,.51,41,125); noise(.02,.7,.72,3500,850);
    for(const t of [0,.28]) {
      clank(t,.82,235,.28);
      pitch(t,.249,.35,217,222,1.44);
      pitch(t,.249,.26,311,315,1.92);
    }
    voice(.283,1.09,1.11,[68,139,103,55],.74,"growl","yell",.89);
    punch(.458,1,1.37);
  }],
  // Ossuary Rex: cascades of bones, a haunted horn and a dry shriek.
  [1.77, () => {
    bones(0,1.15); bones(.242,.9);
    pitch(.085,1.39,.47,227,149,1.43,1.1,.168);
    pitch(.19,1.21,.45,302,206,1.4,1.4,.109);
    voice(.198,1.17,.94,[146,211,186,67],.814,"hiss","yell",.68);
    voice(.341,1.09,.72,[267,396,178],1.14,"snarl","groan",.74);
  }],
  // Malachar: three overlapping throats, a low tidal swell and fire.
  [2.16, () => {
    punch(0,1.44,1.62); hydra(.1,1.17,1.71); stone(.386,.92,1.29);
    clank(.17,.72,118,.52);
  }],
  // Broodmother (12): wet chittering multi-throat hiss.
  [.82, () => {
    for(let i=0;i<9;i++) clank(i*.036,.44,pick(540,1290),.03);
    liquid(.05,.46,.95,.82);
    voice(.08,.64,.82,[190,340,210,145],1.25,"hiss","snarl",.88);
  }],
  // Dread Shrieker (13): wing beats + piercing dual-tone bat shriek.
  [.76, () => {
    wings(0,1.35);
    voice(.06,.32,.78,[620,1240,890],1.55,"hiss","yell",.62);
    voice(.22,.42,.82,[780,1080,410],1.62,"yell","hiss",.58);
  }],
  // Brimstone Hulk (14): volcanic boulder grind + deep magma groan.
  [1.24, () => {
    stone(0,.95,.92); fire(.2,.82,.42,.09);
    voice(.08,.94,1.2,[38,56,42,33],.52,"growl","groan",.99);
  }],
  // Void Leech (15): reverse-suction hiss + electric arc crackle.
  [.88, () => {
    noise(0,.62,.85,4800,900,.8,1.8,.25);
    arc(.1,.65,.34,780);
    voice(.12,.58,.58,[240,560,310],1.4,"hiss","howl",.52);
  }],
  // Plague Butcher (16): heavy cleaver scrape + wet guttural snarl.
  [.95, () => {
    clank(0,.92,390,.34); noise(.02,.32,.68,2600,720);
    voice(.08,.68,.95,[58,96,68,46],.74,"groan","snarl",.96);
    liquid(.28,.45,.72,.68);
  }],
  // Goremaw the Flayer (17 BOSS): colossal abyssal belch-roar.
  [2.1, () => {
    punch(0,1.55,1.7); liquid(.08,.75,1.15,.52);
    hydra(.12,1.28,1.65); clank(.25,.75,148,.48);
  }],
  // Vexis the Fleshweaver (18 BOSS): bone-chitin chorus + coven shriek.
  [1.95, () => {
    bones(0,1.25); bones(.28,1.05);
    voice(.06,1.35,.95,[160,295,180,82],.85,"hiss","yell",.82);
    voice(.22,1.22,.82,[320,510,240],1.18,"snarl","groan",.78);
  }],
  // Azrael the Sun-Eater (19 BOSS): thunderous fallen-seraph hydra + iron bell.
  [2.28, () => {
    clank(.01,1.15,220,.95);
    punch(0,1.55,1.72); hydra(.14,1.32,1.82);
    for(const [i,f] of [73.4,110,146.8].entries()) voice(.08+i*.05,1.4,.58,[f*.85,f,f*.95],.72,"groan","yell",.65);
  }]
];

const death = [
  [.465, () => {
    voice(0,.239,.91,[493,347,119],1.28,"yell","groan",.67);
    splatter(.046,1.14,.81);
  }],
  [.54, () => {
    voice(0,.381,.84,[184,409,314,143],1,"yell","howl",.57);
    splatter(.094,.89,1);
  }],
  [.83, () => {
    voice(0,.482,.8,[109,64,41],.74,"yell","growl",.97);
    splatter(.049,.77,1.19); clank(.154,1.04,219,.36); punch(.296,.9,1.32);
  }],
  [.59, () => {
    voice(0,.39,.6,[868,566,186],1.48,"snarl","groan",.51);
    wings(.026,.71); splatter(.114,.93,.82);
  }],
  [.82, () => {
    pitch(.003,.177,.84,103,541,1.94,.57);
    splatter(.091,1.45,1.21); liquid(.142,.58,1.28,1.22);
    noise(.102,.618,.64,7430,2200);
  }],
  [.86, () => {
    voice(0,.532,.74,[401,193,114],1.31,"howl","hiss",.41);
    glass(.028,.47);
    noise(.044,.691,.51,3500,861,2.45);
  }],
  [.95, () => {
    voice(0,.65,.71,[161,135,44],.77,"groan","yell",.49);
    pitch(0,.77,.36,347,52,2); pitch(.045,.72,.28,500,58,3);
    splatter(.134,.86,.94); clank(.165,.71,447,.59);
  }],
  [.525, () => {
    voice(0,.319,.77,[291,199,72],1.19,"snarl","hiss",.84);
    crack(.014,1.3); crack(.098,.74); splatter(.11,1.1,.84);
  }],
  [1.07, () => {
    stone(0,1.34,.709); crack(.044,1.3,1.66);
    voice(.06,.413,.6,[101,49,30],.58,"yell","groan",.98);
    fire(.156,.67,.76); punch(.257,.84,1.52);
  }],
  [1.55, () => {
    voice(0,.694,1,[174,101,48],.71,"yell","groan",.82);
    motor(0,.75,.86,283,39); splatter(.126,.86,1.55);
    arc(.232,.67,.267,459); explode(.401,1.34,1.12);
  }],
  [1.62, () => {
    voice(0,.788,.78,[253,314,114,64],.91,"snarl","groan",.94);
    bones(.05,1.41); splatter(.152,.86,1.35); bones(.397,1.24);
    stone(.429,1.08,.761); punch(.498,1.06,1.52);
    pitch(.071,1.31,.33,474,98,3);
  }],
  [2.25, () => {
    hydra(0,1.22,1.14); splatter(.241,1.1,1.69);
    splatter(.381,.97,1.52); explode(.624,1.37,1.6);
    stone(.693,.77,1.19);
  }],
  // Broodmother (12) death
  [.92, () => {
    splatter(0,1.35,1.25); liquid(.08,.62,1.28,1.15);
    voice(.04,.5,.76,[280,170,95],1.2,"yell","groan",.72);
  }],
  // Dread Shrieker (13) death
  [.72, () => {
    voice(0,.48,.78,[960,520,160],1.55,"yell","groan",.62);
    wings(.04,.82); splatter(.14,.95,.9);
  }],
  // Brimstone Hulk (14) death
  [1.22, () => {
    stone(0,1.42,.82); explode(.12,1.22,1.15);
    voice(.06,.5,.68,[82,42,26],.52,"yell","groan",.98);
  }],
  // Void Leech (15) death
  [.88, () => {
    glass(0,.78); arc(.04,.62,.28,620);
    voice(.05,.52,.72,[460,210,105],1.35,"howl","hiss",.48);
  }],
  // Plague Butcher (16) death
  [1.04, () => {
    splatter(0,1.35,1.35); clank(.12,1.08,290,.42);
    voice(.04,.6,.85,[92,54,32],.7,"yell","growl",.98);
  }],
  // Goremaw (17 BOSS) death
  [2.2, () => {
    hydra(0,1.32,1.25); splatter(.18,1.35,1.8);
    splatter(.38,1.25,1.7); explode(.64,1.42,1.65);
  }],
  // Vexis (18 BOSS) death
  [2.05, () => {
    bones(0,1.45); bones(.28,1.3);
    liquid(.18,.78,1.25,1.1); explode(.56,1.25,1.35);
    voice(.06,.95,.88,[380,190,74],1.05,"snarl","groan",.85);
  }],
  // Azrael (19 BOSS) death
  [2.4, () => {
    clank(0,1.25,196,1.1); hydra(.1,1.38,1.4);
    explode(.55,1.52,1.8); stone(.62,1.05,1.3);
  }]
];

const skill = [
  [.231,()=>voice(0,.18,1,[286,498,304],1.29,"hiss","yell",.81)],
  [.416,()=>{ fire(0,.357,.48,.065);voice(.027,.264,1,[196,101,64],.83,"snarl","howl",.93); }],
  [.418,()=>{clank(0,1,173,.246);clank(.108,.64,292,.221);punch(.076,.97,1.17);}],
  [.38,()=>{wings(0,1);pitch(.054,.165,.24,2081,691);}],
  [.498,()=>{liquid(0,.39,1.16,.67);crack(.043,.81);}],
  [.61,()=>{noise(0,.53,.57,1010,3980,2,.76,.21);pitch(.043,.46,.31,213,618,1.48);}],
  // Healing pulse.
  [.94,()=>{
    for(const [i,f] of [261.6,392,523.2,784].entries()) pitch(i*.078,.595,.52,f*.88,f,3.84,15,.014);
    voice(.016,.599,.59,[114,136,113],.94,"howl","groan",.35);
    noise(0,.42,.44,389,5300,2,.97,.051);
  }],
  // Frenzy.
  [.451,()=>{voice(0,.32,.76,[128,288,341],1.34,"hiss","snarl",.98);crack(.079,.73);bones(.068,.72);}],
  [.574,()=>{fire(0,.521,1);stone(0,.73,.382);}],
  // Charge.
  [1.24,()=>{
    motor(0,1.11,.76,47,226);noise(.044,.72,1.07,2130,639);
    for(const t of [0,.19,.345,.48,.59,.681,.757]) punch(t,.64,1.24);
    voice(.164,.745,.65,[54,101,147,79],.81,"growl","yell",.88);
  }],
  // Hound summoning.
  [1.097,()=>{
    bones(.004,1.42); pitch(0,.791,.6,244,147,2); pitch(.015,.819,.42,321,216,2);
    voice(.091,.749,.71,[119,178,147],1.1,"yell","howl",.59);
    bones(.274,.91);
  }],
  // Mawling summoning.
  [1.219,()=>{hydra(.006,.89,.823);fire(.16,.92,.79);punch(.164,1.15,1.33);}],
  // Broodmother (12): egg-laying squelch.
  [.58,()=>{liquid(0,.44,1.18,.72);clank(.05,.45,620,.08);}],
  // Dread Shrieker (13): ear-splitting shriek.
  [.64,()=>{wings(0,.95);voice(.04,.52,1,[920,1340,740],1.65,"yell","hiss",.7);}],
  // Brimstone Hulk (14): thermal rage roar.
  [.72,()=>{fire(0,.58,1.12);stone(.02,.72,.45);voice(.06,.54,.85,[48,74,40],.55,"growl","yell",.95);}],
  // Void Leech (15): null-shield pulse.
  [.56,()=>{arc(0,.78,.32,940);pitch(.02,.44,.38,240,780,2.2);}],
  // Plague Butcher (16): blood frenzy bellow.
  [.68,()=>{clank(0,.88,340,.28);voice(.05,.52,.98,[72,135,58],.76,"snarl","yell",.98);}],
  // Goremaw (17 BOSS): devour gulp & slam.
  [1.35,()=>{liquid(0,.68,1.32,.48);punch(.28,1.4,1.55);hydra(.16,.95,.9);}],
  // Vexis (18 BOSS): shell molt shriek.
  [1.42,()=>{bones(0,1.38);crack(.14,1.1,1.35);voice(.18,.95,1.02,[240,420,130],.96,"hiss","yell",.82);}],
  // Azrael (19 BOSS): dark-lightning eclipse smite.
  [1.52,()=>{clank(0,1.2,262,.85);arc(.08,.95,.55,540);hydra(.16,1.1,1.1);}]
];


// Tame subsonic energy, add early reflections, then match the strongest
// 50 ms across short transients and sustained voices. Preserve mix headroom.
function finish(reverb) {
  const eq = band(.71);
  let prev = 0, dc = 0;
  for(let i=0;i<signal.length;i++){
    const x = signal[i];
    dc = .989*dc + x-prev;
    prev=x;
    signal[i]=dc+.18*eq(dc,480);
  }
  const dry = signal.slice();
  for (const [delay,level] of [[.025,.063],[.043,-.052],[.072,.049],[.119,.034],[.175,-.023]]){
    const lag=samples(delay);
    for(let i=lag;i<signal.length;i++)signal[i]+=dry[i-lag]*reverb*level;
  }
  const block=samples(.05);
  let window=0,loudest=0;
  for(let i=0;i<signal.length;i++){
    window+=signal[i]**2-(i>=block?signal[i-block]**2:0);
    loudest=max(loudest,window);
  }
  if(!(loudest>0))throw Error('Empty or non-finite cue');
  const gain=.39/Math.sqrt(loudest/block);
  for(let i=0;i<signal.length;i++){
    signal[i]=.902*tanh(signal[i]*gain)*limit((signal.length-1-i)/samples(.016));
  }
  return signal;
}
const clips=[], index={};
let cursor=0;
function pack(group, recipes, versions) {
  if(recipes.length!==20)throw Error('Unexpected '+group+' count');
  index[group]=recipes.map(([length,render],kind)=>{
    if(!render)return [];
    const offsets=[];
    for(let i=0;i<versions;i++){
        // Keep the original variants stable when inserting the two extra guns.
        const offset=group==='fire'?0:group==='impact'?4:6;
        seed=2089+350*(kind>=12?500+clips.length:clips.length-offset);
      signal = new Float64Array(samples(length));
      render();
      clips.push(finish([5,6,10,11].includes(kind)&&group!=='fire'?2.45:1));
      offsets.push(cursor);
      cursor += signal.length + samples(.01);
    }
    return [signal.length,...offsets];
  });
}

pack('fire',guns,2);
pack('impact',guns.map(([, , ...secondary])=>secondary),1);
pack('spawn',spawn,2);
pack('death',death,2);
pack('skill',skill,1);
const pcm=Buffer.alloc(44+cursor*2);
pcm.write('RIFF');
pcm.writeUInt32LE(pcm.length-8,4);
pcm.write('WAVEfmt ',8);
pcm.writeUInt32LE(16,16); pcm.writeUInt16LE(1,20); pcm.writeUInt16LE(1,22);
pcm.writeUInt32LE(SR,24); pcm.writeUInt32LE(SR*2,28);
pcm.writeUInt16LE(2,32); pcm.writeUInt16LE(16,34);
pcm.write('data',36); pcm.writeUInt32LE(pcm.length-44,40);
let pos=44;
for(const clip of clips){
  for(const v of clip){
    if(!Number.isFinite(v))throw Error('Invalid sample');
    pcm.writeInt16LE(Math.round(32767*v),pos);pos+=2;
  }
  pos+=samples(.01)*2;
}
const manifest={rate:SR,frames:cursor,...index};
writeFileSync(new URL('../public/battle.wav',import.meta.url),pcm);
writeFileSync(new URL('../game/sfx-index.json',import.meta.url),JSON.stringify(manifest,null,2)+'\n');
console.log(clips.length+' effects, '+(cursor/SR).toFixed(2)+'s, '+pcm.length+' bytes');

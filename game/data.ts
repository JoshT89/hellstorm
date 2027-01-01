import type {ResearchLevels} from './research';
export type Point = {x:number; y:number};
export type Coord = [number,number];
export const W=1672, H=941;

export const guns = [
  {name:'Shredder', tag:'Rapid fire', cost:90, damage:10, delay:.17, range:306, color:'#ffcc53', desc:'A storm of rounds. Cheap and quick enough to catch runners, but weak against heavy armour.'},
  {name:'Frostbite', tag:'Area slow', cost:115, damage:14, delay:.72, range:262, color:'#78edff', desc:'Chills a cluster for 2 seconds, cutting movement speed by 48%. Stack with damage towers.'},
  {name:'Hellfire', tag:'Blast radius', cost:145, damage:92, delay:1.65, range:362, color:'#ff913b', desc:'Lobs explosive shells that hit ground targets within 105 units. Deadly on bends and packed lanes.'},
  {name:'Arc coil', tag:'Chain lightning', cost:170, damage:43, delay:.78, range:300, color:'#db87ff', desc:'Lightning leaps to three nearby targets, losing 18% power per jump. Ignores armour.'},
  {name:'Scorcher', tag:'Burn', cost:135, damage:14, delay:.24, range:208, color:'#ff5815', desc:'Sprays a cone of fire. Scorched demons keep taking damage for 2 seconds after leaving range.'},
  {name:'Longshot', tag:'Armour pierce', cost:185, damage:179, delay:1.6, range:545, color:'#48baff', desc:'Long range precision hits punch straight through armour. Set to Strong to hunt brutes.'},
  {name:'Blight', tag:'Corrosion', cost:150, damage:35, delay:.76, range:324, color:'#b1f42d', desc:'Corrodes a pack for 4 seconds, dissolving armour and increasing damage from all sources by 35%.'},
  {name:'Redline', tag:'Heat beam', cost:200, damage:9, delay:.115, range:320, color:'#ff3535', desc:'A continuous beam ramps to triple damage on one target in 2 seconds. Ignores armour.'},
  {name:'Barrage', tag:'Multi-target', cost:215, damage:66, delay:1.22, range:406, color:'#ffb16f', desc:'Seeks out up to four different demons in range at once. Works well across parallel lanes.'},
  {name:'Rift well', tag:'Gravity pulse', cost:240, damage:103, delay:1.92, range:312, color:'#ff42eb', desc:'Blasts a wide area and knocks enemies backwards. Bosses are too heavy to move.'},
  {name:'Ripper', tag:'Area damage', cost:160, damage:27, delay:.34, range:196, color:'#ffda45', desc:'Whirling blades slice every demon in range. Deals double damage below 30% health.'},
  {name:'Gemini', tag:'Twin beams', cost:265, damage:38, delay:.47, range:357, color:'#53ffe6', desc:'Fires at two targets or doubles up on a lone enemy. Deals 35% extra damage to bosses.'},
  {name:'Skybreaker', tag:'Anti-air flak', cost:155, damage:34, delay:.5, range:382, color:'#59cbff', desc:'Prioritises flying demons. Flak hits a whole flock for double damage. Fires single shots at ground targets when the sky is clear.'},
  {name:'Breach Hammer', tag:'Scattergun', cost:175, damage:105, delay:1.18, range:244, color:'#ffba32', desc:'Blasts a cone of ground targets. Deals 60% extra damage within 175 units. Plant it on the inside of a bend.'},
  {name:'Sunlance', tag:'Solar beam', cost:175, damage:115, delay:1.85, range:310, color:'#ffe055', desc:'Calls a searing sun-pillar from above. Burns packs and hits burning foes 40% harder.'},
  {name:'Harpoon', tag:'Iron winch', cost:140, damage:88, delay:1.35, range:275, color:'#d88a4a', desc:'Impales armoured demons, ignores armour, inflicts bleed and yanks ground foes backward.'},
  {name:'Magma Vat', tag:'Molten lava', cost:160, damage:64, delay:1.75, range:265, color:'#ff561a', desc:'Lobs bubbling lava that leaves persistent burning magma pools across the road.'},
  {name:'Prism Disc', tag:'Ricochet', cost:155, damage:52, delay:.85, range:265, color:'#58c8ff', desc:'Fires a crystalline glaive bouncing across 4 demons. +50% shatter damage vs chilled foes.'},
  {name:'War Drum', tag:'Aura spire', cost:150, damage:46, delay:1.45, range:245, color:'#ffb830', desc:'Pulses all nearby demons and energizes adjacent towers with +25% fire rate and +15% damage.'},
  {name:'Valkyrie Bay', tag:'Drone pad', cost:185, damage:44, delay:.58, range:340, color:'#ff4d7e', desc:'Launches twin autonomous hunter drones across wide range. +35% damage to flyers and runners.'}
];
export const bossIds = [9, 10, 11, 17, 18, 19] as const;
export const isBoss = (k: number) => k === 9 || k === 10 || k === 11 || k >= 17;
export const isAir = (k: number) => k === 3 || k === 13;

export type ThreatBadge = { label: string; tone: 'boss' | 'air' | 'shield' | 'regen' | 'armour' | 'swarm' };
export function waveThreats(groups: Group[]): ThreatBadge[] {
  const badges: ThreatBadge[] = [];
  let count = 0;
  let hasBoss = false, hasAir = false, hasShield = false, hasRegen = false, hasArmour = false, hasSplit = false;
  for (const [k, n] of groups) {
    count += n;
    if (isBoss(k)) hasBoss = true;
    if (isAir(k)) hasAir = true;
    if (k === 15 || k === 19) hasShield = true;
    if (k === 6 || k === 16 || k === 17) hasRegen = true;
    if (foes[k]?.armour >= 0.25) hasArmour = true;
    if (k === 4 || k === 12) hasSplit = true;
  }
  if (hasBoss) badges.push({ label: 'BOSS', tone: 'boss' });
  if (hasAir) badges.push({ label: 'AIR', tone: 'air' });
  if (hasShield) badges.push({ label: 'SHIELD', tone: 'shield' });
  if (hasRegen) badges.push({ label: 'REGEN', tone: 'regen' });
  if (hasArmour) badges.push({ label: 'ARMOUR', tone: 'armour' });
  if (hasSplit || count >= 18) badges.push({ label: 'SWARM', tone: 'swarm' });
  return badges.slice(0, 3);
}

export type FoeSpec = {
  name:string; hp:number; speed:number; size:number; bounty:number; hit:number; armour:number;
  trait:string; desc:string; weak?:string; resist?:string;
};
export const foes: FoeSpec[] = [
  {name:'Cinderling',hp:80,speed:114,size:82,bounty:6,hit:1,armour:0,trait:'Swarm',desc:'First through the fault. They travel in tight packs and fall fast to explosive shells.',weak:'Explosives · Scorcher'},
  {name:'Ash hound',hp:105,speed:192,size:90,bounty:7,hit:1,armour:0,trait:'Runner',desc:'A streak of fire on the road. Ice and rapid fire keep the pack from slipping past.',weak:'Frostbite · Rapid fire'},
  {name:'Ironhide',hp:395,speed:79,size:110,bounty:14,hit:3,armour:.38,trait:'Armoured',desc:'Spiked plates block 38% of normal damage. Use piercing shots, arcs or corrosion.',weak:'Longshot · Harpoon · Blight',resist:'Normal fire (-38%)'},
  {name:'Nightwing',hp:150,speed:140,size:96,bounty:8,hit:1,armour:0,trait:'Airborne',desc:'Flies over mortars, scatterguns and ground traps. Immune to knockback. Counter with Skybreaker or Sky Snare.',weak:'Skybreaker · Sky Snare · Drones',resist:'Ground weapons'},
  {name:'Bile sac',hp:520,speed:74,size:105,bounty:14,hit:3,armour:0,trait:'Splitter',desc:'Splits into two smaller cinderlings on death. Keep a reserve tower near the gate.',weak:'Area splash'},
  {name:'Wraith',hp:218,speed:167,size:96,bounty:10,hit:2,armour:0,trait:'Ethereal',desc:'Cannot be slowed by ice. It can still be hit by every defence, especially a focused beam.',weak:'Redline · Chrono Well',resist:'Ice slow'},
  {name:'Blood priest',hp:380,speed:90,size:106,bounty:16,hit:3,armour:0,trait:'Healer',desc:'Restores nearby demons every 2 seconds. Concentrate fire before a wounded pack regroups.',weak:'Longshot · Solar Pyre'},
  {name:'Mawling',hp:258,speed:123,size:98,bounty:9,hit:2,armour:0,trait:'Frenzy',desc:'Moves twice as fast at half health. Finish the job in one hit or keep the lane chilled.',weak:'Frostbite · Ripper'},
  {name:'Basalt',hp:905,speed:65,size:132,bounty:22,hit:4,armour:.45,trait:'Molten armour',desc:'Immune to burning and shrugs off 45% of ordinary damage. Blight breaks its shell.',weak:'Blight · Longshot',resist:'Fire burn · Normal fire (-45%)'},
  {name:'The Warden',hp:4650,speed:66,size:162,bounty:85,hit:20,armour:.22,trait:'Siege boss',desc:'Stolen mining tech lets this brute charge every few seconds. Ignore its plating with a Longshot.',weak:'Longshot · Harpoon · Overdrive'},
  {name:'Ossuary Rex',hp:6650,speed:74,size:164,bounty:100,hit:20,armour:.15,trait:'Summoner boss',desc:'The dead king calls hounds to his side every 4 seconds. Prepare a second line behind him.',weak:'Area fire · Gemini'},
  {name:'Malachar',hp:10400,speed:62,size:188,bounty:150,hit:20,armour:.3,trait:'Rift sovereign',desc:'Lord of the breach. Summons demons and accelerates below half health. A breach ends the mission.',weak:'Redline · Gemini · Blight'},
  {name:'Broodmother',hp:680,speed:70,size:118,bounty:18,hit:3,armour:0,trait:'Egg horror',desc:'Bloated six-legged matriarch that breeds Cinderlings and bursts into Mawlings on death—unless burned or corroded first.',weak:'Fire · Solar · Acid (Cauterize!)',resist:'Cold kills spawn Mawlings'},
  {name:'Dread Shrieker',hp:310,speed:128,size:112,bounty:15,hit:2,armour:.2,trait:'Abyssal flier',desc:'Skeletal pterosaur-bat horror whose shriek briefly rattles nearby turrets. Vulnerable to arcs, drones, and shattered ice.',weak:'Skybreaker · Arc · Drones',resist:'Ground weapons'},
  {name:'Brimstone Hulk',hp:1180,speed:62,size:136,bounty:24,hit:4,armour:.35,trait:'Fire absorber',desc:'Volcanic colossus that shrugs off fire and lava (-65%). Hit it with Frostbite or Prism Disc for catastrophic Thermal Shock!',weak:'Ice (2.2× + Brittle) · Harpoon',resist:'Fire & Lava (-65%)'},
  {name:'Void Leech',hp:440,speed:118,size:104,bounty:16,hit:2,armour:0,trait:'Null shield',desc:'Floating lamprey parasite draped in a violet Null Shield that absorbs energy beams and arcs. Shatter it with bullets, blades, or acid.',weak:'Kinetic · Harpoon · Acid',resist:'Beams & Arcs (-55% + heal)'},
  {name:'Plague Butcher',hp:820,speed:96,size:124,bounty:20,hit:3,armour:.25,trait:'Regenerator',desc:'Stitched executioner brute that regrows flesh until purified by Acid, Sunlance, or Solar Pyre. Knockback staggers it.',weak:'Acid · Solar · Knockback',resist:'Light bullets (-35%)'},
  {name:'Goremaw the Flayer',hp:7600,speed:68,size:176,bounty:125,hit:20,armour:.25,trait:'Devourer boss',desc:'Twisted titan whose ribcage splits into a fang-lined maw. Devours nearby demons to heal unless seared by Fire, Acid, or Sunlance.',weak:'Solar · Fire · Acid · Ripper',resist:'Feeds on minions'},
  {name:'Vexis the Fleshweaver',hp:8400,speed:64,size:182,bounty:140,hit:20,armour:.2,trait:'Adaptive boss',desc:'Biomechanical skull-spider overlord. Melts under Fire/Acid in Phase 1, then molts at 50% HP—flipping weakness to Ice, Arc, and Railguns!',weak:'P1: Fire/Acid · P2: Ice/Arc',resist:'Shifts armour at 50% HP'},
  {name:'Azrael the Sun-Eater',hp:9800,speed:62,size:196,bounty:175,hit:20,armour:.32,trait:'Eclipse boss',desc:'Six-winged fallen archfiend. Raises a Dark Solar Aegis at 66% & 33% HP blocking heavy shells until shattered by Beams, Arcs, or Sunlance.',weak:'Beams · Arc · Sunlance',resist:'Shells during Aegis'}
];

export type Group = [type:number, count:number, gap?:number];
export type Mission = {
  name:string; place:string; art:string; story:string; ending:string; funds:number;
  path:Coord[]; pads:Coord[]; waves:Group[][];
};
export const missions: Mission[] = [
  {
    name:'Redfall Pass', place:'Mars  /  Valles Marineris', art:'canyon', funds:335,
    story:'At 04:17, a drill at Redfall struck a door. Something on the other side knocked back. Now a thousand miners are boarding the last train. Commander, keep the bunker standing until they’re clear.',
    ending:'The train is away. Inside the Warden’s chest you find a human relay beacon, still transmitting. The signal is headed for the polar gate that links Mars to Earth.',
    path:[[-40,442],[193,442],[249,438],[292,422],[325,389],[347,334],[377,240],[404,200],[447,174],[515,161],[661,164],[726,175],[762,198],[784,239],[798,312],[833,529],[857,589],[891,633],[942,657],[997,667],[1117,669],[1173,660],[1206,640],[1232,602],[1266,494],[1293,449],[1331,421],[1375,411],[1534,423]],
    pads:[[175,300],[230,568],[501,316],[659,317],[435,503],[673,584],[948,321],[1090,212],[1040,515],[1347,267],[1394,570],[1173,795]],
    waves:[
      [[0,10,.88]],[[0,8],[1,6,.68]],[[0,8,.46],[2,2,1.4],[1,6]],
      [[3,8],[0,12,.32],[2,3]],[[2,4],[4,3,1.2],[1,12,.4]],
      [[4,4],[3,10,.45],[5,6],[2,5]],[[1,12,.38],[2,6],[4,5],[5,8,.5]],
      [[2,4],[9,1],[1,12,.45],[3,8],[4,4]]
    ]
  },
  {
    name:'Zero Station',place:'Mars  /  North polar cap',art:'relay',funds:400,
    story:'The polar gate is answering the beacon. Someone has taught the dead to use our transit network. Hold the station while engineer Mara Voss reverses the link. If it opens to Earth, we lose two worlds.',
    ending:'Mara reroutes the gate. For nine seconds you see the other side. The missing drill crew are alive, chained to a machine that feeds on their pulse. You order the last bunker through.',
    path:[[-40,192],[1200,192],[1230,200],[1245,223],[1245,418],[1237,449],[1210,461],[463,461],[431,474],[417,506],[417,687],[426,716],[458,729],[1451,729]],
    pads:[[300,330],[514,330],[789,330],[1069,330],[1378,336],[280,579],[572,598],[810,598],[1075,598],[1276,557],[646,839],[1000,839]],
    waves:[
      [[0,11,.55],[1,6]],[[2,4],[3,7],[1,6]],[[4,3],[6,2,1.1],[2,4],[5,7]],
      [[7,10,.48],[3,8],[1,10,.38]],[[2,6],[6,3],[4,5],[5,8]],
      [[8,3,1.5],[6,2],[7,10],[3,8]],[[5,10],[2,6],[8,4],[6,3],[1,12,.32]],
      [[7,10],[4,8],[6,4],[8,5],[3,10]],[[8,3],[10,1],[6,3],[5,11],[7,14,.4]]
    ]
  },
  {
    name:'The Maw',place:'Beyond Mars  /  Rift core',art:'rift',funds:465,
    story:'The bunker lands in a sea of bone. Each heartbeat drags Earth closer. Mara can free the crew and collapse the breach, but Malachar has heard us arrive. Draw the sovereign into the kill zone.',
    ending:'The last miner steps out as the gate folds shut. At sunrise, Earth hangs over Redfall like a blue spark. Mara taps three times on the sealed door. For the first time in months, nothing answers.',
    path:[[-40,286],[312,286],[350,295],[369,328],[369,592],[379,624],[415,644],[635,644],[664,631],[679,598],[679,248],[691,221],[725,204],[987,204],[1022,215],[1035,248],[1035,608],[1045,642],[1082,660],[1334,660],[1369,646],[1382,612],[1382,265],[1396,238],[1430,227],[1563,227]],
    pads:[[185,413],[515,266],[515,498],[847,359],[847,581],[1214,336],[1214,523],[1512,421],[242,578],[590,753],[876,737],[1291,772]],
    waves:[
      [[1,9],[2,3],[3,4]],[[4,3,1.3],[7,7,.69],[5,4,.85]],[[2,6],[6,3],[4,4],[1,10,.38]],
      [[8,4],[7,9],[6,3],[5,7]],[[2,6],[9,1],[3,12],[1,12,.3]],
      [[4,8],[8,5],[6,3],[7,12,.4]],[[3,15,.32],[5,14,.39],[8,5],[6,4]],
      [[8,4],[10,1],[2,6],[7,14],[6,4]],[[8,8],[6,5],[4,10],[5,14,.36],[3,12]],
      [[8,4],[11,1],[6,4],[7,15],[5,12,.42],[8,4]]
    ]
  },
  {
    name:'Olympus Sanctum',place:'Mars  /  Solar Caldera',art:'sanctum',funds:580,
    story:'High on the volcanic rim of Olympus Mons lies an ancient solar conduit temple. Its golden beacon still burns beneath Martian dust. Drive the breach back or weave the road to the Divine Light to shatter the gate forever.',
    ending:'The solar spire erupts across the caldera, turning the blackened rift to glass. From Olympus Rim, the golden beam pierces Mars like a sunrise no demon can outrun.',
    path:[[-40,520],[280,520],[280,235],[670,235],[670,695],[1080,695],[1080,275],[1540,275]],
    pads:[[165,375],[405,365],[535,365],[405,115],[545,565],[805,565],[805,345],[945,565],[945,355],[1215,405],[1215,575],[1355,405]],
    waves:[
      [[0,10,.65],[1,5,.7]],
      [[2,3],[12,1,1.6],[0,9,.46]],
      [[13,4,.65],[15,4,.58],[3,4,.5]],
      [[14,2,1.6],[16,2,1.1],[6,1]],
      [[4,3],[12,2,1.5],[15,4,.52],[7,5]],
      [[17,1],[1,8,.46],[16,2,1.2]],
      [[13,6,.48],[14,2,1.4],[5,6,.46],[6,2]],
      [[12,2,1.4],[15,5,.5],[16,2,1.2],[8,2,1.5]],
      [[18,1],[13,5,.52],[16,2,1.2]],
      [[19,1],[15,3,.6],[14,1],[13,4,.55]]
    ]
  }
];

export const levels = ['Recruit','Veteran','Nightmare'];
export const mods = [
  {name:'Titan breaker',desc:'Deal 35% more damage to armoured demons and bosses.'},
  {name:'Salvage crew',desc:'Gain 150 credits now and 2 extra credits per bounty.'},
  {name:'Second wind',desc:'Restore 8 bunker integrity and cut ability cooldowns by 40%.'}
];
export const targets = ['First','Strong','Last','Close'];
export const powers = [
  {name:'Orbital strike',key:'Q',delay:36,desc:'Select a point to blast nearby demons.'},
  {name:'Overdrive',key:'E',delay:44,desc:'All defences fire twice as fast for 8 seconds.'}
];
export const defaults = {sound:true, music:true, classical:false, gore:true, shake:true, auto:false};
export type Options = typeof defaults;
export type Profile = {
  career?:import('./career').Career;
  stars:number[]; best:number[]; routeBest:number[]; frontierBest:number[]; purgeBest?:number[];
  frontier:boolean; custom:boolean; purge?:boolean; options:Options; difficulty:number;
  intel:number; research:ResearchLevels; useResearch:boolean; totalKills:number;
};
export const fresh:Profile={
  stars:[0,0,0,0],best:[0,0,0,0],routeBest:[0,0,0,0],frontierBest:[0,0,0,0],purgeBest:[0,0,0,0],
  frontier:true,custom:true,purge:false,options:defaults,difficulty:1,
  intel:0,research:{},useResearch:true,totalKills:0
};

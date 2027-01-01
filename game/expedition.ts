import type {Group} from './data';

// The return tour reuses the three theatres, with new waves and entry conditions.
export const tour:{name:string;story:string;ending:string;waves:Group[][]}[]=[
  {name:'Last train',story:'A rescue train is trapped in Redfall. Hounds are outrunning the escort. Hold the junction while Mara switches the tracks.',ending:'The train clears the tunnel. A black box aboard it is transmitting from the ice.',
    waves:[[[1,6,.82]],[[0,10,.46],[1,6]],[[7,6],[1,7,.42]],[[4,5],[0,9,.36]],[[2,4],[6,2],[1,10,.43]],[[9,1],[7,7]],[[3,10],[1,16,.32]],[[7,8],[8,4],[1,12,.4]],[[5,12],[4,8],[6,3]],[[2,7],[9,1],[1,15,.33],[7,10]]]},
  {name:'Cold storage',story:'The polar station has gone silent. Wraiths slip past the ice guns. Keep the transmitter alive until the crew can triangulate the signal.',ending:'The dead crew have left a set of coordinates. The transmission is coming from below the Maw.',
    waves:[[[0,9,.74]],[[5,5],[1,5]],[[3,7],[2,3]],[[5,8],[6,2]],[[4,5],[3,8],[1,9]],[[9,1],[5,9]],[[8,4],[6,3],[3,12]],[[3,14,.38],[5,10],[2,6]],[[6,4],[8,6],[4,7],[1,12]],[[5,10],[10,1],[3,11],[7,12]]]},
  {name:'Dead channel',story:'Three warlords guard the broadcast core. Kill them before the signal finds Earth. The bunker is the last receiver left on Mars.',ending:'Mara cuts the last wire. For the first time the receiver plays a human voice. The rescue train has reached home.',
    waves:[[[0,8],[1,4]],[[2,3],[7,6]],[[4,5],[1,7]],[[0,10,.33],[9,1]],[[8,3],[6,3],[5,8]],[[3,10],[4,7],[1,12]],[[8,4],[10,1],[7,8]],[[6,3],[8,7],[5,11]],[[2,6],[4,8],[3,14],[6,4]],[[7,8],[11,1],[1,16,.31],[8,5]]]},
  {name:'Solar eclipse',story:'A corrupted shadow hangs over Olympus Sanctum. Every second wave carries hardened siege elites drawn to the ancient solar array. Keep the conduits alive until dawn.',ending:'The eclipse breaks and sunlight floods the caldera again. Olympus Sanctum is ours.',
    waves:[[[0,9,.6],[1,5]],[[13,6,.5],[2,3]],[[12,2],[6,2],[15,4]],[[14,2],[5,7],[1,8]],[[2,4],[17,1],[13,5]],[[16,3],[6,2],[12,2]],[[14,3],[15,6],[8,3]],[[6,2],[18,1],[13,7]],[[14,3],[16,3],[12,2],[15,6]],[[19,1],[14,2],[13,6],[15,4]]]}
];

export const ranks=[
  {name:'Cadet',waves:0,perk:'Clear waves to earn permanent command perks.'},
  {name:'Sergeant',waves:5,perk:'Deploy with 30 extra credits.'},
  {name:'Captain',waves:15,perk:'Elite kills recharge both powers by 5 seconds.'},
  {name:'Major',waves:30,perk:'Block the first non-boss breach of each run.'},
  {name:'Commander',waves:55,perk:'Start with one extra road tile.'}
];
export const rank=(waves:number)=>ranks.filter(a=>waves>=a.waves).length-1;

type Evolution=[string,string];
export const evolutions:[Evolution,Evolution][]=[
  [['Tracer','Every 4th shot deals triple damage.'],['Ricochet','A second target takes 60% damage.']],
  [['Deep freeze','Slow lasts 4s in a larger blast.'],['Brittle','Chilled targets take 30% more damage.']],
  [['Napalm','Ignite the ground for 4 seconds.'],['Cluster','Three smaller blasts hit a wider area.']],
  [['Storm relay','Lightning jumps to 7 targets.'],['Capacitor','Double the first hit against armour.']],
  [['Wildfire','Double the burn duration and damage.'],['White heat','Burn through Basalt immunity.']],
  [['Rail spike','Pierce enemies lined up behind the target.'],['Execution','Double damage below 40% health.']],
  [['Acid rain','Corrode a wider area for 7 seconds.'],['Catalyst','Corrosion ignites its victims.']],
  [['Fusion','Beam ramps to five times damage.'],['Hot start','Begin each new beam at double damage.']],
  [['Swarm','Track up to 7 targets.'],['Siege','Double damage against bosses.']],
  [['Event horizon','Expand gravity pulses by 60%.'],['Time lock','Slow grounded demons for 2s.']],
  [['Reaper','Execute bonus starts at 60% health.'],['Barbed steel','Moving blades inflict bleeding for 3s.']],
  [['Solar flare','Each beam splashes nearby demons.'],['Focus fire','Both beams strike the lead target.']],
  [['Cloudburst','Flak radius grows from 110 to 190.'],['Interceptor','Hit a second target with a full-power round.']],
  [['Battering ram','Knock ground troops back 65 units.'],['Tungsten','Ignore armour and deal 50% more damage to bosses.']],
  [['Zenith','Widen solar blast to 155 and leave a burning flare for 3.5s.'],['Corona','Call a second sun-pillar onto the strongest demon in range.']],
  [['Meat hook','Chain lashes 2 nearby demons for 75% damage and yanks them back.'],['Barbed winch','Double bleed damage and deal +120% damage to bosses & elites.']],
  [['Caldera','Lava pools last 5.5s, widen to 140 and slow demons inside.'],['Pyroclast','Eruption coats targets in molten slag, corroding armour for 4s.']],
  [['Hall of mirrors','Glaive bounces to 7 targets, gaining +12% damage per bounce.'],['Diamond edge','Ignore armour and apply brittle (+30% damage taken) on every hit.']],
  [['Overclock array','Expand aura to 320 units with +40% fire rate & +25% damage.'],['Concussion bell','Double pulse damage and make every hit demon brittle for 2.5s.']],
  [['Swarm wing','Launch 4 hunter drones per salvo across wide airspace.'],['Apex predator','All drones focus one target for 3x armour-piercing plasma burst.']]
];
export const MUTATIONS=[
  {name:'Vanguard',desc:'Fast champion leads the attack.'},
  {name:'Iron guard',desc:'An armoured champion joins the centre.'},
  {name:'Rearguard',desc:'A tough champion closes the wave.'}
];
export function encounter(seed:number,wave:number){
  // Independent of redraws, so the forecast never changes after a pick.
  let n=(seed^Math.imul(wave,0x9e3779b1))>>>0;
  n=Math.imul(n^(n>>>16),0x45d9f3b);
  return ((n^(n>>>16))>>>0)%3;
}

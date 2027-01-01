// Comic ink is baked once. During combat each fragment, stain or spray is one
// drawImage, including its outline, colour bands and reflected highlights.
import { oval, type Brush as C } from "./ink";

type Layers = readonly (readonly [string, string])[];

const ink = "#120408";
const ivory = "#d4c09c";
const bone = "#8a6d4e";
const dark = "#36030a";
const red = "#860b16";
const pink = "#b0363a";

// Each cutout occupies a square from -32 to +32, centred on its spin axis.
const cutouts = {
  flesh: [
    [dark, "M-24 -8L-20 -19 -8 -20 -4 -26 9 -19 14 -24 18 -12 26 -7 21 2 24 8 11 12 9 21 -6 18 -14 25 -16 12 -26 6Z"],
    [red, "M-21 -7L-16 -16 -8 -17 -4 -22 5 -15 0 -9 12 -17 14 -9 20 -6 11 1 1 0 -9 8 -20 3 -12 2Z"],
    [pink, "M-15 -11L-5 -17 -9 -10 -3 -12 -10 -4Z M0 -6L10 -12 6 -5Z"],
    ["#b31424","M-9 13L-1 5 13 6 4 9 5 14Z"],
  ],
  forearm: [
    [dark, "M-26 18L-24 7 -19 9 -22 -3 -13 0 -4 -12 0 -20 9 -21 14 -16 21 -20 18 -10 27 -13 22 -2 12 4 11 12 -1 19 -14 17 -21 23Z"],
    [red, "M-21 11L-15 9 -17 3 -11 5 0 -9 5 -9 7 -4 -6 2 3 -1 7 6 -3 12 -15 12 -21 18Z M8 -14L12 -10 11 -1 7 -3Z"],
    [pink, "M-12 6L-4 -6 -6 3Z M-19 12L-12 10 -16 15Z"],
    [ivory, "M-2 -13L2 -18 8 -18 3 -12Z M14 -13L19 -17 16 -8 12 -6Z M15 -3L25 -11 21 -5Z"],
    [ink, "M-7 3L1 -4 -3 4Z M6 0L13 -6 10 1Z"],
  ],
  leg: [
    [dark, "M-25 -9L-18 -10 -20 -20 -8 -14 3 -19 3 -12 12 -9 10 0 17 2 25 10 8 11 13 19 -3 16 -10 22 -15 12 -16 1Z"],
    [red, "M-21 -6L-12 -8 -15 -15 -5 -9 0 -14 -3 -6 7 -7 4 1 13 4 -5 6 -5 12 -12 8 -13 0Z"],
    [pink, "M-12 -7L-4 -5 -11 -2Z M-5 4L4 -3 1 3Z"],
    [ivory, "M12 6Q20 5 24 9L11 9Z M4 10Q10 12 11 17L1 13Z M-8 13L-5 16 -10 20Z"],
  ],
  horn: [
    [bone, "M-23 18Q-18 -4 -6 -7L-9 -11 2 -11 1 -15Q14 -14 24 -25Q22 -4 5 2L6 7 -1 8 -2 18 -10 23Z"],
    [ivory, "M-18 11L-14 1 -2 4 -4 12Z M-12 -2L-5 -5 4 1Z M0 -9L10 -11 21 -21Q17 -10 5 -5Z"],
    [ink, "M-15 -2L-1 2 -6 -3Z M-10 -10L3 -4 -1 -9Z"],
    [dark, "M-23 16Q-14 10 -3 16L-6 22 -17 23Z"],
    [red, "M-19 17L-13 15 -6 19 -12 20Z"],
  ],
  bone: [
    [bone, "M-21 11Q-28 3 -20 0Q-17 -2 -10 2L4 -9Q0 -18 8 -21Q14 -23 18 -16Q27 -15 23 -6Q21 -2 13 -3L-3 10Q3 19 -6 22Q-13 23 -15 17Q-24 19 -21 11Z"],
    [ivory, "M-17 11Q-25 5 -20 3L-12 6 9 -10Q5 -16 10 -19L15 -13 -9 9 -7 15Z"],
    [dark, "M-6 4L6 -10 3 -3 11 -6 -8 10Z"],
    [red, "M2 -4L8 -7 1 1 -3 0Z"],
  ],
  jaw: [
    [bone, "M-25 -13L-20 -21 -12 -10 -4 -16 -1 -3 5 -13 9 -5 17 -18 17 -6 25 -16 19 10 7 19 -12 15Z"],
    [dark, "M-21 -12L-11 -2 -4 -3 6 1 20 -6 16 3 -10 8Z"],
    [ivory, "M-19 -17L-8 -4 -13 0Z M-9 -8L-5 -12 -3 -1Z M7 -2L6 -9 10 -3Z M11 -2L16 -12 15 -4Z M-7 9L14 5 4 14Z"],
    [red, "M-16 -7L6 4 -10 3Z M5 3L18 -4 15 1Z"],
  ],
  eye: [
    [dark, "M2 7C-8 23 -28 4 -23 25Q-18 13 -10 19Q0 23 11 12C37 0 16 -30 0 -22Q-17 -17 -11 -1Z"],
    [red, "M4 10Q-2 18 -17 15Q0 15 -4 10L-9 -1 -6 -15 13 -18 16 4Z"],
    ["#ffad05", "M1 8C-19 -4 3 -29 17 -15Q27 3 9 9Z"],
    ["#fffa7b", "M0 0Q-4 -15 11 -15Q20 -11 12 -4Z"],
    [ink, "M6 -14Q15 -10 10 6Q4 2 6 -14Z"],
    ["#fffce1", "M3 -11L8 -12 9 -7 3 -5Z"],
  ],
  skull: [
    [bone, "M-21 1L-23 -9 -14 -21 1 -24 18 -16 23 -2 18 5 10 6 7 18 1 15 -4 21 -9 15 -16 17 -15 6Z"],
    [ivory, "M-19 -5L-18 -12 -11 -18 2 -20 8 -16 6 -12 13 -14 19 -6 1 -4Z M-14 5L5 3 7 9 -10 10Z"],
    [ink, "M-18 -4L-4 -1 -8 4 -15 2Z M1 -2L16 -5 11 3 4 4Z M-2 2L0 8 -5 7Z M3 -22L0 -15 4 -13 -3 -9 0 -14 -3 -16Z"],
    [red, "M-9 -1L-7 8 -12 3 -16 -3Z M5 2L11 -1 9 4Z M-16 -15L-9 -18 -14 -11Z"],
  ],
  plate: [
    ["#3b3943", "M-25 13L-21 -11 -11 -21 19 -18 25 -6 19 -5 22 5 15 19 -3 15 -7 23Z"],
    ["#89909e", "M-19 -11L-10 -19 17 -15 21 -8 -7 -11 -17 14Z"],
    ["#c3baa6", "M-15 -13L-8 -18 13 -15 -9 -15Z M-11 9L-4 -6 -3 3Z"],
    [ink, "M-3 -7L6 -6 3 4 -7 5Z M-5 9L17 7 13 16Z"],
    [ivory, "M-4 -2L8 -22 4 -1Z"],
    [red, "M-11 6L5 8 -6 11 -3 17Z M17 1L13 11 10 4Z"],
  ],
  piston: [
    ["#414551", "M-23 11L-13 0 -14 -5 4 -22 21 -10 11 8 3 9 -5 21 -14 16 -25 24Z"],
    ["#9799a6", "M-18 11L-10 3 -5 6 -14 15Z M-12 -5L3 -20 10 -18 -2 1Z M0 12L10 2 14 -4 6 11Z"],
    [ink, "M-8 -4L2 -13 8 -10 -1 1Z M-14 8L2 3 -1 11Z"],
    ["#ff5d15", "M-6 -5L2 -12 4 -10 -4 -3Z M0 -1L9 -8 12 -6 2 2Z"],
    ["#ffdb69", "M-4 -4L3 -11 1 -7Z M2 -1L10 -7 9 -4Z"],
    [red, "M-19 10L-8 8 -1 16 -6 18 -13 11 -23 20Z"],
  ],
  wing: [
    ["#66215e", "M-20 20Q-12 -2 -24 -7L-15 -8 -21 -20Q6 -15 15 -23Q28 -5 22 20Q8 3 1 22Q-6 4 -20 20Z"],
    ["#dd42b2", "M-16 -17L12 -18 -12 3 -6 -10Z M-7 4L14 -14 1 12Z M6 6L17 -14 19 9Z"],
    ["#f587e8", "M-12 -15L6 -16 -7 -10Z M9 -3L16 -15 13 1Z"],
    [ink, "M-13 8L12 -17 0 -7Z M0 12L16 -15 4 6Z"],
    [red, "M-20 -5L-10 -6 -8 1 -16 12Z"],
  ],
  sac: [
    ["#476513", "M-20 -6L-24 -14 -10 -12Q-3 -27 14 -18Q28 -10 15 4Q24 14 8 16L-4 21 -14 16 -9 9Q-22 8 -20 -6Z"],
    ["#95bf15", "M-16 -6L-6 -8Q4 -17 13 -13L19 -4 12 -1 9 8 0 12 -1 5 -15 3Z"],
    ["#dbff35", "M-2 -11L8 -13 14 -8 1 -6Z M-12 -4L-5 -7 -7 1Z"],
    [dark, "M-18 7L-1 4 7 12 -4 19Z"],
    [red, "M-12 8L-5 6 3 12 -4 15Z"],
  ],
  claw: [
    ["#80203d", "M-24 15L-23 -4 -14 -2 -18 -10 -6 -7 5 -21 18 -16Q27 -3 22 21L13 5 4 -4 -12 17Z"],
    ["#ff5882", "M-19 6L-20 0 -11 4 -12 -6 -6 -3 5 -17 13 -15 9 -8 -9 7Z"],
    [ivory, "M15 -13Q25 -2 21 15L10 -5Z"],
    [red, "M-20 12L-12 5 -12 14Z"],
  ],
  rock: [
    ["#382b34", "M-23 -2L-15 -20 1 -24 21 -11 16 3 22 9 5 20 -17 14Z"],
    ["#71515a", "M-19 -2L-11 -17 2 -20 -4 -7Z M8 -16L18 -10 10 -7Z M-14 2L1 7 5 15Z"],
    ["#ff5313", "M-19 -11L-7 -3 -9 4 5 -4 10 14 2 7 -15 12 -11 -2Z M4 -20L9 -12 -2 -5Z"],
    ["#ffef62", "M-10 5L3 0 6 6 1 3Z M4 -17L6 -11 0 -7Z"],
  ],
  crown: [
    ["#c26915", "M-24 -10L-9 -3 -4 -22 9 -6 23 -18 16 13 -12 20Z"],
    ["#ffcb26", "M-20 -5L-6 1 -4 -16 7 -1 19 -13 14 7 -11 13Z"],
    [ivory, "M-13 11L16 3 14 7 -12 15Z M-4 -11L2 -5 -4 0Z"],
    [dark, "M-3 1L3 -4 9 0 6 7 -1 8Z"],
    [red, "M-2 2L3 -2 6 1 2 6Z"],
  ],
  ice: [
    ["#00639b","M-17 12L-9 -1 -14 -9 15 -25 11 -8 17 3 0 22Z"],
    ["#4adfff","M-14 10L-7 -1 12 -21 4 5 1 19Z M-2 16L9 -6 13 2Z"],
    ["#ecfeff","M-12 -7L8 -19 -15 11 -6 -2Z M0 15L4 4 12 -1Z"],
  ],
  ribcage: [
    [dark, "M-23 -16L-10 -22 10 -22 23 -16 25 2 18 18 0 24 -18 18 -25 2Z"],
    [red, "M-17 -12L0 -17 17 -12 18 4 11 14 0 18 -11 14 -18 4Z"],
    [bone, "M-21 -12L-4 -8 -4 -2 -20 -5Z M4 -8L21 -12 20 -5 4 -2Z M-22 1L-4 3 -4 9 -19 8Z M4 3L22 1 19 8 4 9Z M-15 13L-3 13 -3 18 -12 17Z M3 13L15 13 12 17 3 18Z M-3 -20L3 -20 4 21 -4 21Z"],
    [ivory, "M-18 -10L-6 -7 -6 -5 -18 -7Z M6 -7L18 -10 18 -7 6 -5Z M-18 3L-6 5 -6 7 -17 6Z M6 5L18 3 17 6 6 7Z"],
    [pink, "M-3 -3L3 -5 5 3 0 7 -4 2Z"],
  ],
  heart: [
    [dark, "M-19 -6C-23 -18 -8 -26 0 -14C8 -26 23 -18 19 -6C16 7 6 16 0 25C-6 16 -16 7 -19 -6Z"],
    [red, "M-15 -6C-18 -14 -7 -20 0 -10C7 -20 18 -14 15 -6C12 5 4 13 0 20C-4 13 -12 5 -15 -6Z"],
    [pink, "M-11 -10C-8 -15 -2 -14 -1 -7C-5 -5 -10 -5 -11 -10Z M5 -11C9 -15 14 -10 11 -4C7 -5 5 -8 5 -11Z"],
    ["#ff2e0d", "M-2 -18L-6 -27 0 -24 5 -28 3 -17Z"],
    [ink, "M-9 1L-2 -4 1 3 8 -2 3 9 -4 6Z"],
  ],
  guts: [
    [dark, "M-24 -6C-26 -19 -11 -25 -2 -14C7 -26 24 -21 24 -6C25 5 18 12 15 19C12 27 -2 24 -6 17C-13 26 -26 19 -24 6Z"],
    ["#8f2930", "M-20 -6C-21 -15 -10 -19 -3 -10C5 -19 19 -16 19 -6C19 2 12 6 9 13C6 19 -4 17 -6 11C-12 18 -21 13 -20 3Z"],
    [red, "M-15 -4C-12 -10 -4 -6 -2 1C1 -9 11 -11 13 -3C14 3 7 8 2 12C-4 9 -10 11 -15 4Z"],
    [pink, "M-16 -10Q-9 -16 -3 -9Z M4 -11Q11 -15 15 -8Z M-12 6Q-5 12 2 6Z"],
    [ink, "M-13 -3L-4 1 3 -5 10 2 M-7 9L2 14"],
  ],
  spine: [
    [dark, "M-24 14Q-14 2 -4 -8Q8 -20 22 -22L25 -14Q12 -10 2 0Q-8 10 -16 24Z"],
    [bone, "M-22 14L-14 6 -8 10 -16 19Z M-12 3L-3 -5 3 -1 -6 8Z M-1 -8L8 -16 14 -11 5 -3Z M10 -18L20 -23 23 -16 14 -11Z"],
    [ivory, "M-20 13L-14 7 -11 9 -17 16Z M-9 2L-3 -4 0 -2 -6 5Z M2 -9L8 -15 11 -12 5 -6Z M12 -18L19 -22 21 -17 15 -14Z"],
    [red, "M-10 8Q0 0 8 -8L11 -4Q3 5 -6 13Z"],
  ],
  brain: [
    [dark, "M-22 2C-25 -13 -12 -24 2 -22C16 -24 26 -11 23 3C22 15 11 22 0 18C-12 22 -22 14 -22 2Z"],
    ["#993d47", "M-18 1C-20 -11 -9 -19 1 -17C12 -19 21 -9 18 2C17 11 8 16 0 13C-9 16 -17 10 -18 1Z"],
    [pink, "M-13 -9Q-6 -15 -1 -8Q-6 -2 -13 -9Z M4 -10Q12 -14 14 -6Q8 -2 4 -10Z M-10 4Q-4 10 3 4Q-3 -1 -10 4Z"],
    [red, "M-2 -15L0 14 M-14 -3Q-6 1 -1 -5 M4 -3Q11 2 16 -4"],
  ],
  liver: [
    [dark, "M-25 4C-24 -12 -10 -22 8 -18C22 -14 27 0 21 12C15 22 0 18 -8 12C-16 18 -25 14 -25 4Z"],
    ["#520812", "M-20 3C-19 -9 -8 -17 7 -14C17 -11 21 -1 16 8C11 16 0 13 -7 8C-14 13 -20 10 -20 3Z"],
    [red, "M-14 -6Q-3 -14 10 -9Q1 0 -14 -6Z"],
    [pink, "M-10 -8Q-2 -12 5 -8Z"],
    [ink, "M-3 -1L4 6 M8 -6L14 1"],
  ],
  femur: [
    [bone, "M-23 12Q-28 5 -20 1Q-18 -5 -10 -2L6 -13Q3 -21 11 -23Q18 -25 21 -16Q28 -14 23 -6Q20 0 12 -3L-4 9Q0 18 -8 21Q-16 24 -19 16Q-24 18 -23 12Z"],
    [ivory, "M-19 11Q-23 6 -17 3L-9 1 9 -11Q7 -17 12 -19L17 -14 -8 7 -12 17Z"],
    [dark, "M-4 2L6 -6 9 -3 -1 6Z"],
    [red, "M-14 14Q-6 10 -2 17L-9 21Z M10 -15Q17 -18 19 -11L13 -9Z"],
  ],
  fangs: [
    [dark, "M-24 -6L-14 -16 0 -12 14 -18 24 -5 18 16 4 22 -14 18Z"],
    [red, "M-20 -4L-12 -12 0 -8 12 -13 20 -3 15 11 4 16 -12 12Z"],
    [ivory, "M-16 -9L-10 4 -6 -6Z M-6 -7L0 10 5 -6Z M6 -8L11 6 16 -6Z M-10 11L-5 3 -1 12Z M3 12L8 4 12 11Z"],
    [bone, "M-14 13L13 13 8 18 -8 18Z"],
  ],
} satisfies Record<string, Layers>;

export type Part = keyof typeof cutouts;
export type Fluid = "blood" | "bile" | "void" | "soul" | "magma" | "gold";
export type Mark = Part | "pool0" | "pool1" | "pool2" | "splatter" | "drop" | "splash" | "shadow";
export const fluidColors = {
  blood: ["#140104", "#3b0309", "#6e0711", "#a40e1a", "#d94e50"],
  bile:  ["#0c1204", "#223104", "#496907", "#84b812", "#c8e660"],
  void:  ["#12031f", "#330852", "#68149e", "#a938e6", "#dda0ff"],
  soul:  ["#041022", "#063a59", "#086b94", "#1fb8de", "#9beeff"],
  magma: ["#1d0507", "#520909", "#9e1c08", "#e64e10", "#ffbb42"],
  gold:  ["#1c1104", "#4c2c07", "#945b0e", "#d89b22", "#f6dc84"],
} as const;
const colours = fluidColors;

function shape(c:C, path:string, colour:string, edge=0) {
  const p = new Path2D(path);
  if (edge) {
    c.strokeStyle = ink;
    c.lineWidth = edge;
    c.stroke(p);
  }
  c.fillStyle = colour;
  c.fill(p);
}

// Rounded lobes merge into long fingers of blood with detached satellite drops.
// A local seed keeps the texture stable between draws and between missions.
function puddle(c:C, fluid:Fluid, seed:number) {
  const [rim, dark, body, light, shine] = colours[fluid];
  const random = () => (seed = Math.imul(seed,1664525)+1013904223>>>0) / 4294967296;
  const points = [];
  for(let i=0;i<24;i++) {
    const a = i*Math.PI/12;
    const r = 32 + random()*28;
    points.push({x:r*Math.cos(a), y:r*Math.sin(a)});
  }
  const jets = Array.from({length:11}, (_,i)=>({
    angle:(i+random()*1.46)*Math.PI*2/11, length:55+random()**1.5*59, width:2.8+random()**2*12,
  }));
  for(const [size, colour, alpha] of [[1.04,rim,.42],[.95,dark,.82],[.82,body,.94],[.62,light,.78]] as const) {
    c.save();
    c.globalAlpha*=alpha;
    c.translate(-4*(1-size),(1-size)*-24);
    c.scale(size,size);
    for(const jet of jets) {
      const {angle,length,width} = jet;
      c.save();
      c.rotate(angle);
      c.beginPath();
      c.moveTo(16,-width*2.2);
      c.quadraticCurveTo(28,-width*.25,length,-width*.4);
      c.quadraticCurveTo(length+width*1.4,0,length,width*.45);
      c.quadraticCurveTo(32,width*.15,18,width*2.0);
      c.fillStyle=colour;
      c.fill();
      c.restore();
    }
    c.beginPath();
    for(let j=0;j<points.length;j++) {
      const a = points[j], b = points[(j+1)%points.length];
      const r = j%3===0?.46:.64;
      if(j===0)c.moveTo(a.x,a.y);
      c.quadraticCurveTo((a.x+b.x)*r,(a.y+b.y)*r,b.x,b.y);
    }
    c.fillStyle=colour;
    c.fill();
    c.restore();
  }
  // Fine radial mist pinpricks & peripheral splatter droplets (zero cartoon borders).
  for(let i=0;i<72;i++) {
    const a = random()*Math.PI*2, d = 34+random()*86;
    const w = .8+random()**2.2*4.8;
    const x = Math.cos(a)*d, y = Math.sin(a)*d;
    c.save();
    c.globalAlpha=.45+random()*.45;
    oval(c,x,y,w*1.75,w*.78,i%3===0?rim:dark,a);
    if(w>2.1)oval(c,x,y-w*.1,w*1.1,w*.48,body,a);
    c.restore();
  }
  // Dark coagulated clot veins inside the wet pool.
  for(let i=0;i<24;i++) {
    const a = random()*Math.PI*2, d = random()*38;
    const x = Math.cos(a)*d, y = Math.sin(a)*d-2;
    const w = 3+random()*16, h = .9+random()*6;
    c.save();
    c.globalAlpha=.38+random()*.35;
    oval(c,x,y,w,h,i%2===0?rim:dark,-.34+random()*.5);
    c.restore();
  }
  // Delicate thin wet-surface specular streaks (no chunky salmon crescents).
  c.save();
  c.globalAlpha=.32;
  shape(c,"M-36 -12Q-28 -24 -14 -26L-20 -23 -12 -24Z M-4 -20L6 -25 11 -22Z M16 -12Q22 -18 28 -15Z M-10 9L8 6 0 9Z M11 21L26 18 19 21Z",shine);
  c.restore();
}

function stamp(c:C, mark:Mark, fluid:Fluid) {
  const [rim, shade, body, light, shine] = colours[fluid];
  if (mark==="pool0" || mark==="pool1" || mark==="pool2") {
    puddle(c,fluid,[2089,991,4417][Number(mark.at(-1))]);
  } else if (mark==="shadow") {
    oval(c,0,0,30,27,"#16070d99");
  } else if (mark==="drop") {
    // Organic borderless arterial streak + trailing micro-droplets.
    c.save();
    c.globalAlpha=.88;
    shape(c,"M-30 0Q-14 -4 -2 -9C12 -14 27 -9 28 0C27 9 11 13 -3 8Q-15 4 -30 0Z",shade);
    c.globalAlpha=.92;
    shape(c,"M-16 0L2 -7Q20 -10 24 0Q18 7 2 5Z",body);
    c.globalAlpha=.72;
    oval(c,12,-2,7,2.4,light,-.12);
    c.globalAlpha=.42;
    oval(c,15,-3.2,4.2,1.1,shine,-.12);
    oval(c,-21,2,3.4,1.3,shade,.08);
    oval(c,-26,-2,2.1,1,body,-.15);
    c.restore();
  } else if (mark==="splash") {
    // Ragged asymmetric cluster of fine streaming tendrils & atomized mist specks (NO thick cartoon outline).
    c.save();
    const tendrils:readonly [number,number,number,number][]=[
      [-26,2,28,4.6],[-14,-6,22,3.4],[-10,7,20,3.2],[-4,-15,15,2.6],[-2,14,14,2.4],[4,-21,11,1.8],[6,19,10,1.6]
    ];
    for(const [tx,ty,len,w] of tendrils){
      c.globalAlpha=.68;
      c.fillStyle=shade;
      c.beginPath();c.moveTo(-22,0);c.quadraticCurveTo(tx*.2,ty*1.1,tx+len,ty);c.quadraticCurveTo(tx*.1,ty*.4+w,-22,w*.45);c.closePath();c.fill();
      c.globalAlpha=.84;
      c.fillStyle=body;
      c.beginPath();c.moveTo(-12,0);c.quadraticCurveTo(tx*.3,ty*.9,tx+len*.86,ty*.92);c.quadraticCurveTo(tx*.2,ty*.35+w*.55,-12,w*.28);c.closePath();c.fill();
    }
    // Fine spray pinpricks peeling off the tendril tips.
    for(let i=0;i<14;i++){
      const a=(i*1.9)-1.6, d=14+(i%5)*3.4;
      const rx=1.2+(i%3)*.85;
      c.globalAlpha=.42+(i%4)*.14;
      oval(c,Math.cos(a)*d+4,Math.sin(a)*d*.78,rx*1.4,rx*.7,i%2?light:shade,a);
    }
    c.globalAlpha=.38;
    oval(c,8,-4,6,1.6,shine,-.22);
    c.restore();
  } else if(mark==="splatter") {
    // Organic asymmetric capillary spatter with directional spray needles (zero cartoon ring).
    c.save();
    c.globalAlpha=.55;
    oval(c,0,0,15,10,rim);
    c.globalAlpha=.84;
    oval(c,-1,-1,12,7.2,shade);
    c.globalAlpha=.72;
    oval(c,1,-2,8,4.6,body,.18);
    for(let i=0;i<24;i++){
      const a = i*2.399, d = 7+(i%6)*3.6;
      const w = 1+(i%4)*.95;
      c.globalAlpha=.48+(i%3)*.18;
      oval(c,Math.cos(a)*d,Math.sin(a)*d*.82,w*1.75,w*.52,i%3===0?rim:i%2?body:shade,a);
    }
    c.globalAlpha=.35;
    oval(c,-2,-3.5,4.2,1.2,shine,-.15);
    c.restore();
  } else {
    const layers:Layers = cutouts[mark];
    for(let i=0;i<layers.length;i++)shape(c,layers[i][1],layers[i][0],i===0?2.2:0);
  }
}

// One shared texture keeps GPU uploads bounded. Tiles are generated on demand
// so the first hit never has to prepare all twelve monsters' fragments.
export type Tile = {x:number;y:number;size:number};
const cache = new Map<string, Tile>();
let sheet:HTMLCanvasElement;
let nextSmall=0, nextLarge=0;
export function tile(mark:Mark, fluid:Fluid):Tile {
  const key = mark in cutouts || mark==="shadow" ? mark : mark+fluid;
  let t = cache.get(key);
  if (t) return t;
  if (!sheet) {
    sheet = document.createElement("canvas");
    sheet.width=1024;
    sheet.height=1536;
    sheet.addEventListener("contextrestored",()=>{
      cache.clear();
      nextLarge=nextSmall=0;
    });
  }
  // Up to 20 large 256×256 cells (6 fluids × 3 pools) occupy y=0..1280.
  // Up to 64 small 64×64 cells (22 organs/bones + shadow + 6×3 fluid marks) occupy y=1280..1536.
  const big = mark.startsWith("pool"), size=big?256:64;
  const slot = big ? nextLarge++ : nextSmall++;
  t = {x:slot*size%1024, y:Math.floor(slot*size/1024)*size+(big?0:1280),size};
  const ctx = sheet.getContext("2d",{willReadFrequently:true})!;
  ctx.save();
  ctx.beginPath();
  ctx.rect(t.x+1,t.y+1,size-2,size-2);
  ctx.clip();
  ctx.lineJoin="round";
  ctx.translate(t.x+size/2,t.y+size/2);
  stamp(ctx,mark,fluid);
  ctx.restore();
  cache.set(key,t);
  return t;
}

export function blit(c:C, t:Tile, x:number, y:number, w:number, h:number, angle:number) {
  if (!angle) {
    c.drawImage(sheet,t.x,t.y,t.size,t.size,x-w/2,y-h/2,w,h);
    return;
  }
  c.save();
  c.translate(x,y);
  c.rotate(angle);
  c.drawImage(sheet,t.x,t.y,t.size,t.size,-w/2,-h/2,w,h);
  c.restore();
}

// Pre-baked soft radial fluid-mist cookie cache (zero per-frame gradient allocations).
const mistCache = new Map<Fluid, HTMLCanvasElement>();
export function mist(c:C, fluid:Fluid, x:number, y:number, r:number, alpha=1) {
  if (r <= 0 || alpha <= 0) return;
  const [, shade, body, light] = colours[fluid];
  if (typeof document === "undefined") {
    c.save();
    c.globalAlpha *= alpha * 0.45;
    oval(c, x, y, r, r * 0.78, body);
    c.restore();
    return;
  }
  let img = mistCache.get(fluid);
  if (!img) {
    img = document.createElement("canvas");
    img.width = img.height = 128;
    img.addEventListener?.("contextrestored", () => mistCache.delete(fluid));
    const b = img.getContext("2d")!;
    const g = b.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, shade + "e0");
    g.addColorStop(0.32, body + "b5");
    g.addColorStop(0.68, light + "40");
    g.addColorStop(1, light + "00");
    b.fillStyle = g;
    b.fillRect(0, 0, 128, 128);
    mistCache.set(fluid, img);
  }
  c.save();
  c.globalAlpha *= alpha;
  c.drawImage(img, x - r, y - r * 0.84, r * 2, r * 1.68);
  c.restore();
}

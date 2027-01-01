// Comic ink is baked once. During combat each fragment, stain or spray is one
// drawImage, including its outline, colour bands and reflected highlights.
import { oval, type Brush as C } from "./ink";

type Layers = readonly (readonly [string, string])[];

const ink = "#14050c";
const ivory = "#edd6ad";
const bone = "#9d6e48";
const dark = "#46040d";
const red = "#a80d1c";
const pink = "#e85443";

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
    ["#d14b5b", "M-20 -6C-21 -15 -10 -19 -3 -10C5 -19 19 -16 19 -6C19 2 12 6 9 13C6 19 -4 17 -6 11C-12 18 -21 13 -20 3Z"],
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
    ["#d46a7c", "M-18 1C-20 -11 -9 -19 1 -17C12 -19 21 -9 18 2C17 11 8 16 0 13C-9 16 -17 10 -18 1Z"],
    [pink, "M-13 -9Q-6 -15 -1 -8Q-6 -2 -13 -9Z M4 -10Q12 -14 14 -6Q8 -2 4 -10Z M-10 4Q-4 10 3 4Q-3 -1 -10 4Z"],
    [red, "M-2 -15L0 14 M-14 -3Q-6 1 -1 -5 M4 -3Q11 2 16 -4"],
  ],
  liver: [
    [dark, "M-25 4C-24 -12 -10 -22 8 -18C22 -14 27 0 21 12C15 22 0 18 -8 12C-16 18 -25 14 -25 4Z"],
    ["#6e0a1a", "M-20 3C-19 -9 -8 -17 7 -14C17 -11 21 -1 16 8C11 16 0 13 -7 8C-14 13 -20 10 -20 3Z"],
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
  blood: ["#1d0208", "#4d030d", "#960816", "#df1424", "#ff7a66"],
  bile:  ["#0e1705", "#293c04", "#5d8505", "#b2e816", "#efff9e"],
  void:  ["#190529", "#460a6b", "#8a18cc", "#d84dff", "#f7c2ff"],
  soul:  ["#051228", "#044668", "#02759e", "#1ad4ff", "#c4fff6"],
  magma: ["#24070b", "#64070d", "#bc1807", "#ff530e", "#ffcf4a"],
  gold:  ["#211404", "#5e3608", "#b8740e", "#f7bc28", "#fff3a6"],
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
  for(const [size, colour] of [[1,rim],[.94,dark],[.82,body],[.65,light]] as const) {
    c.save();
    c.translate(-5*(1-size),(1-size)*-28);
    c.scale(size,size);
    for(const jet of jets) {
      const {angle,length,width} = jet;
      c.save();
      c.rotate(angle);
      c.beginPath();
      c.moveTo(19,-width*2.8);
      c.quadraticCurveTo(27,-width*.3,length,-width*.55);
      c.quadraticCurveTo(length+width*1.6,0,length,width*.65);
      c.quadraticCurveTo(34,width*.1,20,width*2.6);
      c.fillStyle=colour;
      c.fill();
      c.restore();
    }
    c.beginPath();
    for(let j=0;j<points.length;j++) {
      const a = points[j], b = points[(j+1)%points.length];
      const r = j%3===0?.48:.68;
      if(j===0)c.moveTo(a.x,a.y);
      c.quadraticCurveTo((a.x+b.x)*r,(a.y+b.y)*r,b.x,b.y);
    }
    c.fillStyle=colour;
    c.fill();
    c.restore();
  }
  for(let i=0;i<54;i++) {
    const a = random()*Math.PI*2, d = 38+random()*80;
    const w = 1+random()**2*6.2;
    const x = Math.cos(a)*d, y = Math.sin(a)*d;
    oval(c,x,y,w*1.65,w,rim,a);
    oval(c,x,y-w*.15,w*1.25,w*.7,light,a);
  }
  // Oblique currents and sharp white-hot reflections break up the flat centre.
  for(let i=0;i<23;i++) {
    const a = random()*Math.PI*2, d = random()*39;
    const x = Math.cos(a)*d, y = Math.sin(a)*d-3;
    const w = 3+random()*17, h = 1+random()*7;
    oval(c,x,y,w,h,i%3===0?dark:body,-.34+random()*.45);
    if(i%4===2)oval(c,x-w*.3,y-h*.7,w*.5,h*.28,light,-.21);
  }
  shape(c,"M-39 -13Q-33 -28 -15 -31L-22 -27 -11 -28 -21 -25Z M-5 -24L5 -30 12 -27Z M17 -15Q23 -23 31 -18Z M-13 8L7 5 -2 10Z M9 24L28 19 20 24Z",shine);
}

function stamp(c:C, mark:Mark, fluid:Fluid) {
  const [rim, shade, body, light, shine] = colours[fluid];
  if (mark==="pool0" || mark==="pool1" || mark==="pool2") {
    puddle(c,fluid,[2089,991,4417][Number(mark.at(-1))]);
  } else if (mark==="shadow") {
    oval(c,0,0,30,27,"#230b15aa");
  } else if (mark==="drop") {
    shape(c,"M-31 0Q-12 -8 -3 -17C13 -34 29 -17 29 0C29 19 15 27 1 21Q-14 9 -31 0Z",shade,3);
    shape(c,"M-23 -1L1 -17Q22 -25 26 -3Q24 11 8 11Z",light);
    shape(c,"M1 -9Q10 -22 19 -12L12 -12 6 -7Z",shine);
  } else if (mark==="splash") {
    shape(c,"M-31 4C-22 2 -15 -3 -9 -10L-18 -9C-8 -12 2 -25 15 -18Q13 -23 21 -23L18 -16Q30 -14 29 -1Q28 11 15 8L20 13 10 11Q8 21 -15 23Q-3 18 -12 14Q-1 15 0 10Q-7 4 -31 4Z",shade,3);
    shape(c,"M-24 3Q-6 1 -7 -5L-10 -6Q-2 -7 5 -14C18 -22 35 -4 22 3L12 0 14 6 4 5 -2 12 -2 4Z",light);
    shape(c,"M0 -5Q9 -20 21 -10L12 -10 6 -7 9 -7Z",shine);
  } else if(mark==="splatter") {
    oval(c,0,0,17,13,rim);
    oval(c,-1,-2,15,9,light);
    for(let i=0;i<18;i++){
      const a = i*2.4, d = 9+i*1.28;
      const w = 3+(i%4.5);
      oval(c,Math.cos(a)*d,Math.sin(a)*d,w*1.15,w*.6,shade,a);
      oval(c,Math.cos(a)*d,Math.sin(a)*d-.5,w*.88,w*.5,i%2?body:light,a);
    }
    oval(c,-3,-6,5.8,2.1,shine,-.1);
    oval(c,5,3,3.5,1.4,shine,.25);
  } else {
    const layers:Layers = cutouts[mark];
    for(let i=0;i<layers.length;i++)shape(c,layers[i][1],layers[i][0],i===0?5:0);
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

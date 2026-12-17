// Pack the hand-drawn cells into a single texture. The generated sheets have
// irregular gutters, so the cut rectangles are in source pixel coordinates.
import sharp from 'sharp';
const cells = [
  ...[
    [0,0,360,355],[366,0,713,355],[720,0,1086,350],[1089,0,1448,350],
    [0,416,349,649],[353,391,723,663],[730,450,1086,619],[1087,362,1448,696],
    [0,721,357,1068],[359,721,723,1076],[724,720,1081,1070],[1084,811,1448,978]
  ].map(rect=>['ordnance',rect]),
  ...[
    [0,95,358,377],[364,101,709,366],[711,0,1115,398],[1129,26,1448,398],
    [0,456,378,682],[380,426,699,710],[708,402,1072,732],[1077,412,1448,725],
    [0,743,361,1021],[364,741,712,1025],[714,745,1079,1022],[1083,744,1448,1026]
  ].map(rect=>['battlefield',rect])
];
const size=288;
const layers=[];
for (const [i,[name,[x,y,x2,y2]]] of cells.entries()){
  const input=await sharp('art/'+name+'.png')
    .extract({left:x,top:y,width:x2-x,height:y2-y})
    .resize(size-4,size-4,{fit:'contain',background:'#0000'})
    .png().toBuffer();
  layers.push({input,left:(i%4)*size+2,top:Math.floor(i/4)*size+2});
}
await sharp({create:{width:size*4,height:size*6,channels:4,background:'#0000'}})
  .composite(layers).webp({quality:95,alphaQuality:95}).toFile('public/fx.webp');

import sharp from 'sharp';

// The two rows have different baselines. Keep each sprite's transparent padding
// stable so the articulated bearings and muzzle points match the packed artwork.
for(const [name,left,top,width,height] of [
  ['a12',0,31,600,610],['a13',611,16,634,634],
  ['d4',25,684,580,560],['d5',620,690,630,560]
]){
  await sharp('art/reinforcements.png').extract({left,top,width,height})
    .resize(300,300,{fit:'contain',background:'#0000'}).webp({quality:94})
    .toFile('public/'+name+'.webp');
}

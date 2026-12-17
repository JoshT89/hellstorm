// Pack the original boards and extract each sprite from the two transparent atlases.
import sharp from "sharp";
for (const name of ["menu","canyon","relay","rift"]) {
  const image = sharp("art/"+name+".png");
  await image.webp({quality:92}).toFile("public/"+name+".webp");
}
for (const name of ["arsenal","horde"]) {
  const file = "art/"+name+".png";
  const {data,info:{width:w,height:h}} = await sharp(file).ensureAlpha().raw().toBuffer({resolveWithObject:true});
  console.log(name,w,h, data[3]);
  // Trace solid islands. A few horns extend into neighbouring rectangles.
  const index = new Uint8Array(w*h);
  const stack = new Int32Array(w*h);
  for(let i=0;i<index.length;i++){
    if(index[i] || data[i*4+3]<70) continue;
    let end=1, xMin=w,yMin=h,xMax=0,yMax=0;
    stack[0]=i;
    index[i]=255;
    for(let j=0;j<end;j++){
      const n=stack[j],x=n%w,y=Math.floor(n/w);
      xMin=Math.min(xMin,x);xMax=Math.max(xMax,x);yMin=Math.min(yMin,y);yMax=Math.max(yMax,y);
      for(const m of [n-1,n+1,n-w,n+w]) {
        if(!index[m] && data[m*4+3]>=70 && Math.abs(m%w-x)<=1){index[m]=255;stack[end++]=m}
      }
    }
    const cell=1+Math.floor((xMin+xMax)*2/w)+4*Math.floor((yMin+yMax)*1.5/h);
    if(end>7000)console.log(cell,end,xMin,yMin,xMax,yMax);
    for(let j=0;j<end;j++) index[stack[j]]=cell;
  }
  for(let cell=1;cell<=12;cell++){
    let left=w,top=h,right=0,bottom=0;
    const pixels=Buffer.from(data);
    for(let n=0;n<w*h;n++){
      const x=n%w,y=Math.floor(n/w);
      if(index[n]===cell) {
        left=Math.min(left,x);right=Math.max(right,x);top=Math.min(top,y);bottom=Math.max(bottom,y);
      }else if(index[n] || ![n-1,n+1,n-w,n+w].some(i=>index[i]===cell))pixels[n*4+3]=0;
    }
    await sharp(pixels,{raw:{width:w,height:h,channels:4}})
      .extract({left,top,width:right-left+1,height:bottom-top+1})
      .resize(300,300,{fit:"contain",background:"#0000"})
      .webp({quality:92}).toFile("public/"+name[0]+(cell-1)+".webp");
  }
}

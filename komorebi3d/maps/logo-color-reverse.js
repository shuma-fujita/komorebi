// Single source of truth for P154/Commons normal reverse and optional Logo Registry previews.
// Keep the normal reverse pixel algorithm unchanged; this module uses Canvas only when called.
// Swap the dominant lettering and background colors while preserving accents.
export function reverseCommonsColors(image){
 const w=image.naturalWidth,h=image.naturalHeight;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return null;
 ctx.drawImage(image,0,0);
 const pixels=ctx.getImageData(0,0,w,h),data=pixels.data;
 const read=(x,y)=>{const i=(y*w+x)*4;return [data[i],data[i+1],data[i+2],data[i+3]];};
 const corners=[[0,0],[w-1,0],[0,h-1],[w-1,h-1]].map(([x,y])=>read(x,y));
 const transparent=corners.every(p=>p[3]<32);
 const background=transparent?[255,255,255]:
  [0,1,2].map(c=>Math.round(corners.reduce((sum,p)=>sum+p[c],0)/4));
 const distance=(p,q)=>Math.sqrt([0,1,2].reduce((sum,c)=>sum+(p[c]-q[c])**2,0));
 const bins=new Map(),step=Math.max(1,Math.floor(Math.max(w,h)/512));
 for(let y=0;y<h;y+=step)for(let x=0;x<w;x+=step){
  const p=read(x,y);
  if(p[3]<224||(!transparent&&distance(p,background)<55))continue;
  const key=((p[0]>>5)<<6)|((p[1]>>5)<<3)|(p[2]>>5);
  const bin=bins.get(key)||{count:0,sum:[0,0,0]};
  bin.count++;for(let c=0;c<3;c++)bin.sum[c]+=p[c];
  bins.set(key,bin);
 }
 const dominant=[...bins.values()].sort((a,b)=>b.count-a.count)[0];
 if(!dominant)return null;
 const primary=dominant.sum.map(sum=>Math.round(sum/dominant.count));
 // Transparent Commons logos: swap their dominant lettering with the
 // transparent (white) field; secondary accent colors remain unchanged.
 // Opaque logos: exchange their dominant foreground with the corner field.
 const targetBackground=primary,targetLetter=background;
 // Classify the whole dominant color family, not only pixels close to its
 // average RGB. This handles antialiased and shaded glyphs without converting
 // a differently hued accent (for example, a red swoosh) into white.
 const chroma=p=>{const mean=(p[0]+p[1]+p[2])/3;return p.map(v=>v-mean);};
 const dominantChroma=chroma(primary);
 const dominantLength=Math.hypot(...dominantChroma);
 const sameColorFamily=p=>{
  if(distance(p,primary)<85)return true;
  const v=chroma(p),length=Math.hypot(...v);
  if(length<12||dominantLength<12)return false;
  const similarity=v.reduce((sum,c,i)=>sum+c*dominantChroma[i],0)/(length*dominantLength);
  return similarity>0.88;
 };
 for(let i=0;i<data.length;i+=4){
  const p=[data[i],data[i+1],data[i+2]],alpha=data[i+3]/255;
  const isLetter=alpha>0&&sameColorFamily(p);
  const isBackground=!transparent&&distance(p,background)<55;
  for(let c=0;c<3;c++){
   const color=isLetter?targetLetter[c]:isBackground?targetBackground[c]:p[c];
   // Preserve soft alpha only at the boundary of the detected color family.
   const coverage=isLetter?Math.min(1,alpha*8):alpha;
   data[i+c]=Math.round(color*coverage+targetBackground[c]*(1-coverage));
  }
  data[i+3]=255;
 }
 ctx.putImageData(pixels,0,0);
 return {image:canvas,background:(primary[0]<<16)|(primary[1]<<8)|primary[2]};
}

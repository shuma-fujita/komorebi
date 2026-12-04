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

// One source for extracting a foreground layer independently of its background.
// PNG/WebP/JPEG use the same alpha/matte logic; original SVG stays untouched when
// there is no conversion. A complex opaque edge safely falls back to the original.
export function separateLogoLayer(original,painted,backgroundRGB){
 const w=painted.width||painted.naturalWidth,h=painted.height||painted.naturalHeight;
 if(!w||!h)return null;
 const originalCanvas=document.createElement('canvas'),layer=document.createElement('canvas');
 originalCanvas.width=layer.width=w;originalCanvas.height=layer.height=h;
 const originalCtx=originalCanvas.getContext('2d',{willReadFrequently:true});
 const layerCtx=layer.getContext('2d',{willReadFrequently:true});
 if(!originalCtx||!layerCtx)return null;
 originalCtx.drawImage(original,0,0,w,h);
 layerCtx.drawImage(painted,0,0,w,h);
 const originalData=originalCtx.getImageData(0,0,w,h).data;
 const layerImage=layerCtx.getImageData(0,0,w,h),data=layerImage.data;
 const corners=[0,w-1,w*(h-1),w*h-1].map(index=>[...originalData.slice(index*4,index*4+4)]);
 const transparent=corners.every(pixel=>pixel[3]<32);
 const flatOpaque=corners.every(pixel=>pixel[3]>248&&
  Math.max(...[0,1,2].map(c=>Math.abs(pixel[c]-corners[0][c])))<=8);
 // A transparent source already is a lossless logo-only layer when unmodified.
 if(original===painted&&transparent)return original;
 // A complex opaque edge isn't safely removable without inspecting its SVG.
 if(!transparent&&!flatOpaque)return null;
 const matte=backgroundRGB==null?
  (corners[0][0]<<16)|(corners[0][1]<<8)|corners[0][2]:backgroundRGB;
 const bg=[(matte>>16)&255,(matte>>8)&255,matte&255];
 // A full-width opaque background may contain multiple horizontal color bands.
 // Compare the original left/right edges, then use the corresponding transformed
 // row edge color as the matte. This removes reverse-only rectangular stripes
 // without erasing differently colored lettering or using brand-specific rules.
 const rowMattes=new Array(h).fill(null);
 if(!transparent&&original!==painted&&w>=6){
  const near=(dataA,i,dataB,j,tolerance)=>[0,1,2].every(c=>
   Math.abs(dataA[i+c]-dataB[j+c])<=tolerance);
  for(let y=0;y<h;y++){
   const left=y*w*4,right=(y*w+w-1)*4;
   if(originalData[left+3]<248||originalData[right+3]<248||
      !near(originalData,left,originalData,right,8)||
      !near(data,left,data,right,8))continue;
   // The edge color must cover a meaningful part of the row, not merely
   // match two coincidental points of a detailed illustration.
   let backgroundSamples=0,samples=0;
   const step=Math.max(1,Math.floor(w/32));
   for(let x=0;x<w;x+=step){
    const index=(y*w+x)*4;
    samples++;
    if(originalData[index+3]>=248&&near(originalData,index,originalData,left,12))
     backgroundSamples++;
   }
   if(backgroundSamples/samples<0.4)continue;
   rowMattes[y]=[data[left],data[left+1],data[left+2]];
  }
 }
 for(let y=0;y<h;y++){
  const rowBg=rowMattes[y]||bg;
  for(let x=0;x<w;x++){
   const i=(y*w+x)*4;
   let alpha;
   if(transparent){
    // Retain original anti-aliased coverage instead of threshold-cutting text.
    alpha=originalData[i+3]/255;
   }else{
    const difference=Math.max(...[0,1,2].map(c=>Math.abs(data[i+c]-rowBg[c])));
    alpha=difference<=2?0:Math.min(1,difference/32);
   }
   if(alpha<=0){
    data[i]=data[i+1]=data[i+2]=data[i+3]=0;
    continue;
   }
   if(alpha<1){
    // The legacy reverse is precomposited. Unmatte to avoid edge halos.
    for(let c=0;c<3;c++)
     data[i+c]=Math.max(0,Math.min(255,Math.round((data[i+c]-rowBg[c]*(1-alpha))/alpha)));
   }
   data[i+3]=Math.round(alpha*255);
  }
 }
 layerCtx.putImageData(layerImage,0,0);
 return layer;
}

export function prepareLogoDisplay(image,{reverse='none',background='auto'}={}){
 const manual=typeof background==='string'&&/^#[0-9a-f]{6}$/i.test(background)
  ?Number.parseInt(background.slice(1),16):null;
 const result=reverse==='full'?reverseCommonsColors(image):null;
 const converted=result?.image??image;
 const inferred=result?.background??null;
 // Keep unchanged images untouched (including SVG vectors) without a manual background.
 if(!result&&manual===null)return {image,background:null,separated:false};
 let layer=null;
 try{layer=separateLogoLayer(image,converted,result?result.background:null)}
 catch{/* Inaccessible pixel data: retain usable original or reverse result. */}
 return {image:layer||converted,background:manual??inferred,separated:Boolean(layer)};
}

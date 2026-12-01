 const familymartPalette={};
 const ministopPalette={};
 export function getMinistopFacadePalette(){return {...ministopPalette};}
 // Match fascia colors to dominant opaque colors in the Commons logo.
 export function sampleMinistopPalette(image){
  try{
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
   ctx.drawImage(image,0,0);
   const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   const blueCounts=new Map();
   for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
    if(a<220)continue;
    if(!(b>90&&b>r*1.35&&b>g*1.15))continue;
    // Preserve the exact image RGB instead of rounding to 5-bit channels.
    const color=(r<<16)|(g<<8)|b;
    blueCounts.set(color,(blueCounts.get(color)||0)+1);
   }
   const best=[...blueCounts].sort((a,b)=>b[1]-a[1])[0];
   if(best)ministopPalette.blue=best[0];
  }catch{/* No guessed palette: omit custom fascia until sampled. */}
 }
 const sevenElevenPalette={};
 export function getSevenElevenFacadePalette(){return {...sevenElevenPalette};}
 // Select the dominant solid RGB in each logo-color family. Quantized groups
 // prevent antialiased edge pixels from outweighing the flat logo interiors.
 export function sampleSevenElevenPalette(image){
  try{
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
   ctx.drawImage(image,0,0);
   const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   const bins={orange:new Map(),green:new Map(),red:new Map()};
   for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];if(a<250)continue;
    const category=r>160&&g>65&&g<r*.82&&b<g*.78?'orange':
     g>55&&g>r*1.3&&g>b*1.15?'green':
     r>95&&r>g*1.5&&r>b*1.25?'red':null;
    if(!category)continue;
    const key=((r>>3)<<10)|((g>>3)<<5)|(b>>3);
    const group=bins[category].get(key)??{count:0,colors:new Map()};
    const rgb=(r<<16)|(g<<8)|b;
    group.count++;
    group.colors.set(rgb,(group.colors.get(rgb)??0)+1);
    bins[category].set(key,group);
   }
   for(const name of ['orange','green','red']){
    const dominant=[...bins[name].values()].sort((a,b)=>b.count-a.count)[0];
    const exact=dominant&&[...dominant.colors].sort((a,b)=>b[1]-a[1])[0];
    if(exact)sevenElevenPalette[name]=exact[0];
   }
  }catch{/* No guessed palette: omit custom fascia until sampled. */}
 }
 export function getFamilymartFacadePalette(){return {...familymartPalette};}
 // Sample the original Commons pixels, not guessed CSS colors.
 export function sampleFamilymartPalette(image){
  try{
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
   ctx.drawImage(image,0,0);
   const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   const bins={green:new Map(),blue:new Map()};
   for(let i=0;i<data.length;i+=4){
    const [r,g,b,a]=data.slice(i,i+4);if(a<220)continue;
    const category=g>r*1.22&&g>b*.92?'green':b>r*1.35&&b>g*1.10?'blue':null;
    if(!category)continue;
    const color=(r<<16)|(g<<8)|b;
    bins[category].set(color,(bins[category].get(color)||0)+1);
   }
   for(const name of ['green','blue']){
    const best=[...bins[name]].sort((a,b)=>b[1]-a[1])[0];
    if(best)familymartPalette[name]=best[0];
   }
  }catch{/* No guessed palette: omit custom fascia until sampled. */}
 }


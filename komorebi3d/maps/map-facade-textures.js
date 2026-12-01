// Application-owned UV facade renderer for the pinned Komorebi Engine.
// Opaque solid wall bands and PNG logo inlays share one facade plane.
// Keep the fixed Engine mesh contract unchanged.
import {loadWikidataLogo,reportWikidataLogoStage} from './wikidata-logo.js?v=commons-edge-v1-20261128';
// Commons-only brands have null PNG URLs; existing brands retain local PNG fallbacks.
const WIKIDATA_BRANDS=Object.freeze({});
// Optional per-brand sign background; other Commons logos keep automatic sampling.
const WIKIDATA_SIGN_OVERRIDES=Object.freeze({
 Q1191685:{customFacade:true}, // FamilyMart
 Q6137375:{customFacade:true}, // Sukiya
 Q259340:{customFacade:true}, // Seven-Eleven
 Q1038929:{customFacade:true}, // MINISTOP
 Q848773:{background:0xffdd4d}, // Matsuya
 Q11294597:{background:0x8e1439}, // Caffe Veloce
 Q11302679:{background:0x422212}, // Komeda Coffee
 Q2660418:{'reverse-bottom':true}, // SMBC
 Q4674469:{reverse:true}, // Acom
 Q244457:{reverse:true}, // Subway
 Q893011:{background:0xee7a00}, // Book Off
 Q2882956:{reverse:true}, // Mizuho Bank
 Q1065819:{reverse:true}, // Mister Donut
 Q524757:{reverse:true}, // KFC
 Q307110:{reverse:true} // au
});
export const hasCustomWikidataFacade=id=>WIKIDATA_SIGN_OVERRIDES[id]?.customFacade===true;
// File-specific Commons fixes; other logos bypass pixel cleanup entirely.
const LOGO_FILE_CLEANUPS=Object.freeze({
 // Komeda's Coffee Shop logo.svg固有の白・薄ピンク系ノイズを透明化する
 "Komeda's Coffee Shop logo.svg":cleanupKomedaLogo
});
function cleanupKomedaLogo(image){
 const canvas=document.createElement('canvas');
 canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
 const ctx=canvas.getContext('2d',{willReadFrequently:true});
 if(!ctx)return image;
 ctx.drawImage(image,0,0);
 const pixels=ctx.getImageData(0,0,canvas.width,canvas.height);
 const data=pixels.data;
 for(let i=0;i<data.length;i+=4){
  const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
  if(a>0&&r>=220&&g>=145&&b>=105&&g>b&&g-b<=90)data[i+3]=0;
 }
 ctx.putImageData(pixels,0,0);
 return canvas;
}
// Reverse only the lettering below the transparent gap; retain the upper logo.
function reverseBottomCommonsColors(image){
 const w=image.naturalWidth,h=image.naturalHeight;
 const source=document.createElement('canvas');source.width=w;source.height=h;
 const sc=source.getContext('2d',{willReadFrequently:true});if(!sc)return null;
 sc.drawImage(image,0,0);const pixels=sc.getImageData(0,0,w,h).data;
 const groups=new Map();
 for(let y=Math.floor(h*.08);y<Math.floor(h*.42);y+=2)
  for(let x=Math.floor(w*.08);x<Math.floor(w*.92);x+=2){
   const i=(y*w+x)*4;if(pixels[i+3]<240)continue;
   const key=((pixels[i]>>4)<<8)|((pixels[i+1]>>4)<<4)|(pixels[i+2]>>4);
   const g=groups.get(key)||{n:0,r:0,g:0,b:0};
   g.n++;g.r+=pixels[i];g.g+=pixels[i+1];g.b+=pixels[i+2];groups.set(key,g);
  }
 const top=[...groups.values()].sort((a,b)=>b.n-a.n)[0];
 if(!top||top.n<20)return null;
 const color=[top.r,top.g,top.b].map(v=>Math.round(v/top.n));
 const background=(color[0]<<16)|(color[1]<<8)|color[2];
 const rowCounts=new Array(h).fill(0);
 for(let y=0;y<h;y++)for(let x=0;x<w;x++)if(pixels[(y*w+x)*4+3]>80)rowCounts[y]++;
 const threshold=Math.max(2,w*.015);
 const active=rowCounts.map((n,y)=>n>threshold?y:-1).filter(y=>y>=0);
 if(!active.length)return null;
 let split=-1,longest=0,run=0,start=0;
 for(let y=active[0];y<=active[active.length-1];y++){
  if(rowCounts[y]<=threshold){if(!run)start=y;run++;}
  else{if(run>longest){longest=run;split=start+Math.floor(run/2);}run=0;}
 }
 if(longest<Math.max(3,h*.015)||split<0||split>h*.85)return null;
 const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
 const ctx=canvas.getContext('2d');if(!ctx)return null;
 const cssColor='#'+background.toString(16).padStart(6,'0');
 ctx.fillStyle=cssColor;ctx.fillRect(0,0,w,h);
 ctx.drawImage(image,0,0);
 const lower=sc.getImageData(0,0,w,h);
 for(let y=split+1;y<h;y++)for(let x=0;x<w;x++){
  const i=(y*w+x)*4;if(lower.data[i+3]===0)continue;
  lower.data[i]=255;lower.data[i+1]=255;lower.data[i+2]=255;
 }
 const lettering=document.createElement('canvas');lettering.width=w;lettering.height=h;
 const lc=lettering.getContext('2d');if(!lc)return null;
 lc.putImageData(lower,0,0);
 ctx.fillStyle=cssColor;ctx.fillRect(0,split+1,w,h-split-1);
 ctx.drawImage(lettering,0,0);
 return {image:canvas,background};
}
// Swap the dominant lettering and background colors while preserving accents.
function reverseCommonsColors(image){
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
const dynamicWikidataIds=new Map();
export function registerWikidataFacade(id){
 if(!/^Q[1-9]\d*$/.test(id))throw Error('Invalid Wikidata logo id');
 const texture='wikidata:'+id;
 dynamicWikidataIds.set(texture,id);
 return texture;
}
const wikidataForTexture=name=>WIKIDATA_BRANDS[name]??dynamicWikidataIds.get(name)??(/^wikidata:Q[1-9]\d*$/.test(name)?name.slice(9):null);
const hasFacadeTexture=name=>Object.hasOwn(TEXTURE_URLS,name)||dynamicWikidataIds.has(name);
// The local-PNG registry is also the single source of truth for name-only fallback.
// Removing a PNG URL automatically disables that fallback for the brand.
const TEXTURE_URLS=Object.freeze({
 nitori:null,
 yamadaDenki:null,
 komeda:null,
 mizuhoBank:null,
 acom:null,
 matsumotoKiyoshi:new URL('../assets/textures/brands/matsumoto-kiyoshi.png?v=matsumoto-kiyoshi-v1-20261127',import.meta.url).href,
 manekineko:new URL('../assets/textures/brands/manekineko.png?v=manekineko-v1-20261126',import.meta.url).href,
 mosBurger:new URL('../assets/textures/brands/mos-burger-trimmed.png?v=mos-burger-v1-20261125',import.meta.url).href,
 daikokuya:new URL('../assets/textures/brands/daikokuya.png?v=doutor-daikokuya-v1-20261124',import.meta.url).href,
 doutor:new URL('../assets/textures/brands/doutor.png?v=doutor-padding-v2-20261124',import.meta.url).href,
 welcia:new URL('../assets/textures/brands/welcia.png?v=welcia-png-v1-20261124',import.meta.url).href,
 rakutenMobile:new URL('../assets/textures/brands/rakuten-mobile.png?v=rakuten-crop-png-v1-20261123',import.meta.url).href,
 hidakaya:new URL('../assets/textures/brands/hidakaya.png?v=brand-png-20261123',import.meta.url).href,
 tonkatsuTonichi:new URL('../assets/textures/brands/tonkatsu-tonichi.png?v=brand-png-20261123',import.meta.url).href,
 torikizoku:new URL('../assets/textures/brands/torikizoku.png',import.meta.url).href,
 bamiyan:new URL('../assets/textures/brands/bamiyan.png',import.meta.url).href,
 kaikatsu:new URL('../assets/textures/brands/kaikatsu.png',import.meta.url).href,
 isomaru:new URL('../assets/textures/brands/isomaru.png?v=brand-png-20261123',import.meta.url).href,
 hoshino:new URL('../assets/textures/brands/hoshino.png?v=brand-png-20261123',import.meta.url).href
});
export const hasLocalFacadePng=brandId=>Boolean(TEXTURE_URLS[brandId]);

 // The map builder is synchronous; decode PNG dimensions before it starts.
 // The registry is shared with both texture renderers, including previews.
 // Preserve previously verified Commons dimensions when a metadata request times out.
 // The first paint must never silently revert a wide wordmark to a square UV.
 const COMMONS_ASPECT_FALLBACKS=Object.freeze({
  'wikidata:Q1191685':592/86
 });
 const imageAspectRatios=new Map(Object.entries(COMMONS_ASPECT_FALLBACKS));
 const familymartPalette={};
 const ministopPalette={};
 export function getMinistopFacadePalette(){return {...ministopPalette};}
 // Match fascia colors to dominant opaque colors in the Commons logo.
 function sampleMinistopPalette(image){
  try{
   const canvas=document.createElement('canvas');canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
   const ctx=canvas.getContext('2d',{willReadFrequently:true});if(!ctx)return;
   ctx.drawImage(image,0,0);
   const data=ctx.getImageData(0,0,canvas.width,canvas.height).data;
   const bins={yellow:new Map(),blue:new Map(),white:new Map()};
   for(let i=0;i<data.length;i+=4){
    const r=data[i],g=data[i+1],b=data[i+2],a=data[i+3];
    if(a<220)continue;
    const category=r>135&&g>105&&b<Math.min(r,g)*.72?'yellow':
     b>90&&b>r*1.35&&b>g*1.15?'blue':
     Math.min(r,g,b)>205&&Math.max(r,g,b)-Math.min(r,g,b)<30?'white':null;
    if(!category)continue;
    // Preserve the exact image RGB instead of rounding to 5-bit channels.
    const color=(r<<16)|(g<<8)|b;
    bins[category].set(color,(bins[category].get(color)||0)+1);
   }
   for(const name of ['yellow','blue','white']){
    const best=[...bins[name]].sort((a,b)=>b[1]-a[1])[0];
    if(best)ministopPalette[name]=best[0];
   }
  }catch{/* No guessed palette: omit custom fascia until sampled. */}
 }
 const sevenElevenPalette={};
 export function getSevenElevenFacadePalette(){return {...sevenElevenPalette};}
 // Select the dominant solid RGB in each logo-color family. Quantized groups
 // prevent antialiased edge pixels from outweighing the flat logo interiors.
 function sampleSevenElevenPalette(image){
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
 function sampleFamilymartPalette(image){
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

 let metadataPending=null;
 export function getFacadeImageAspectRatio(texture,fallback=1){
  return imageAspectRatios.get(texture)??fallback;
 }
 export function prepareFacadeImageMetadata(){
  if(typeof Image==='undefined')return Promise.resolve(imageAspectRatios.size);
  if(metadataPending)return metadataPending;
  const pending=[...Object.entries(TEXTURE_URLS),['wikidata:Q1191685',null],['wikidata:Q259340',null],['wikidata:Q1038929',null]].filter(([name])=>!imageAspectRatios.has(name)||Object.hasOwn(COMMONS_ASPECT_FALLBACKS,name));
  metadataPending=Promise.all(pending.map(async([name,url])=>{
   // The geometry is built synchronously after this preparation. For Commons
   // brands, use the *selected* remote logo ratio rather than the square
   // fallback PNG ratio, so wide wordmarks fill the entrance fascia.
   const fallback=()=>!url?Promise.resolve():new Promise(resolve=>{
    const image=new Image();
    const timer=setTimeout(()=>{image.onload=null;image.onerror=null;resolve();},8000);
    image.onload=()=>{
     clearTimeout(timer);
     const w=image.naturalWidth,h=image.naturalHeight;
     if(w>0&&h>0)imageAspectRatios.set(name,w/h);
     resolve();
    };
    image.onerror=()=>{clearTimeout(timer);resolve();};
    image.src=url;
   });
   const id=wikidataForTexture(name);
   if(id){
    try{
     const remote=await Promise.race([
      loadWikidataLogo(id),
      new Promise((_,reject)=>setTimeout(()=>reject(Error('Commons metadata timeout')),8000))
     ]);
     if(remote.naturalWidth>0&&remote.naturalHeight>0){
      if(name==='wikidata:Q1191685')sampleFamilymartPalette(remote);
       if(name==='wikidata:Q259340')sampleSevenElevenPalette(remote);
      if(name==='wikidata:Q1038929')sampleMinistopPalette(remote);
      imageAspectRatios.set(name,remote.naturalWidth/remote.naturalHeight);
      return;
     }
    }catch{/* Keep the bundled PNG aspect when Commons is unavailable. */}
   }
   await fallback();
  })).then(()=>imageAspectRatios.size).finally(()=>{metadataPending=null;});
  return metadataPending;
 }

function perspective(fov,aspect,near,far){
 const f=1/Math.tan(fov/2);
 return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
}
function look(eye,target){
 const normal=a=>{const n=Math.hypot(...a)||1;return a.map(x=>x/n);};
 const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
 const z=normal(eye.map((v,i)=>v-target[i]));
 const x=normal(cross([0,1,0],z)),y=cross(z,x);
 return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,
  -x.reduce((s,v,i)=>s+v*eye[i],0),-y.reduce((s,v,i)=>s+v*eye[i],0),-z.reduce((s,v,i)=>s+v*eye[i],0),1]);
}
function multiply(a,b){
 const out=new Float32Array(16);
 for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)
  out[j*4+i]+=a[k*4+i]*b[j*4+k];
 return out;
}
function compile(gl,type,source){
 const shader=gl.createShader(type);
 gl.shaderSource(shader,source);gl.compileShader(shader);
 if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
  const reason=gl.getShaderInfoLog(shader);gl.deleteShader(shader);
  throw new Error('UV facade shader: '+reason);
 }
 return shader;
}
function programFor(gl){
 const vs=`
 attribute vec3 aPosition;
 attribute vec2 aUV;
 uniform mat4 uViewProjection;
 uniform mat4 uView;
 varying vec2 vUV;
 varying float vFogDepth;
 void main(){
  vUV=aUV;
  gl_Position=uViewProjection*vec4(aPosition,1.0);
  vFogDepth=-(uView*vec4(aPosition,1.0)).z;
 }`;
 const fs=`
 precision mediump float;
 varying vec2 vUV;
 varying float vFogDepth;
 uniform sampler2D uImage;
 uniform vec3 uSolidColor;
 uniform bool uUseImage;
 uniform float uFogStart;
 uniform float uFogEnd;
 void main(){
  vec4 pixel=uUseImage?texture2D(uImage,vUV):vec4(uSolidColor,1.0);
  // An alpha pixel is still an opaque wall, not a hole into the city.
  pixel=vec4(mix(uSolidColor,pixel.rgb,pixel.a),1.0);
  float fog=clamp((vFogDepth-uFogStart)/max(0.001,uFogEnd-uFogStart),0.0,1.0);
  gl_FragColor=vec4(mix(pixel.rgb,vec3(0.75294,0.83922,0.77255),fog),pixel.a);
 }`;
 const vertex=compile(gl,gl.VERTEX_SHADER,vs),fragment=compile(gl,gl.FRAGMENT_SHADER,fs);
 const program=gl.createProgram();
 gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);
 gl.deleteShader(vertex);gl.deleteShader(fragment);
 if(!gl.getProgramParameter(program,gl.LINK_STATUS)){
  const reason=gl.getProgramInfoLog(program);gl.deleteProgram(program);
  throw new Error('UV facade link: '+reason);
 }
 return {program,
  position:gl.getAttribLocation(program,'aPosition'),
  uv:gl.getAttribLocation(program,'aUV'),
  viewProjection:gl.getUniformLocation(program,'uViewProjection'),
  view:gl.getUniformLocation(program,'uView'),
  image:gl.getUniformLocation(program,'uImage'),
  solidColor:gl.getUniformLocation(program,'uSolidColor'),
  useImage:gl.getUniformLocation(program,'uUseImage'),
  fogStart:gl.getUniformLocation(program,'uFogStart'),
  fogEnd:gl.getUniformLocation(program,'uFogEnd')};
}
function isFace(face){
 return hasFacadeTexture(face?.texture)&&Array.isArray(face.positions)&&
  Array.isArray(face.uvs)&&face.positions.length%18===0&&
  face.uvs.length===face.positions.length/3*2&&
  Array.isArray(face.backgroundPositions)&&face.backgroundPositions.length%18===0&&
  face.positions.length+face.backgroundPositions.length>0&&
  Number.isInteger(face.backgroundColor)&&face.backgroundColor>=0&&face.backgroundColor<=0xffffff;
}
// Match the actual uniform area of each brand image, rather than its old
// approximate fallback color. A solid RGB material is used in either case.
// Sample the four outermost corners. Require a majority of matching opaque
// colors; otherwise retain the configured fallback. Explicit legacy sample
// positions remain supported.
export function chooseFacadeCornerColor(pixels,fallback){
 const counts=new Map();
 for(const p of pixels){
  if(p[3]!==255)continue;
  const color=(p[0]<<16)|(p[1]<<8)|p[2];
  counts.set(color,(counts.get(color)||0)+1);
 }
 for(const [color,count] of counts)if(count>=3)return color;
 return fallback;
}
// Find the most common opaque color family along the actual PNG perimeter.
 // Return an actual sampled RGB, not the bucket's approximated color.
 export function chooseFacadeEdgeColor(pixels,fallback){
  const groups=new Map();
  for(const p of pixels){
   if(p[3]!==255)continue;
   const key=(p[0]>>4)*256+(p[1]>>4)*16+(p[2]>>4);
   if(!groups.has(key))groups.set(key,[]);
   groups.get(key).push(p);
  }
  const group=[...groups.values()].sort((a,b)=>b.length-a.length)[0];
  if(!group?.length)return fallback;
  const mean=[0,1,2].map(i=>group.reduce((sum,p)=>sum+p[i],0)/group.length);
  const distance=p=>mean.reduce((sum,m,i)=>sum+(p[i]-m)**2,0);
  const p=group.reduce((best,p)=>distance(p)<distance(best)?p:best);
  return (p[0]<<16)|(p[1]<<8)|p[2];
 }
 function sampledColor(face,resource){
 // A successfully fetched Commons logo defines its own facade background.
 // Never use the bundled PNG's legacy blue when the remote logo has white corners.
 if(face.backgroundSample!=='fixed'&&resource.dynamicReady&&resource.commonsCornerColor!==null&&resource.commonsCornerColor!==undefined)return resource.commonsCornerColor;
 if(!resource.ready||face.backgroundSample==='fixed')return face.backgroundColor;
 const [u,v]=face.backgroundUV||[.04,.04];
 const legacy=u!==.04||v!==.04;
 const edge=face.backgroundSample==='edge';
 const key=edge?'edge:'+face.backgroundColor:legacy?u+','+v:'corners:'+face.backgroundColor;
 if(resource.colors.has(key))return resource.colors.get(key)??face.backgroundColor;
 let color=null;
 try{
  const image=resource.image,w=image.naturalWidth||image.width,h=image.naturalHeight||image.height;
  const canvas=document.createElement('canvas');canvas.width=canvas.height=1;
  const ctx=canvas.getContext('2d',{willReadFrequently:true});
  if(ctx&&w>0&&h>0){
   const read=(x,y)=>{
    ctx.clearRect(0,0,1,1);
    ctx.drawImage(image,x,y,1,1,0,0,1,1);
    return ctx.getImageData(0,0,1,1).data;
   };
   if(edge){
    const pixels=[];
    for(let i=0;i<12;i++){
     const x=Math.round((w-1)*i/11),y=Math.round((h-1)*i/11);
     pixels.push(read(x,0),read(x,h-1),read(0,y),read(w-1,y));
    }
    color=chooseFacadeEdgeColor(pixels,face.backgroundColor);
   }else if(legacy){
    const p=read(Math.min(w-1,Math.max(0,Math.floor(u*w))),Math.min(h-1,Math.max(0,Math.floor((1-v)*h))));
    if(p[3]===255)color=(p[0]<<16)|(p[1]<<8)|p[2];
   }else{
    color=chooseFacadeCornerColor([read(0,0),read(w-1,0),read(0,h-1),read(w-1,h-1)],face.backgroundColor);
   }
  }
 }catch{/* Keep the configured solid fallback when pixel access fails. */}
 resource.colors.set(key,color);
 return color??face.backgroundColor;
}
// One layer per canvas / active Engine renderer; no modifications to pinned Engine.
export function createMapFacadeTextureLayer(renderer){
 const isThree=Boolean(renderer?.THREE);
 const THREE=renderer?.THREE;
 const gl=renderer?.gl;
 if(!isThree&&!gl)throw new Error('Map facade needs a ready A or B renderer');
 let disposed=false;
 const cache=new Map(),resources=new Map(),solidMaterials=new Map();
 let scene=null,shader=null;
 if(isThree){
  scene=new THREE.Scene();
  scene.fog=renderer.scene?.fog??null;
 }else shader=programFor(gl);
 // PNG-free Commons brands use the same texture path with no network-dependent placeholder file.
 // Every brand owns its texture; all geometry and camera operations remain
 // identical across the fixed WebGL1/Three.js rendering backends.
 const ensureResource=(name,url)=>{
  if(resources.has(name))return resources.get(name);
  const resource={name,url,ready:false,failed:false,image:new Image(),texture:null,material:null,colors:new Map()};
  if(isThree){
   const texture=new THREE.Texture();
   texture.colorSpace=THREE.SRGBColorSpace;
   texture.magFilter=THREE.LinearFilter;
   texture.minFilter=THREE.LinearFilter;
   texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
   resource.texture=texture;
   resource.material=new THREE.MeshBasicMaterial({map:texture,side:THREE.DoubleSide,
    transparent:false,depthTest:true,depthWrite:true,toneMapped:false});
   resource.inlayBackground=new THREE.Color(0xffffff);
   resource.material.onBeforeCompile=shader=>{
    shader.uniforms.uInlayBackground={value:resource.inlayBackground};
    shader.fragmentShader='uniform vec3 uInlayBackground;\n'+shader.fragmentShader.replace(
     '#include <map_fragment>',
     '#include <map_fragment>\n diffuseColor.rgb=mix(uInlayBackground,diffuseColor.rgb,diffuseColor.a);\n diffuseColor.a=1.0;');
   };
  }else{
   resource.texture=gl.createTexture();
   if(!resource.texture)throw new Error('UV facade texture allocation failed: '+name);
   // Complete texture even before the image arrives (WebGL1 sampler validation).
   gl.bindTexture(gl.TEXTURE_2D,resource.texture);
   gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
   gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  }
  const image=resource.image;
  image.decoding='async';
  const upload=source=>{
   if(disposed)return false;
   try{
    if(isThree){
     resource.texture.image=source;
     resource.texture.needsUpdate=true;
    }else{
     gl.activeTexture(gl.TEXTURE0);
     gl.bindTexture(gl.TEXTURE_2D,resource.texture);
     gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);
     try{
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
     }finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
     // The store logos are NPOT-compatible in WebGL1: no mipmaps, CLAMP_TO_EDGE.
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
     gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    }
    resource.image=source;resource.colors.clear();resource.ready=true;
    return true;
   }catch(error){resource.failed=true;console.warn('PNG facade upload failed:',name,error);return false;}
  };
  image.onload=()=>{if(!resource.dynamicReady)upload(image);};
  // Mirror the candidate used by Chappy Devkit's Wikidata Logo Lab.
  // Sample the unmodified Commons image; only a broad opaque field can supply
  // a background color. Otherwise use white rather than a logo glyph color.
  const inspectCommonsCorners=remote=>{
   try{
    const w=remote.naturalWidth,h=remote.naturalHeight;
    if(!(w>0&&h>0))return {color:null,transparent:null};
    const canvas=document.createElement('canvas');canvas.width=w;canvas.height=h;
    const ctx=canvas.getContext('2d',{willReadFrequently:true});
    if(!ctx)return {color:null,transparent:null};
    ctx.drawImage(remote,0,0);
    const data=ctx.getImageData(0,0,w,h).data;
    const at=(x,y)=>{
     const i=(y*w+x)*4;
     return [data[i],data[i+1],data[i+2],data[i+3]];
    };
    const corners=[at(0,0),at(w-1,0),at(0,h-1),at(w-1,h-1)];
    const transparent=corners.every(p=>p[3]===0);
    let minX=w,minY=h,maxX=-1,maxY=-1;
    for(let y=0;y<h;y++)for(let x=0;x<w;x++){
     if(data[(y*w+x)*4+3]===0)continue;
     minX=Math.min(minX,x);minY=Math.min(minY,y);
     maxX=Math.max(maxX,x);maxY=Math.max(maxY,y);
    }
    let color=0xffffff;
    if(maxX>=0){
     const bw=maxX-minX+1,bh=maxY-minY+1;
     const edge=[],inside=[];
     for(let i=0;i<64;i++){
      const x=Math.round(minX+(bw-1)*i/63),y=Math.round(minY+(bh-1)*i/63);
      edge.push(at(x,minY),at(x,maxY),at(minX,y),at(maxX,y));
     }
     for(let yi=0;yi<20;yi++)for(let xi=0;xi<20;xi++){
      const x=Math.round(minX+(bw-1)*(xi+.5)/20);
      const y=Math.round(minY+(bh-1)*(yi+.5)/20);
      inside.push(at(x,y));
     }
     const candidate=chooseFacadeEdgeColor(edge,null);
     if(candidate!==null){
      const key=(p)=>(p[0]>>4)*256+(p[1]>>4)*16+(p[2]>>4);
      const target=key([(candidate>>16)&255,(candidate>>8)&255,candidate&255]);
      const share=pixels=>pixels.filter(p=>p[3]===255&&key(p)===target).length/pixels.length;
      if(share(edge)>=.45&&share(inside)>=.35)color=candidate;
     }
    }
    return {color,transparent};
   }catch(error){
    return {color:null,transparent:null};
   }
  };
  const wikidataId=wikidataForTexture(name);
  if(wikidataId)resource.activate=()=>{
   const backend=isThree?'B':'A';
   if(resource.activated)return;
   reportWikidataLogoStage(wikidataId,backend,'loading');
   resource.activated=true;
   loadWikidataLogo(wikidataId).then(remote=>{
    if(disposed){reportWikidataLogoStage(wikidataId,backend,'cancelled');return;}
    // Contain the remote logo in the existing sign rectangle, preserving aspect
    // without rebuilding the map or changing the shared facade wall selection.
    const width=image.naturalWidth||512,height=image.naturalHeight||512;
    const canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
    const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
    // Fit the visible logo rather than transparent margins. If pixel reading
    // is blocked or the image is fully transparent, retain the original fit.
    let sx=0,sy=0,sw=remote.naturalWidth,sh=remote.naturalHeight;
    let cropStatus='未検出';
    try{
     const probe=document.createElement('canvas');
     probe.width=sw;probe.height=sh;
     const probeCtx=probe.getContext('2d',{willReadFrequently:true});
     if(probeCtx){
      probeCtx.drawImage(remote,0,0);
      const rgba=probeCtx.getImageData(0,0,sw,sh).data;
      let left=sw,top=sh,right=-1,bottom=-1;
      for(let y=0;y<sh;y++)for(let x=0;x<sw;x++){
       if(rgba[(y*sw+x)*4+3]<=8)continue;
       if(x<left)left=x;if(x>right)right=x;
       if(y<top)top=y;if(y>bottom)bottom=y;
      }
      if(right>=left&&bottom>=top){
       sx=left;sy=top;sw=right-left+1;sh=bottom-top+1;
       cropStatus='検出成功';
      }else cropStatus='不透明画素なし';
     }
    }catch(error){cropStatus='画素取得失敗: '+(error?.name||'Error');}
    // The UV rectangle already has the Commons aspect when metadata prepared
    // successfully. Fill the square texture in that case: UV geometry restores
    // the original proportions. Otherwise preserve the old contain fallback.
    const remoteAspect=remote.naturalWidth/remote.naturalHeight;
    if(name.startsWith('wikidata:'))imageAspectRatios.set(name,remoteAspect);
    const actualAspect=resource.geometryAspect??(name.startsWith('wikidata:')?remoteAspect:null);
    const geometryMatchesCommons=Number.isFinite(actualAspect)&&actualAspect>0&&
     Math.abs(actualAspect/remoteAspect-1)<.01;
    const scale=Math.min(width/sw,height/sh);
    // Preserve baked-in margins on background-bearing logos. Unknown corners retain the previous padding.
    // Keep the existing contain fallback when the actual UV ratio differs.
    const corners=inspectCommonsCorners(remote);
    const padding=geometryMatchesCommons&&corners.transparent!==false ? .2 : 0;
    const w=geometryMatchesCommons?width*(1-2*padding):sw*scale;
    const h=geometryMatchesCommons?height*(1-2*padding):sh*scale;
    const signOverride=WIKIDATA_SIGN_OVERRIDES[wikidataId];
    const reverse=signOverride?.reverse?reverseCommonsColors(remote):null;
    const reverseBottom=signOverride?.['reverse-bottom']?reverseBottomCommonsColors(remote):null;
    const cleanup=Object.hasOwn(LOGO_FILE_CLEANUPS,remote.commonsFilename)
     ?LOGO_FILE_CLEANUPS[remote.commonsFilename]:null;
    let logoSource=reverseBottom?.image??reverse?.image??remote;
    if(cleanup){
     try{logoSource=cleanup(remote);}catch(error){console.warn('Commons logo cleanup failed:',remote.commonsFilename,error);}
    }
    ctx.drawImage(logoSource,sx,sy,sw,sh,(width-w)/2,(height-h)/2,w,h);
    if(upload(canvas)){
     resource.commonsCornerColor=signOverride?.background??reverseBottom?.background??reverse?.background??corners.color;
     reportWikidataLogoStage(wikidataId,'adoptedColor','success',resource.commonsCornerColor===null?'判定不可（従来色）':'#'+resource.commonsCornerColor.toString(16).padStart(6,'0'));
     resource.dynamicReady=true;
     reportWikidataLogoStage(wikidataId,backend,'success');
    }
    else throw Error('Texture upload did not complete');
   }).catch(error=>{
    reportWikidataLogoStage(wikidataId,backend,disposed?'cancelled':'failed',error?.message||error);
    console.warn('Wikidata logo fallback:',error);
   });
  };
  image.onerror=()=>{
   if(!disposed&&url){resource.failed=true;console.warn('PNG facade not found:',url);}
  };
  resources.set(name,resource);
  if(url)image.src=url;
  return resource;
 };
 for(const [name,url] of Object.entries(TEXTURE_URLS))ensureResource(name,url);
 function solidMaterial(color){
  if(!solidMaterials.has(color))solidMaterials.set(color,new THREE.MeshBasicMaterial({
   color,side:THREE.DoubleSide,transparent:false,depthTest:true,depthWrite:true,toneMapped:false}));
  return solidMaterials.get(color);
 }
 function geometryPart(positions,uvs,material){
  if(!positions.length)return null;
  if(isThree){
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
   if(uvs)geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
   const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh);
   return {mesh,geometry};
  }
  const position=gl.createBuffer(),uv=uvs?gl.createBuffer():null;
  if(!position||(uvs&&!uv))throw new Error('UV facade buffer allocation failed');
  gl.bindBuffer(gl.ARRAY_BUFFER,position);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(positions),gl.STATIC_DRAW);
  if(uv){
   gl.bindBuffer(gl.ARRAY_BUFFER,uv);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uvs),gl.STATIC_DRAW);
  }
  return {position,uv,count:positions.length/3};
 }
 function geometryFor(face){
  if(cache.has(face))return cache.get(face);
  const fallback=isThree?solidMaterial(face.backgroundColor):null;
  const entry={wall:geometryPart(face.backgroundPositions,null,fallback),
   logo:geometryPart(face.positions,face.uvs,fallback),
   bands:(face.colorBands||[]).map(b=>({color:b.color,part:geometryPart(b.positions,null,isThree?solidMaterial(b.color):null)}))};
  cache.set(face,entry);return entry;
 }
 function forget(face,entry){
  for(const part of [entry.wall,entry.logo,...entry.bands.map(b=>b.part)]){
   if(!part)continue;
   if(isThree){scene.remove(part.mesh);part.geometry.dispose();}
   else{gl.deleteBuffer(part.position);if(part.uv)gl.deleteBuffer(part.uv);}
  }
  cache.delete(face);
 }
 return {
  get state(){return disposed?'disposed':
   [...resources.values()].some(r=>r.ready)?'ready':
   [...resources.values()].some(r=>r.failed)?'failed':'loading';},
  // Start remote work without rendering placeholder geometry. A fully uploaded
  // image is required before replacing an ordinary building wall.
  preloadGeneric(id){
   if(disposed)return false;
   const name=registerWikidataFacade(id);
   const resource=ensureResource(name,null);
   resource.activate?.();
   return Boolean(resource.ready&&resource.dynamicReady);
  },
  render(faces,camera){
   if(disposed)return;
   const all=Array.isArray(faces)?faces.filter(isFace):[];
   for(const face of all)if(!resources.has(face.texture))ensureResource(face.texture,null);
   const current=new Set(all);
   for(const [face,entry] of cache)if(!current.has(face))forget(face,entry);
   const valid=all;
   // Collect the ratios of actual UV faces before activating any image load.
   // A mismatch (or missing ratio) always disables stretched full-canvas fill.
   const geometryAspects=new Map();
   for(const face of valid){
    const aspect=face.logoAspectRatio;
    const previous=geometryAspects.get(face.texture);
    geometryAspects.set(face.texture,
     Number.isFinite(aspect)&&aspect>0&&(previous===undefined||previous!==null&&Math.abs(previous/aspect-1)<.01)
      ?aspect:null);
   }
   for(const [name,aspect] of geometryAspects){
    const resource=resources.get(name);
    if(resource&&!resource.activated)resource.geometryAspect=aspect;
   }
   for(const face of valid){
    const resource=resources.get(face.texture);
    resource?.activate?.();geometryFor(face);
   }
   if(!valid.length)return;
   if(isThree){
    for(const face of valid){
     const entry=cache.get(face),resource=resources.get(face.texture);
     const color=sampledColor(face,resource),solid=solidMaterial(color);
     resource.inlayBackground.setHex(color);
     if(entry.wall)entry.wall.mesh.material=solid;
     if(entry.logo)entry.logo.mesh.material=resource.ready?resource.material:solid;
     for(const band of entry.bands)if(band.part)band.part.mesh.material=solidMaterial(band.color);
    }
    const webgl=renderer.renderer;
    const autoClear=webgl.autoClear;
    webgl.autoClear=false;
    try{webgl.render(scene,renderer.camera);}
    finally{webgl.autoClear=autoClear;}
   }else{
    const {eye,target,fovDegrees,near,far}=camera;
    const aspect=gl.drawingBufferWidth/Math.max(1,gl.drawingBufferHeight);
    const view=look(eye,target);
    const vp=multiply(perspective(fovDegrees*Math.PI/180,aspect,near,far),view);
    gl.useProgram(shader.program);
    gl.uniformMatrix4fv(shader.viewProjection,false,vp);
    gl.uniformMatrix4fv(shader.view,false,view);
    gl.uniform1f(shader.fogStart,1000);
    gl.uniform1f(shader.fogEnd,2200);
    gl.activeTexture(gl.TEXTURE0);
    gl.uniform1i(shader.image,0);
    gl.depthMask(true);
    gl.enable(gl.DEPTH_TEST);
    for(const face of valid){
     const entry=cache.get(face),resource=resources.get(face.texture),color=sampledColor(face,resource);
     gl.uniform3f(shader.solidColor,(color>>16&255)/255,(color>>8&255)/255,(color&255)/255);
     gl.bindTexture(gl.TEXTURE_2D,resource.texture);
     for(const [part,image,bandColor] of [[entry.wall,false,null],[entry.logo,resource.ready,null],...entry.bands.map(b=>[b.part,false,b.color])]){
      const rgb=bandColor===null?color:bandColor;
      gl.uniform3f(shader.solidColor,(rgb>>16&255)/255,(rgb>>8&255)/255,(rgb&255)/255);
      if(!part)continue;
      gl.uniform1i(shader.useImage,image?1:0);
      gl.bindBuffer(gl.ARRAY_BUFFER,part.position);
      gl.enableVertexAttribArray(shader.position);
      gl.vertexAttribPointer(shader.position,3,gl.FLOAT,false,0,0);
      if(part.uv){
       gl.bindBuffer(gl.ARRAY_BUFFER,part.uv);
       gl.enableVertexAttribArray(shader.uv);
       gl.vertexAttribPointer(shader.uv,2,gl.FLOAT,false,0,0);
      }else{
       gl.disableVertexAttribArray(shader.uv);gl.vertexAttrib2f(shader.uv,0,0);
      }
      gl.drawArrays(gl.TRIANGLES,0,part.count);
     }
    }
   }
  },
  dispose(){
   if(disposed)return;
   disposed=true;
   for(const res of resources.values()){
    res.image.onload=null;res.image.onerror=null;
   }
   for(const [face,entry] of cache)forget(face,entry);
   for(const res of resources.values()){
    if(isThree){res.material.dispose();res.texture.dispose();}
    else gl.deleteTexture(res.texture);
   }
   resources.clear();
   for(const material of solidMaterials.values())material.dispose();
   solidMaterials.clear();
   if(!isThree)gl.deleteProgram(shader.program);
  }
 };
}

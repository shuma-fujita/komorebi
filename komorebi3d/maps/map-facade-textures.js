import {measureStartup} from './startup-profile.js?v=registry-batch-20261207';
// Application-owned UV facade renderer for the pinned Komorebi Engine.
// Opaque solid wall bands and PNG logo inlays share one facade plane.
// Keep the fixed Engine mesh contract unchanged.
import {loadWikidataLogo,reportWikidataLogoStage} from './wikidata-logo.js?v=commons-edge-v1-20261128';
import {registryLogoForId,loadRegistryLogoImage} from './logo-registry-source.js?v=logo-reversed-bool-v2-20261205';
import {reverseCommonsColors,prepareRemoteLogoDisplay} from './logo-color-reverse.js?v=startup-direct-20261207';
import {WIKIDATA_SIGN_OVERRIDES} from '../objects/buildings/logos/wikidata-sign-config.js?v=logo-reversed-bool-v2-20261205';
// Commons-only brands have null PNG URLs; existing brands retain local PNG fallbacks.
// Optional per-brand sign background; other Commons logos keep automatic sampling.
const dynamicWikidataIds=new Map(),dynamicRegistryIds=new Map();
export function registerWikidataFacade(id){
 if(!/^Q[1-9]\d*$/.test(id))throw Error('Invalid Wikidata logo id');
 const texture='wikidata:'+id;
 dynamicWikidataIds.set(texture,id);
 return texture;
}
export function registerRegistryFacade(id){
 if(!registryLogoForId(id))throw Error('Invalid or unavailable Registry logo: '+id);
 dynamicRegistryIds.set(id,id);
 return id;
}
const registryForTexture=name=>dynamicRegistryIds.get(name)??(registryLogoForId(name)?.id||null);
const wikidataForTexture=name=>dynamicWikidataIds.get(name)??(/^wikidata:Q[1-9]\d*$/.test(name)?name.slice(9):null);
const hasFacadeTexture=name=>Object.hasOwn(TEXTURE_URLS,name)||dynamicWikidataIds.has(name)||dynamicRegistryIds.has(name);
// The local-PNG registry is also the single source of truth for name-only fallback.
// Removing a PNG URL automatically disables that fallback for the brand.
const TEXTURE_URLS=Object.freeze({
 nitori:null,
 yamadaDenki:null,
 komeda:null,
 acom:null,
 matsumotoKiyoshi:new URL('../assets/textures/brands/matsumoto-kiyoshi.png?v=matsumoto-kiyoshi-v1-20261127',import.meta.url).href,
 mosBurger:new URL('../assets/textures/brands/mos-burger-trimmed.png?v=mos-burger-v1-20261125',import.meta.url).href,
 daikokuya:new URL('../assets/textures/brands/daikokuya.png?v=doutor-daikokuya-v1-20261124',import.meta.url).href,
 doutor:new URL('../assets/textures/brands/doutor.png?v=doutor-padding-v2-20261124',import.meta.url).href,
 welcia:new URL('../assets/textures/brands/welcia.png?v=welcia-png-v1-20261124',import.meta.url).href,
 tonkatsuTonichi:new URL('../assets/textures/brands/tonkatsu-tonichi.png?v=brand-png-20261123',import.meta.url).href,
 bamiyan:new URL('../assets/textures/brands/bamiyan.png',import.meta.url).href,
 kaikatsu:new URL('../assets/textures/brands/kaikatsu.png',import.meta.url).href,
 isomaru:new URL('../assets/textures/brands/isomaru.png?v=brand-png-20261123',import.meta.url).href,
 hoshino:new URL('../assets/textures/brands/hoshino.png?v=brand-png-20261123',import.meta.url).href
});
export const hasLocalFacadePng=brandId=>Boolean(TEXTURE_URLS[brandId]);

 // Local PNG brands still need dimensions before synchronous geometry creation.
 // Wikidata/QID facades are built only after their Commons image has loaded.
 const imageAspectRatios=new Map();
 let metadataPending=null;
 export function getFacadeImageAspectRatio(texture,fallback=1){
  return imageAspectRatios.get(texture)??fallback;
 }
 // A rectangular source is stored in a square UV texture. The physical sign
 // stretches that texture by facadeAspect, so compensate in the destination
 // rectangle: its physical width/height must equal the cropped source ratio.
 export function fitFacadeLogoImage(canvasWidth,canvasHeight,sourceWidth,sourceHeight,facadeAspect,padding=0){
  if(![canvasWidth,canvasHeight,sourceWidth,sourceHeight,facadeAspect].every(
   v=>Number.isFinite(v)&&v>0)||!Number.isFinite(padding)||padding<0||padding>=.5)
   return null;
  const maxWidth=canvasWidth*(1-2*padding),maxHeight=canvasHeight*(1-2*padding);
  const uvRatio=(sourceWidth/sourceHeight)/facadeAspect;
  const width=Math.min(maxWidth,maxHeight*uvRatio),height=width/uvRatio;
  return {x:(canvasWidth-width)/2,y:(canvasHeight-height)/2,width,height};
 }
 export function prepareFacadeImageMetadata(){
  if(typeof Image==='undefined')return Promise.resolve(imageAspectRatios.size);
  if(metadataPending)return metadataPending;
  const pending=Object.entries(TEXTURE_URLS).filter(([name,url])=>url&&!imageAspectRatios.has(name));
  metadataPending=Promise.all(pending.map(([name,url])=>new Promise(resolve=>{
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
  }))).then(()=>imageAspectRatios.size).finally(()=>{metadataPending=null;});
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
// Flat triangle normals are prepared once with the facade buffers.
export function facadeNormals(positions){
 const out=new Float32Array(positions.length);
 for(let i=0;i<positions.length;i+=9){
  const ax=positions[i+3]-positions[i],ay=positions[i+4]-positions[i+1],az=positions[i+5]-positions[i+2];
  const bx=positions[i+6]-positions[i],by=positions[i+7]-positions[i+1],bz=positions[i+8]-positions[i+2];
  const x=ay*bz-az*by,y=az*bx-ax*bz,z=ax*by-ay*bx,n=Math.hypot(x,y,z);
  for(let j=0;j<9;j+=3){out[i+j]=n?x/n:0;out[i+j+1]=n?y/n:1;out[i+j+2]=n?z/n:0;}
 }
 return out;
}
function lightRgb(light){
 const n=parseInt(light.color.slice(1),16),k=light.intensity/255;
 return [(n>>16&255)*k,(n>>8&255)*k,(n&255)*k];
}
function programFor(gl){
 const vs=`
 attribute vec3 aPosition;
 attribute vec3 aNormal;
 varying vec3 vNormal;
 attribute vec2 aUV;
 uniform mat4 uViewProjection;
 uniform mat4 uView;
 varying vec2 vUV;
 varying float vFogDepth;
 void main(){
  vUV=aUV;
  vNormal=aNormal;
  gl_Position=uViewProjection*vec4(aPosition,1.0);
  vFogDepth=-(uView*vec4(aPosition,1.0)).z;
 }`;
 const fs=`
 precision mediump float;
 varying vec3 vNormal;
 uniform vec3 uAmbientLight,uDirectionalLight,uLightDirection;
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
  vec3 normal=normalize(vNormal)*(gl_FrontFacing?1.0:-1.0);
  pixel.rgb*=uAmbientLight+uDirectionalLight*max(dot(normal,uLightDirection),0.0);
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
  normal:gl.getAttribLocation(program,'aNormal'),
  ambientLight:gl.getUniformLocation(program,'uAmbientLight'),
  directionalLight:gl.getUniformLocation(program,'uDirectionalLight'),
  lightDirection:gl.getUniformLocation(program,'uLightDirection'),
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
export function createMapFacadeTextureLayer(renderer,{workQueue=null}={}){
 const isThree=Boolean(renderer?.THREE);
 const THREE=renderer?.THREE;
 const gl=renderer?.gl;
 if(!isThree&&!gl)throw new Error('Map facade needs a ready A or B renderer');
 let disposed=false;
 const workOwner={};
 const runImageWork=work=>{
 if(disposed)throw Error('Logo work cancelled');
 return workQueue?workQueue.enqueue(workOwner,()=>{
  if(disposed)throw Error('Logo work cancelled');
  return work();
 }):work();
 };
 const cache=new Map(),resources=new Map(),solidMaterials=new Map();
 let scene=null,shader=null,ambientLight=null,directionalLight=null,lastLighting=null;
 if(isThree){
  scene=new THREE.Scene();
  scene.fog=renderer.scene?.fog??null;
  ambientLight=new THREE.AmbientLight();
  directionalLight=new THREE.DirectionalLight();
  scene.add(ambientLight);scene.add(directionalLight);
 }else shader=programFor(gl);
 // PNG-free Commons brands use the same texture path with no network-dependent placeholder file.
 // Every brand owns its texture; all geometry and camera operations remain
 // identical across the fixed WebGL1/Three.js rendering backends.
 const ensureResource=(name,url)=>{
  if(resources.has(name))return resources.get(name);
  const resource={name,url,ready:false,failed:false,image:new Image(),texture:null,material:null,colors:new Map()};
  if(isThree){
   const texture=new THREE.Texture();
   texture.onUpdate=()=>measureStartup('texture:three-update-notification',name,()=>{});
   texture.colorSpace=THREE.SRGBColorSpace;
   texture.magFilter=THREE.LinearFilter;
   texture.minFilter=THREE.LinearFilter;
   texture.wrapS=texture.wrapT=THREE.ClampToEdgeWrapping;
   resource.texture=texture;
   resource.material=new THREE.MeshLambertMaterial({map:texture,side:THREE.DoubleSide,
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
  image.onload=()=>{
   const work=()=>{if(!disposed&&!resource.dynamicReady)measureStartup(isThree?"texture:three-mark":"texture:webgl-upload",name,()=>upload(image));};
   if(workQueue)void runImageWork(work).catch(error=>{if(!disposed){resource.failed=true;console.warn('Facade upload queue failed:',name,error);}});
   else work();
  };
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
  const wikidataId=wikidataForTexture(name),registryId=registryForTexture(name);
  if(wikidataId||registryId)resource.activate=()=>{
   const backend=isThree?'B':'A';
   if(resource.activated)return;
   if(wikidataId)reportWikidataLogoStage(wikidataId,backend,'loading');
   resource.activated=true;
   const pending=wikidataId?loadWikidataLogo(wikidataId):loadRegistryLogoImage(registryId);
   pending.then(async remote=>{
    if(disposed){if(wikidataId)reportWikidataLogoStage(wikidataId,backend,'cancelled');return;}
    // Contain the remote logo in the existing sign rectangle, preserving aspect
    // without rebuilding the map or changing the shared facade wall selection.
    const width=image.naturalWidth||512,height=image.naturalHeight||512;
    let canvas=null;
    // Fit the visible logo rather than transparent margins. If pixel reading
    // is blocked or the image is fully transparent, retain the original fit.
    let sx=0,sy=0,sw=remote.naturalWidth,sh=remote.naturalHeight;
    let cropStatus='未検出';
    await runImageWork(()=>measureStartup('logo:crop:'+backend,name+' '+sw+'x'+sh,()=>{try{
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
    }catch(error){cropStatus='画素取得失敗: '+(error?.name||'Error');}}));
    // The UV rectangle already has the Commons aspect when metadata prepared
    // successfully. Fill the square texture in that case: UV geometry restores
    // the original proportions. Otherwise preserve the old contain fallback.
    const remoteAspect=remote.naturalWidth/remote.naturalHeight;
    // Remote images finish before their tenant overlay geometry is built.
    // The SAME module supplies the real image ratio when that mesh is created.
    imageAspectRatios.set(name,remoteAspect);
    const actualAspect=resource.geometryAspect??remoteAspect;
    const geometryMatchesCommons=resource.geometryAspect!==null&&
     Number.isFinite(actualAspect)&&actualAspect>0&&
     Math.abs(actualAspect/remoteAspect-1)<.01;
    // The visible alpha bounds may have a DIFFERENT aspect from the full file.
    // Preserve that visible aspect too, even when padding/cropping is applied.
    const corners=await runImageWork(()=>measureStartup("logo:background:"+backend,name,()=>inspectCommonsCorners(remote)));
    const padding=geometryMatchesCommons&&corners.transparent!==false ? .2 : 0;
    const fitted=fitFacadeLogoImage(width,height,sw,sh,actualAspect,padding);
    if(!fitted)throw Error('Invalid logo or facade aspect ratio');
    const signOverride=wikidataId?WIKIDATA_SIGN_OVERRIDES[wikidataId]:null;
    const display=registryId?registryLogoForId(registryId)?.display:null;
    // Explicit Registry display settings change only this sign texture.
    // Untouched P154, Registry and dedicated facades keep their original path.
    const styled=display&&(display.reversed===true||display.background!=='auto');
    const prepared=styled?await prepareRemoteLogoDisplay(remote,registryLogoForId(registryId).url,display,{transparentReplacement:'#FFFFFF',profileBackend:backend,profileId:name,runImageWork}):null;
     if(disposed)return;
    const reverse=!prepared&&signOverride?.reversed?await runImageWork(()=>measureStartup("logo:reverse-p154:"+backend,name,()=>reverseCommonsColors(remote))):null;
    const logoSource=prepared?.image??reverse?.image??remote;
    await runImageWork(()=>measureStartup("logo:canvas:"+backend,name,()=>{
     canvas=document.createElement('canvas');canvas.width=width;canvas.height=height;
     const ctx=canvas.getContext('2d');if(!ctx)throw Error('Canvas unavailable');
     if(prepared?.vector){
      // Use the full vector viewBox; original pixel crop coordinates do not
      // necessarily match the decoded transformed SVG dimensions.
      const vectorFit=fitFacadeLogoImage(width,height,logoSource.naturalWidth,logoSource.naturalHeight,actualAspect,padding);
      if(!vectorFit)throw Error('Invalid vector logo aspect ratio');
      ctx.drawImage(logoSource,vectorFit.x,vectorFit.y,vectorFit.width,vectorFit.height);
     }else ctx.drawImage(logoSource,sx,sy,sw,sh,fitted.x,fitted.y,fitted.width,fitted.height);}));
    if(await runImageWork(()=>measureStartup(isThree?"texture:three-mark":"texture:webgl-upload",name,()=>upload(canvas)))){
     resource.commonsCornerColor=prepared?.background??signOverride?.background??reverse?.background??corners.color;
     if(wikidataId)reportWikidataLogoStage(wikidataId,'adoptedColor','success',resource.commonsCornerColor===null?'判定不可（従来色）':'#'+resource.commonsCornerColor.toString(16).padStart(6,'0'));
     resource.dynamicReady=true;
     if(wikidataId)reportWikidataLogoStage(wikidataId,backend,'success');
    }
    else throw Error('Texture upload did not complete');
   }).catch(error=>{
    if(!disposed)resource.failed=true;
    if(wikidataId)reportWikidataLogoStage(wikidataId,backend,disposed?'cancelled':'failed',error?.message||error);
    console.warn('Remote logo unavailable:',name,error?.message||error);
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
  if(!solidMaterials.has(color))solidMaterials.set(color,new THREE.MeshLambertMaterial({
   color,side:THREE.DoubleSide,transparent:false,depthTest:true,depthWrite:true,toneMapped:false}));
  return solidMaterials.get(color);
 }
 function geometryPart(positions,uvs,material){
  if(!positions.length)return null;
  if(isThree){
   const geometry=new THREE.BufferGeometry();
   geometry.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
   geometry.setAttribute('normal',new THREE.Float32BufferAttribute(facadeNormals(positions),3));
   if(uvs)geometry.setAttribute('uv',new THREE.Float32BufferAttribute(uvs,2));
   const mesh=new THREE.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh);
   return {mesh,geometry};
  }
  const position=gl.createBuffer(),normal=gl.createBuffer(),uv=uvs?gl.createBuffer():null;
  if(!position||!normal||(uvs&&!uv))throw new Error('UV facade buffer allocation failed');
  gl.bindBuffer(gl.ARRAY_BUFFER,position);
  gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(positions),gl.STATIC_DRAW);
  gl.bindBuffer(gl.ARRAY_BUFFER,normal);
  gl.bufferData(gl.ARRAY_BUFFER,facadeNormals(positions),gl.STATIC_DRAW);
  if(uv){
   gl.bindBuffer(gl.ARRAY_BUFFER,uv);
   gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(uvs),gl.STATIC_DRAW);
  }
  return {position,normal,uv,count:positions.length/3};
 }
 function geometryFor(face){
  if(cache.has(face))return cache.get(face);
  const fallback=isThree?solidMaterial(face.backgroundColor):null;
  const entry={wall:geometryPart(face.backgroundPositions,null,fallback),
   logo:geometryPart(face.positions,face.uvs,fallback),
   roof:geometryPart(face.roofPositions||[],null,fallback),
   bands:(face.colorBands||[]).map(b=>({color:b.color,part:geometryPart(b.positions,null,isThree?solidMaterial(b.color):null)}))};
  cache.set(face,entry);return entry;
 }
 function forget(face,entry){
  for(const part of [entry.wall,entry.logo,entry.roof,...entry.bands.map(b=>b.part)]){
   if(!part)continue;
   if(isThree){scene.remove(part.mesh);part.geometry.dispose();}
   else{gl.deleteBuffer(part.position);gl.deleteBuffer(part.normal);if(part.uv)gl.deleteBuffer(part.uv);}
  }
  cache.delete(face);
 }
 return {
  get state(){return disposed?'disposed':
   [...resources.values()].some(r=>r.ready)?'ready':
   [...resources.values()].some(r=>r.failed)?'failed':'loading';},
  // Start remote work without rendering placeholder geometry. A fully uploaded
  // image is required before replacing an ordinary building wall.
  genericFailure(id){
   const name=String(id).startsWith('registry:')?id:'wikidata:'+id;
   return Boolean(resources.get(name)?.failed);
  },
  preloadGeneric(id){
   if(disposed)return false;
   const name=String(id).startsWith('registry:')?registerRegistryFacade(id):registerWikidataFacade(id);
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
    resource?.activate?.();
    if(cache.has(face))geometryFor(face);
    else measureStartup(isThree?'facade:geometry-three':'facade:geometry-webgl',face.texture,()=>geometryFor(face));
   }
   if(!valid.length)return;
   const lighting=renderer.getLighting();
   if(isThree&&lastLighting!==lighting){
    ambientLight.color.set(lighting.ambient.color);
    ambientLight.intensity=lighting.ambient.intensity*Math.PI;
    directionalLight.color.set(lighting.directional.color);
    directionalLight.intensity=lighting.directional.intensity*Math.PI;
    directionalLight.position.set(...lighting.directional.direction);
    lastLighting=lighting;
   }
   if(isThree){
    for(const face of valid){
     const entry=cache.get(face),resource=resources.get(face.texture);
     const color=sampledColor(face,resource),solid=solidMaterial(color);
     resource.inlayBackground.setHex(color);
     if(entry.wall)entry.wall.mesh.material=solid;
     if(entry.logo)entry.logo.mesh.material=resource.ready?resource.material:solid;
     if(entry.roof)entry.roof.mesh.material=solid;
     for(const band of entry.bands)if(band.part)band.part.mesh.material=solidMaterial(band.color);
    }
    const webgl=renderer.renderer;
    const autoClear=webgl.autoClear;
    webgl.autoClear=false;
    try{measureStartup("texture:three-render","",()=>webgl.render(scene,renderer.camera));}
    finally{webgl.autoClear=autoClear;}
   }else{
    const {eye,target,fovDegrees,near,far}=camera;
    const aspect=gl.drawingBufferWidth/Math.max(1,gl.drawingBufferHeight);
    const view=look(eye,target);
    const vp=multiply(perspective(fovDegrees*Math.PI/180,aspect,near,far),view);
    gl.useProgram(shader.program);
    gl.uniformMatrix4fv(shader.viewProjection,false,vp);
    gl.uniformMatrix4fv(shader.view,false,view);
    gl.uniform3fv(shader.ambientLight,lightRgb(lighting.ambient));
    gl.uniform3fv(shader.directionalLight,lightRgb(lighting.directional));
    gl.uniform3fv(shader.lightDirection,lighting.directional.direction);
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
     for(const [part,image,bandColor] of [[entry.wall,false,null],[entry.logo,resource.ready,null],[entry.roof,false,null],...entry.bands.map(b=>[b.part,false,b.color])]){
      const rgb=bandColor===null?color:bandColor;
      gl.uniform3f(shader.solidColor,(rgb>>16&255)/255,(rgb>>8&255)/255,(rgb&255)/255);
      if(!part)continue;
      gl.uniform1i(shader.useImage,image?1:0);
      gl.bindBuffer(gl.ARRAY_BUFFER,part.position);
      gl.enableVertexAttribArray(shader.position);
      gl.vertexAttribPointer(shader.position,3,gl.FLOAT,false,0,0);
      gl.bindBuffer(gl.ARRAY_BUFFER,part.normal);
      gl.enableVertexAttribArray(shader.normal);
      gl.vertexAttribPointer(shader.normal,3,gl.FLOAT,false,0,0);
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
   workQueue?.cancel(workOwner);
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

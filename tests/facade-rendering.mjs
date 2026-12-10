#!/usr/bin/env node
import assert from 'node:assert/strict';
import {createLogoWorkQueue} from '../komorebi3d/maps/logo-work-queue.js';
{
 const turns=[],calls=[],a={},b={};
 const queue=createLogoWorkQueue(work=>turns.push(work));
 const first=queue.enqueue(a,()=>{calls.push('a');return 1;});
 const cancelled=queue.enqueue(b,()=>calls.push('cancelled'));
 const rejected=assert.rejects(cancelled,/cancelled/);
 const last=queue.enqueue(a,()=>{calls.push('last');return 2;});
 queue.cancel(b);
 assert.equal(turns.length,1);
 turns.shift()();
 assert.deepEqual(calls,['a'],'only one operation per scheduled turn');
 assert.equal(await first,1);
 await rejected;
 turns.shift()();
 assert.equal(await last,2);
 assert.deepEqual(calls,['a','last']);
 const failed=assert.rejects(queue.enqueue(a,()=>{throw Error('test error');}),/test error/);
 const next=queue.enqueue(a,()=>3);
 turns.shift()();await failed;
 turns.shift()();assert.equal(await next,3,'failure must not block remaining work');
}

import {chooseFacadeCornerColor as choose,fitFacadeLogoImage,getFacadeImageAspectRatio} from '../komorebi3d/maps/map-facade-textures.js?v=startup-direct-20261207';
import {suppressDenseLogoWalls,paintImageFacade} from '../komorebi3d/objects/buildings/brand-facade.js?v=roof-facade-color-20261206';
import {buildMap} from '../komorebi3d/maps/map-builder.js?v=startup-direct-20261207';
import {createMapFacadeTextureLayer} from '../komorebi3d/maps/map-facade-textures.js?v=startup-direct-20261207';
import {MeshRendererA} from '../engine/3d/renderer/MeshRendererA.js';
import {MeshRendererB} from '../engine/3d/renderer/MeshRendererB.js';
import {paintIsomaruFacade} from '../komorebi3d/objects/buildings/food/isomaru-sign.js';
import {paintKaikatsuFacade} from '../komorebi3d/objects/buildings/leisure/kaikatsu-sign.js';
// Test-only image fixture: exercise explicit UV sampling independently of brand adapters.
const paintSampleFacade=(quad,mesh,polygon,options={})=>paintImageFacade(quad,mesh,polygon,{
 ...options,texture:'isomaru',backgroundColor:0xffffff,logoAspectRatio:4,backgroundUV:[.94,.5]
});

{
const black=[0,0,0,255],white=[255,255,255,255],orange=[255,109,0,255],clear=[0,0,0,0];
assert.equal(choose([black,black,black,white],0xffffff),0);
assert.equal(choose([orange,orange,orange,orange],0),0xff6d00);
assert.equal(choose([black,black,white,white],0x123456),0x123456);
assert.equal(choose([clear,clear,clear,white],0x123456),0x123456);
assert.equal(choose([black,black,black,clear],0xffffff),0);
console.log('Facade corner color PASS');
}
const polygon=[[0,0],[24,0],[24,20],[0,20]];
const draw=(painter,opts)=>{
 const quads=[],faces=[];
 assert.equal(painter((mesh,a,b,c,d,color)=>quads.push({a,b,c,d,color}),{},polygon,
  {...opts,texturedFaces:faces,entranceEdgeIndex:0}),true);
 assert.equal(faces.length,1);
 return {quads,face:faces[0]};
};
// Representative surfaces must stay within their assigned vertical range.
for(const painter of [paintIsomaruFacade,paintKaikatsuFacade]){
 for(const [bottom,top] of [[0,3],[3,12],[0,12]]){
  const {face}=draw(painter,{bottom,top,groundGlassTop:3});
  assert.ok(face.positions.length>0);
  assert.ok(face.positions.every(Number.isFinite));
  assert.ok(face.positions.every((v,i)=>i%3!==1||v>=bottom-1e-8&&v<=top+1e-8));
  assert.equal(face.uvs.length,face.positions.length/3*2);
 }
}
const sample=draw(paintSampleFacade,{bottom:0,top:3,groundGlassTop:3});
// Step 1: verify actual map meshes, not just painter metadata. At every
// tested height, the original footprint plane is either retained or removed
// exactly where an accepted opaque brand background replaces it.
const lat=35.78444,lon=139.90061,sx=111320*Math.cos(lat*Math.PI/180);
const coord=(x,z)=>({lat:lat-z/111320,lon:lon+x/sx});
const way=(id,points)=>({type:'way',id,tags:{building:'yes','building:levels':'4',height:'12'},
 geometry:[...points,points[0]].map(([x,z])=>coord(x,z))});
const main=way(90101,polygon);
// Fixtures explicitly opt into logo rendering, as required for real OSM POIs.
const tenant=(id,name,level)=>({type:'node',id,...coord(12,10),
 tags:{name,'brand:wikidata':`Q${id}`,...(level===undefined?{}:{level})}});
function scene(stores=[],extras=[],building=main){
 return buildMap({elements:[building,...stores,...extras]},{latitude:lat,longitude:lon,halfSize:200});
}
function originalIntervals(result,building,axis,plane){
 const rows=[];
 for(const batch of result.displayBatches){
  const slice=batch.buildingSlices?.find(s=>s.osmKey==='way/'+building.id);
  if(!slice)continue;
  const pos=batch.meshes[slice.meshIndex].positions;
  for(let i=slice.start;i<slice.end;i+=9){
   if(![0,3,6].every(j=>Math.abs(pos[i+j+axis]-plane)<1e-5))continue;
   const ys=[pos[i+1],pos[i+4],pos[i+7]];
   const lo=Math.min(...ys),hi=Math.max(...ys);
   if(hi-lo<1e-7)continue;
   // Discard perpendicular wall triangles whose horizontal projection is a
   // single point (including degenerate short edges at corners).
   const other=axis===0?2:0;
   const hs=[pos[i+other],pos[i+3+other],pos[i+6+other]];
   if(Math.max(...hs)-Math.min(...hs)<1e-7)continue;
   rows.push([Number(lo.toFixed(6)),Number(hi.toFixed(6))]);
  }
 }
 return [...new Map(rows.map(pair=>[pair.join(','),pair])).values()].sort((a,b)=>a[0]-b[0]);
}
const south=result=>originalIntervals(result,main,2,0);
assert.deepEqual(south(scene()),[[0,12]],'Unbranded original wall remains intact');
// A successful top-floor facade REPLACES the original cap triangles. Lower
// floors and unpainted buildings must retain them at the unchanged height.
function roofTriangleCount(result){
 let count=0;
 for(const batch of result.displayBatches){
  for(const slice of batch.buildingSlices||[]){
   if(slice.osmKey!=='way/'+main.id)continue;
   const p=batch.meshes[slice.meshIndex].positions;
   for(let i=slice.start;i<slice.end;i+=9)
    if([1,4,7].every(j=>Math.abs(p[i+j]-12)<1e-6))count++;
  }
 }
 return count;
}
assert.ok(roofTriangleCount(scene())>0,'No-brand building keeps its existing roof');
assert.ok(roofTriangleCount(scene([tenant(90102,'磯丸水産','0')]))>0,
 'Lower-floor facade must never replace the top cap');
const localTop=scene([tenant(90102,'磯丸水産','3')]);
assert.equal(roofTriangleCount(localTop),0,'Top facade removes the original cap');
const localRoofFace=localTop.texturedFaces.find(face=>face.texture==='isomaru');
assert.ok(localRoofFace?.roofPositions?.length>0,'Top facade supplies the roof triangles');
assert.equal(localRoofFace.roofPositions.length%9,0);
assert.ok(localRoofFace.roofPositions.every((v,i)=>i%3!==1||Math.abs(v-12)<1e-6),
 'Replacement uses the identical rooftop plane, with no depth offset');
assert.equal(scene([tenant(90102,'磯丸水産','0')]).texturedFaces[0].roofPositions,undefined,
 'A ground-floor sign does not create rooftop geometry');
// Representative Commons QID; six identical brand-specific cases are unnecessary.
const commonsTenant=tenant(90102,'KFC','1');
const commonsMap=buildMap({elements:[main,commonsTenant]},
 {latitude:lat,longitude:lon,halfSize:200,enabledGenericLogos:new Set(['Q90102'])});
assert.equal(commonsMap.texturedFaces.length,1,'Enabled generic QID creates one facade');
assert.equal(commonsMap.texturedFaces[0].texture,'wikidata:Q90102');
assert.deepEqual(south(commonsMap),[[0,3],[6,12]],
 'Generic Commons facade replaces only its occupied floor');
// Loaded remote facades own the same cap only after the original shell cuts it.
const remoteTopTenant=tenant(90120,'Example','3');
const remoteTopOverlay=buildMap({elements:[main,remoteTopTenant]},{
 latitude:lat,longitude:lon,halfSize:200,remoteLogoOnly:'Q90120'
});
assert.ok(remoteTopOverlay.texturedFaces[0]?.roofCandidatePositions?.length>0,
 'Remote top-floor facade owns a replacement cap');
const remoteTopShell=buildMap({elements:[main,remoteTopTenant]},{
 latitude:lat,longitude:lon,halfSize:200,wallShellReadyLogos:new Set(['Q90120'])
});
assert.equal(roofTriangleCount(remoteTopShell),0,'Loaded remote facade removes the original cap');
assert.equal(remoteTopShell.roofRemoteOwners.get('way/'+main.id),'Q90120');
const sharedShell=buildMap({elements:[main,commonsTenant]},{
 latitude:lat,longitude:lon,halfSize:200,wallShellReadyLogos:new Set(['Q90102'])
});
assert.deepEqual(south(sharedShell),south(commonsMap),
 'Deferred Wiki uses the same ordinary-wall exclusions as immediate image mapping');
assert.equal(sharedShell.texturedFaces.length,0,
 'Deferred shell generates walls only; remote UV faces stay in their own tenant layer');
const bothTenants=[commonsTenant,tenant(90103,'磯丸水産','0')];
const commonMixed=buildMap({elements:[main,...bothTenants]},{
 latitude:lat,longitude:lon,halfSize:200,enabledGenericLogos:new Set(['Q90102'])
});
const shellMixed=buildMap({elements:[main,...bothTenants]},{
 latitude:lat,longitude:lon,halfSize:200,wallShellReadyLogos:new Set(['Q90102'])
});
assert.deepEqual(south(shellMixed),south(commonMixed),
 'Legacy PNG and deferred Commons share one image-wall exclusion policy');
assert.equal(shellMixed.texturedFaces.filter(face=>face.texture==='isomaru').length,1,
 'Legacy PNG is a removable source adapter, not a separate wall geometry implementation');
assert.ok(south(scene([tenant(90102,'磯丸水産','0')])).some(([lo,hi])=>lo===3&&hi===12),'Ground storefront preserves upper walls');
assert.ok(south(scene([tenant(90102,'磯丸水産','0;1')])).some(([lo,hi])=>lo===6&&hi===12),'Ground-plus-upper storefront preserves unoccupied upper walls');
const neighbor=way(90104,[[0,-2],[24,-2],[24,-.3],[0,-.3]]);
// A target-only remote rebuild must keep the same target geometry despite
// surrounding obstruction, competing POIs and roads, without painting them.
{
 const road={type:'way',id:90105,tags:{highway:'residential'},
  geometry:[coord(-10,25),coord(40,25)]};
 const map={elements:[main,neighbor,road,remoteTopTenant,commonsTenant]};
 const base={latitude:lat,longitude:lon,halfSize:200};
 const target='way/'+main.id;
 const extract=result=>{
  const batch=result.displayBatches.find(b=>b.buildingSlices?.some(s=>s.osmKey===target));
  const slice=batch?.buildingSlices.find(s=>s.osmKey===target);
  const mesh=slice&&batch.meshes[slice.meshIndex];
  return {geometry:mesh?['positions','normals','colors'].map(k=>mesh[k].slice(slice.start,slice.end)):null,
   faces:result.texturedFaces.filter(face=>face.ownerKey===target),
   roof:result.roofRemoteOwners.get(target)};
 };
 const preparation=new Map();
 for(const mode of [{remoteLogoOnly:'Q90120'},{wallShellReadyLogos:new Set(['Q90120'])}]){
  const full=buildMap(map,{...base,...mode});
  const only=buildMap(map,{...base,...mode,remoteTargetKey:target,swapPreparation:preparation});
  assert.deepEqual(extract(only),extract(full),'Remote target geometry preserves surrounding context');
  assert.ok(only.mapFeatures.every(feature=>feature.type==='building'&&feature.osmId===main.id));
  assert.ok(only.texturedFaces.every(face=>face.ownerKey===target));
  assert.equal(only.counts.roads,0);
  assert.equal(only.displayBatches[0].meshes[0].positions.length,0);
 }
}

assert.deepEqual(south(scene([tenant(90102,'磯丸水産','0')],[neighbor])),[[0,12]],
 'Blocked ground facade retains its entire original wall');
assert.deepEqual(south(scene([tenant(90102,'磯丸水産','0;1')],[neighbor])),[[0,3],[6,12]],
 'Blocked ground wall is retained while the painted upper wall is replaced');
assert.deepEqual(south(scene([commonsTenant])),[[0,12]],
 'Unresolved Commons QID preserves the original wall');
// Inlay contract: disjoint solid rectangles + exactly one full-image
// rectangle fill each selected facade, at the same exact depth.
// The three brand painters delegate to the same shared inlay geometry.
// One representative is enough for non-overlap; vertical cases above cover the others.
{
 const {face,quads}=draw(paintSampleFacade,{bottom:3,top:6});
 assert.equal(quads.length,0);
 const rects=[];
 for(const [kind,data] of [['solid',face.backgroundPositions],['logo',face.positions]])
  for(let i=0;i<data.length;i+=18){
   const p=data.slice(i,i+18),xs=p.filter((v,j)=>j%3===0),ys=p.filter((v,j)=>j%3===1),zs=p.filter((v,j)=>j%3===2);
   const axis=Math.max(...xs)-Math.min(...xs)<1e-7?0:2;
   const fixed=axis===0?xs:zs,horizontal=axis===0?zs:xs;
   rects.push({kind,axis,plane:fixed[0],l:Math.min(...horizontal),r:Math.max(...horizontal),b:Math.min(...ys),t:Math.max(...ys)});
  }
 assert.ok(rects.some(r=>r.kind==='logo'));
 assert.ok(Math.abs(rects.reduce((n,r)=>n+(r.r-r.l)*(r.t-r.b),0)-264)<1e-6,'All four walls covered once');
 for(let i=0;i<rects.length;i++)for(let j=i+1;j<rects.length;j++){
  const a=rects[i],b=rects[j];
  if(a.axis!==b.axis||Math.abs(a.plane-b.plane)>1e-7)continue;
  assert.ok(Math.min(a.r,b.r)-Math.max(a.l,b.l)<1e-7||Math.min(a.t,b.t)-Math.max(a.b,b.b)<1e-7,'No positive-area overlap');
 }
}

 // Custom facades are NOT white backgrounds with overlaid colored stripes.
 // Every backdrop, colored panel and logo pixel owns a disjoint rectangle at
 // the SAME depth, for both ordinary and across-logo fascia configurations.
 {
  const configs=[
   {sideBands:[{from:.09,to:.21,color:0xeb0f2a},
    {from:.36,to:.66,color:0x147350},{from:.77,to:.92,color:0xff6c00}],
    logoVerticalRange:[.14,.86],logoSidePadding:.6},
   {sideBands:[{from:0,to:.09,color:0x008cd6},
    {from:.76,to:1,color:0x00a041}],bandsAcrossLogo:true,
    logoVerticalRange:[.13,.73]}
  ];
  for(const config of configs)for(const mode of ['ground-only','upper-only']){
   const faces=[];
   const dims=mode==='ground-only'
    ?{bottom:0,top:3,groundGlassTop:3}
    :{bottom:3,top:6};
   const ok=paintImageFacade(()=>{}, {},polygon,{
    ...dims,...config,texture:'wikidata:Q259340',backgroundColor:0xffffff,
    logoAspectRatio:2.5,logoWallIndices:[0,1,2,3],texturedFaces:faces,
    entranceEdgeIndex:0,backgroundSample:'fixed'
   });
   assert.equal(ok,true,'custom fascia builds through shared image facade');
   assert.equal(faces.length,1);
   const face=faces[0];
   assert.ok(face.colorBands.length>0,'color strips are real colored wall panels');
   const rects=[];
   for(const [source,data] of [
    ['background',face.backgroundPositions],['logo',face.positions],
    ...face.colorBands.map(b=>['panel:'+b.color,b.positions])
   ]){
    for(let i=0;i<data.length;i+=18){
     const p=data.slice(i,i+18);
     const xs=p.filter((_,j)=>j%3===0),ys=p.filter((_,j)=>j%3===1),
      zs=p.filter((_,j)=>j%3===2);
     assert.equal(p.length,18);
     const fixed=Math.max(...xs)-Math.min(...xs)<1e-6?'x':'z';
     const plane=fixed==='x'?xs[0]:zs[0];
     const horizontal=fixed==='x'?zs:xs;
     // Every wall panel and image must use the same exact inlay depth.
     const segment=rects.filter(r=>r.axis===fixed&&Math.abs(r.plane-plane)<1e-6);
     rects.push({source,axis:fixed,plane,
      left:Math.min(...horizontal),right:Math.max(...horizontal),
      bottom:Math.min(...ys),top:Math.max(...ys)});
     for(const r of segment){
      const last=rects.at(-1);
      assert.ok(
       Math.min(last.right,r.right)-Math.max(last.left,r.left)<1e-7||
       Math.min(last.top,r.top)-Math.max(last.bottom,r.bottom)<1e-7,
       'custom background, color bands, and image UV must never overlap');
     }
    }
   }
   assert.ok(rects.some(r=>r.source==='logo'),'image still has its own UV region');
  }
 }

const noLogo=[];
assert.equal(paintSampleFacade(()=>{},{},polygon,{bottom:3,top:6,texturedFaces:noLogo,logoWallIndices:[]}),true);
assert.equal(noLogo[0].positions.length,0);
assert.ok(noLogo[0].backgroundPositions.length>0,'Logo-free facade remains a solid wall');
// Backend contract with simulated upload/error events. The same two
// geometry parts must be drawn in loading, ready and failure states.
const camera={eye:[20,10,30],target:[12,3,10],fovDegrees:45,near:.1,far:2200};
const testLighting={ambient:{color:'#ffffff',intensity:.6},directional:{color:'#fff2df',intensity:.55,direction:[0,1,0]}};
function testRenderer(Renderer,props){const r=Object.assign(new Renderer(),props);r.setLighting(testLighting);return r;}
const originalImage=globalThis.Image,originalDocument=globalThis.document;
const images=[];let samples=0;const sampleCoordinates=[];
globalThis.Image=class {constructor(){images.push(this);this.naturalWidth=16;this.naturalHeight=16;}};
globalThis.document={createElement:()=>({getContext:()=>({clearRect(){},drawImage(_image,x,y){sampleCoordinates.push([x,y]);},getImageData(){samples++;return {data:[18,52,86,255]};}})})};
try{
 const face={...sample.face,roofPositions:localRoofFace.roofPositions};
 const counts=[face.backgroundPositions.length/3,face.positions.length/3,face.roofPositions.length/3];
 const gl=new Proxy({},{get:(_,key)=>typeof key==='string'&&key.startsWith('create')?()=>({}):()=>{}});
 const layerA=createMapFacadeTextureLayer(testRenderer(MeshRendererA,{gl}));
 const imageA=images.find(i=>i.src?.includes('isomaru.png'));
 const describe=items=>items.map(item=>[item.geometry.vertexCount,Boolean(item.surface.texture)]);
 assert.deepEqual(describe(layerA.prepare([face])),counts.map(n=>[n,false]),'loading surfaces are solid');
 imageA.onload();
 assert.deepEqual(describe(layerA.prepare([face])),[[counts[0],false],[counts[1],true],[counts[2],false]],'only sign has texture');
 const again=layerA.prepare([face]);assert.equal(samples,1,'sample cached');
 assert.equal(again[0].geometry,layerA.prepare([face])[0].geometry,'stable geometry');
 const cornerFace={...face,texture:'doutor',backgroundUV:[.04,.04],backgroundColor:0};
 images.find(i=>i.src?.includes('doutor.png')).onload();
 sampleCoordinates.length=0;layerA.prepare([cornerFace]);
 assert.deepEqual(sampleCoordinates,[[0,0],[15,0],[0,15],[15,15]]);
 assert.equal(samples,5);layerA.prepare([cornerFace]);assert.equal(samples,5);
 assert.deepEqual(layerA.prepare([]),[],'stale surfaces removed');
 layerA.releaseRetired();layerA.dispose();
 const THREE={Texture:class {dispose(){}}};
 const layerB=createMapFacadeTextureLayer(testRenderer(MeshRendererB,{THREE}));
 const imageB=images.filter(i=>i.src?.includes('isomaru.png')).at(-1);
 assert.deepEqual(describe(layerB.prepare([face])),counts.map(n=>[n,false]));
 imageB.onload();
 assert.deepEqual(describe(layerB.prepare([face])),[[counts[0],false],[counts[1],true],[counts[2],false]]);
 const noLogoFace=noLogo[0];
 assert.deepEqual(describe(layerB.prepare([noLogoFace])),[[noLogoFace.backgroundPositions.length/3,false]]);
 const failedFace={...face,texture:'welcia'},failedImage=images.filter(i=>i.src?.includes('welcia.png')).at(-1);
 const warn=console.warn;try{console.warn=()=>{};failedImage.onerror();}finally{console.warn=warn;}
 assert.deepEqual(describe(layerB.prepare([failedFace])),counts.map(n=>[n,false]));
 layerB.dispose();
}finally{
 if(originalImage===undefined)delete globalThis.Image;else globalThis.Image=originalImage;
 if(originalDocument===undefined)delete globalThis.document;else globalThis.document=originalDocument;
}
console.log('Ground glass / entrance, centered logo, Step 1 and Step 2 wall inlay regression PASS');

// Horizontal crowding must not remove roomy or separate directions.
const compactOutline=[[0,0],[7,0],[9,6],[-1,6]];
const denseSelected=suppressDenseLogoWalls(compactOutline,[0,1,2],692/193);
assert.equal(denseSelected.length,1,'Connected crowded signs share one representative');
assert.deepEqual(suppressDenseLogoWalls(compactOutline,[0,1,2],1),[0,1,2],'Square artwork leaves space');
assert.deepEqual(suppressDenseLogoWalls(compactOutline.map(p=>p.map(v=>v*3)),[0,1,2],692/193),[0,1,2],'Roomy larger footprint preserves directions');
assert.deepEqual(suppressDenseLogoWalls(compactOutline,[0,2],692/193),[0,2],'Nonadjacent dense signs remain independent');

const priorityAssessment=[{i:0,road:{priority:1},roadEligible:true},{i:1,road:{priority:1},roadEligible:true},{i:2,road:{priority:0},roadEligible:true}];
assert.deepEqual(suppressDenseLogoWalls(compactOutline,[0,1,2],692/193,priorityAssessment),[0],'Dense cluster retains road priority before wall width');


// The visible (possibly alpha-cropped) artwork must keep its physical aspect
// when its square UV texture is mapped onto a rectangular storefront sign.
for(const [sw,sh,signAspect,pad] of [
 [400,100,4,0],[400,100,1,0],[300,80,4,.2],[80,240,.5,.2]
]){
 const rect=fitFacadeLogoImage(512,512,sw,sh,signAspect,pad);
 assert.ok(rect);
 assert.ok(Math.abs((rect.width/rect.height)*signAspect-sw/sh)<1e-10,
  'source aspect is preserved by UV projection, not flattened');
 assert.ok(rect.x>=0&&rect.y>=0&&rect.x+rect.width<=512+1e-7&&rect.y+rect.height<=512+1e-7);
}
assert.equal(fitFacadeLogoImage(512,512,400,0,4),null);
console.log('Remote logo visible aspect and UV crop: PASS');


// Runtime contract: an asynchronous P154 image loads before any tenant
// overlay exists. The later image sign must read its natural ratio from
// the very same facade module that recorded it.
{
 const before={fetch:globalThis.fetch,Image:globalThis.Image,document:globalThis.document};
 const id='Q987654321';
 let finalDraw=null;
 try{
  globalThis.fetch=async url=>{
   const text=String(url);
   if(text.includes('wikidata.org/w/api.php'))return {ok:true,json:async()=>({
    entities:{[id]:{claims:{P154:[{rank:'normal',mainsnak:{snaktype:'value',
     datavalue:{value:'Aspect fixture.svg'}}}]}}}
   })};
   if(text.includes('commons.wikimedia.org/w/api.php'))return {ok:true,json:async()=>({
    query:{pages:{'1':{imageinfo:[{url:'https://upload.wikimedia.org/test/aspect.svg'}]}}}
   })};
   throw Error('Unexpected P154 fixture request: '+text);
  };
  globalThis.Image=class{
   // An unloaded HTMLImageElement has zero natural dimensions. The remote
   // Wikimedia image receives its dimensions only after src is assigned.
   constructor(){this.naturalWidth=0;this.naturalHeight=0;}
   set src(url){
    this._src=url;this.naturalWidth=400;this.naturalHeight=100;
    queueMicrotask(()=>this.onload?.());
   }
   get src(){return this._src;}
  };
  globalThis.document={createElement:()=>({
   width:0,height:0,getContext(){return{
    drawImage(...args){if(args.length===9)finalDraw=args;},
    getImageData(_x,_y,w,h){
     const data=new Uint8ClampedArray(w*h*4);
     if(w===400&&h===100)for(let y=10;y<90;y++)for(let x=50;x<350;x++)
      data[(y*w+x)*4+3]=255;
     return {data};
    }
   };}
  })};
  const gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,
   getAttribLocation:()=>0,getUniformLocation:()=>0},{
   get:(target,key)=>key in target?target[key]:
    typeof key==='string'&&key===key.toUpperCase()?key:
    typeof key==='string'&&key.startsWith('create')?()=>({}):()=>{}
  });
  const layer=createMapFacadeTextureLayer(testRenderer(MeshRendererA,{gl}));
  layer.preloadGeneric(id);
  for(let i=0;i<40;i++)await Promise.resolve();
  assert.ok(layer.preloadGeneric(id),'P154 test fixture has been decoded and uploaded');
  assert.equal(getFacadeImageAspectRatio('wikidata:'+id),4,
   'decoded 400:100 Commons ratio must be shared with geometry');
  const faces=[];
  assert.equal(paintImageFacade(()=>{},{},polygon,{
   bottom:3,top:6,texture:'wikidata:'+id,backgroundColor:0xffffff,
   texturedFaces:faces,logoWallIndices:[0],entranceEdgeIndex:0
  }),true);
  assert.equal(faces[0].logoAspectRatio,4,'P154 sign uses the real image ratio');
  assert.ok(finalDraw&&finalDraw.length===9,'Commons logo is placed in UV canvas');
  assert.ok(Math.abs((finalDraw[7]/finalDraw[8])*faces[0].logoAspectRatio-300/80)<1e-10,
   'Alpha-cropped 300:80 artwork is not distorted by square texture mapping');
  layer.dispose();
 }finally{
  if(before.fetch===undefined)delete globalThis.fetch;else globalThis.fetch=before.fetch;
  if(before.Image===undefined)delete globalThis.Image;else globalThis.Image=before.Image;
  if(before.document===undefined)delete globalThis.document;else globalThis.document=before.document;
 }
}
console.log('P154 async ratio handoff and visual aspect: PASS');

// Local glow data contract: symmetric bounded blur, exterior-facing padded UV geometry.
import {glowLayout,blurGlowPixels,paddedGlowGeometry} from '../komorebi3d/maps/logo-glow.js';
{
 const layout=glowLayout(4);assert.ok(layout.padY>layout.padX&&layout.width>layout.w&&layout.height>layout.h);
 const impulse=new Float32Array(9*9*4);impulse[(4*9+4)*4+3]=1;
 const blurred=blurGlowPixels(impulse,9,9,1);
 const alpha=(x,y)=>blurred[(y*9+x)*4+3];
 assert.ok(alpha(4,4)>alpha(5,4)&&alpha(5,4)>alpha(7,4)&&alpha(7,4)>0);
 assert.equal(alpha(3,4),alpha(5,4));assert.equal(alpha(4,3),alpha(4,5));
 assert.ok(Math.abs(blurred.reduce((s,v)=>s+v,0)-1)<1e-5);
 const p=[0,0,0,4,0,0,4,1,0,0,0,0,4,1,0,0,1,0];
 for(const flip of [false,true]){
  const uv=flip?[1,0,0,0,0,1,1,0,0,1,1,1]:[0,0,1,0,1,1,0,0,1,1,0,1];
  const g=paddedGlowGeometry(p,uv,.1,.2);assert.equal(g.positions.length,18);
  const x=g.positions.filter((_,i)=>i%3===0);assert.ok(Math.min(...x)<0&&Math.max(...x)>4);
  assert.ok(g.positions.filter((_,i)=>i%3===2).every(z=>flip?z<0:z>0));
  assert.equal(g.uvs.length,12);
 }
 console.log('Local glow blur and padded outward geometry PASS');
}

import {resolveTopLogoPlacement} from '../komorebi3d/objects/buildings/store-levels.js?v=storey-height-20261206';
{
 const brand={id:'hotel'},owner={brand,level:null},placement={anchor:'top',floors:2,walls:'upper'};
 const range=(stores,count,height)=>resolveTopLogoPlacement(stores,{'building:levels':String(count)},height,null,brand.id,placement).map(({bottom,top})=>[bottom,top]);
 assert.deepEqual(range([owner],10,40),[[32,40]]);
 assert.deepEqual(range([owner],1,4),[[0,4]]);
 assert.deepEqual(range([owner,{brand:{id:'other'},level:'9'}],10,40),[]);
 assert.deepEqual(range([owner,{brand:{id:'other'},level:'0'}],10,40),[[32,40]]);
 const options={bottom:32,top:40,logoWallIndices:[0,2]};
 const normal=draw(paintSampleFacade,options).face,large=draw(paintSampleFacade,{...options,fitUpperRegion:true}).face;
 const size=face=>{const ys=face.positions.filter((_,i)=>i%3===1);return Math.max(...ys)-Math.min(...ys);};
 assert.ok(size(large)>size(normal));
 assert.ok(large.positions.every((v,i)=>i%3!==1||v>=32&&v<=40));
}

import {selectFourDirectionLogoWalls} from '../komorebi3d/maps/entrance-wall-selection.js?v=shared-facade-priority-v1-20261128';

{
 const rect=[[0,0],[24,0],[24,16],[0,16]];
 const chamfer=[[0,0],[22,0],[24,2],[24,16],[0,16]];
 const rotate=(p,t)=>p.map(([x,z])=>[x*Math.cos(t)-z*Math.sin(t),x*Math.sin(t)+z*Math.cos(t)]);
 assert.deepEqual(selectFourDirectionLogoWalls(rect),[0,1,2,3]);
 for(const angle of [0,.37,1.1,2.8]){
  assert.deepEqual(selectFourDirectionLogoWalls(rotate(chamfer,angle)),[0,2,3,4]);
  assert.deepEqual(selectFourDirectionLogoWalls(rotate(chamfer,angle).reverse()),[0,1,3,4]);
 }
 const split=[[0,0],[8,0],[24,0],[24,16],[0,16]];
 assert.deepEqual(selectFourDirectionLogoWalls(split),[1,2,3,4]);
 assert.ok(selectFourDirectionLogoWalls([[0,0],[20,0],[0,15]]).length<4);
 console.log('Four direction facade selection PASS');
}

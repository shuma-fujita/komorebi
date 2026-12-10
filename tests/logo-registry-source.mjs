import {unplaceBuildingPoint} from '../komorebi3d/maps/building-placement.js';
#!/usr/bin/env node
import assert from 'node:assert/strict';
import {createRegistryRefreshQueue} from '../komorebi3d/maps/registry-refresh-queue.js';
{
 const scheduled=[],calls=[];
 const queue=createRegistryRefreshQueue({schedule:work=>scheduled.push(work),targets:()=>['new','old'],refresh:(target,domains)=>calls.push([target,[...domains]])});
 for(let i=0;i<26;i++)queue.add('brand'+i);
 assert.equal(scheduled.length,1,'same-turn arrivals schedule one refresh');
 scheduled.shift()();assert.equal(calls.length,1);assert.equal(calls[0][1].length,26);
 queue.add('late');scheduled.shift()();assert.equal(calls[1][0],'old');
 assert.equal(scheduled.length,1,'late arrival schedules another pass');
 while(scheduled.length)scheduled.shift()();
 assert.deepEqual(calls.slice(2),[['new',['late']],['old',['late']]]);
 console.log('Registry refresh coalescing and late arrival PASS');
}
import {loadLogoRegistryCatalog,getLogoRegistryCatalog,subscribeLogoRegistryEntries,registryLogoChoice,registryLogoForId,resolveMappedLogoDomain} from '../komorebi3d/maps/logo-registry-source.js?v=emission-settings-20261208';
import {identifyLogoBrand} from '../komorebi3d/objects/buildings/logos/osm-adapter.js?v=remove-hidakaya-20261206';
import {describeRemoteLogoCandidate,createLateLogoCandidateIndex} from '../komorebi3d/maps/map-builder.js?v=startup-direct-20261207';
import {advanceRemoteLogoCandidates,partitionRemoteLogoCandidates,enqueueRemoteLogoCandidate} from '../komorebi3d/maps/remote-logo-queue.js';
import {buildMap} from '../komorebi3d/maps/map-builder.js?v=startup-direct-20261207';
import {refreshRemoteLogoBuilding} from '../komorebi3d/maps/map-live-osm-changes.js?v=remove-hidakaya-20261206';
import {createBuildingEditorPreview,applyBuildingEditorPreviewLogos} from '../komorebi3d/maps/building-editor-preview.js?v=remove-hidakaya-20261206';
import {tileCenterWgs84} from '../komorebi3d/maps/tile-grid.js';

const mappings={version:2,logos:{
 鳥貴族:{domain:'torikizoku.co.jp',match:['brand','name']},
 別ブランド:{domain:'other.example',match:['brand','name']},
 AVIF確認:{domain:'avif.example',match:['brand','name']},
 '鳥貴族 松戸店':{domain:'torikizoku.co.jp',match:['name']}
},stores:{'node/99':{domain:'other.example'}}};
const metadata={
 'torikizoku.co.jp':{id:'torikizoku',domain:'torikizoku.co.jp',logos:{horizontal:{ext:'svg',width:180,height:90}}},
 'other.example':{id:'other',domain:'other.example',folder:'other.example',logos:[
  {type:'horizontal',file:'horizontal.jpeg',width:200,height:100},
  {type:'symbol',file:'symbol.jpg',width:120,height:120}]},
 'avif.example':{id:'avif',domain:'avif.example',logos:{horizontal:{ext:'avif',width:192,height:96},symbol:{ext:'../unsafe.svg',width:1,height:1}}}
};
const brands=Object.entries(metadata).map(([domain,row])=>({id:row.id,brand:domain,domain}))
 .concat([{id:'bad',brand:'bad',domain:'bad.example'}]);
const previousFetch=globalThis.fetch;
let requests=0;
const requested=[],published=[];
let releaseSlowMetadata;
const slowMetadata=new Promise(resolve=>{releaseSlowMetadata=resolve;});
let firstResolve,allResolve;
const firstPublished=new Promise(resolve=>{firstResolve=resolve;});
const allPublished=new Promise(resolve=>{allResolve=resolve;});
const unsubscribe=subscribeLogoRegistryEntries(domain=>{
 published.push(domain);
 if(domain==='torikizoku.co.jp')firstResolve();
 if(published.length===3)allResolve();
});
globalThis.fetch=async url=>{
 requests++;requested.push(String(url));
 const domain=String(url).split('/logos/')[1]?.split('/metadata.json')[0];
 const value=String(url).includes('logo-mappings.json')?mappings:
  String(url).includes('index.json')?{version:2,brands}:metadata[domain];
 return {ok:!!value,status:value?200:404,json:async()=>{
  if(domain==='other.example')await slowMetadata;
  return value;
 }};
};
try{
 const catalog=await loadLogoRegistryCatalog();
 assert.ok(catalog);
 await firstPublished;
 assert.equal(getLogoRegistryCatalog(),catalog,'catalog is available before the slowest metadata');
 assert.equal(resolveMappedLogoDomain({brand:'鳥貴族'},{type:'node',id:1}),'torikizoku.co.jp',
  'first store is usable independently of a pending metadata response');
 assert.equal(resolveMappedLogoDomain({brand:'別ブランド'},{type:'node',id:1}),null,
  'pending domain must remain unavailable');
 assert.equal(published.includes('other.example'),false,'other store must not publish early');
 releaseSlowMetadata();
 await allPublished;
 assert.equal(new Set(published).size,3,'each usable domain is published once');
 assert.equal(requests,5,'mapping, index and three mapped metadata files, no per-store requests');
 assert.equal(requested.filter(url=>url.endsWith('/metadata.json')).length,3);
 assert.equal(resolveMappedLogoDomain({brand:'鳥貴族'}, {type:'node',id:1}),'torikizoku.co.jp');
 assert.equal(resolveMappedLogoDomain({name:'鳥貴族'},{type:'node',id:5789646456}),'torikizoku.co.jp',
  'brand-less east shop inherits brand-common registry mapping');
 assert.equal(resolveMappedLogoDomain({brand:'other',name:'鳥貴族'},{type:'node',id:5789646456}),null,
  'present brand must never fall back to name');
 assert.equal(resolveMappedLogoDomain({brand:'Unknown',name:'鳥貴族 松戸店'}, {type:'node',id:1}),null,'brand wins over name');
 assert.equal(resolveMappedLogoDomain({name:'鳥貴族 松戸店'}, {type:'node',id:1}),'torikizoku.co.jp');
 assert.equal(resolveMappedLogoDomain({brand:'鳥貴族'}, {type:'node',id:99}),'other.example','store override');
 assert.equal(resolveMappedLogoDomain({brand:'鳥貴族 松戸店'}, {type:'node',id:1}),null,'exact matching');
 assert.equal(registryLogoChoice('torikizoku.co.jp',true)?.type,'horizontal','symbol missing falls back to horizontal');
 assert.equal(registryLogoChoice('other.example',true)?.type,'symbol');
 assert.equal(registryLogoChoice('avif.example',false)?.ratio,2,'AVIF image ratio from index');
 assert.ok(registryLogoChoice('avif.example',false)?.url.endsWith('/horizontal.avif'));
 assert.equal(registryLogoChoice('avif.example',true)?.type,'horizontal',
  'unsafe symbol extension is skipped and horizontal remains available');
 assert.ok(registryLogoForId('registry:avif.example:horizontal')?.url.endsWith('/horizontal.avif'));
 assert.ok(registryLogoChoice('other.example',true)?.url.endsWith('/symbol.jpg'));
 assert.ok(registryLogoChoice('other.example',false)?.url.endsWith('/horizontal.jpeg'));
 assert.ok(registryLogoForId('registry:other.example:horizontal')?.url.endsWith('/horizontal.jpeg'));
 assert.equal(registryLogoChoice('other.example',false)?.type,'horizontal');
 const reversedChoice=registryLogoChoice('other.example',false,{
  horizontal:{reversed:true,background:'#E6BD35'}
 });
 assert.equal(reversedChoice.id,'registry:other.example:horizontal:r1-E6BD35',
  'boolean true selects the reversed texture variant');
 assert.deepEqual(registryLogoForId(reversedChoice.id)?.display,
  {reversed:true,background:'#E6BD35'},'texture variant roundtrips boolean display');
 assert.equal(registryLogoChoice('other.example',false).id,'registry:other.example:horizontal',
  'boolean false and automatic background preserve the old default texture ID');

 assert.equal(registryLogoForId('registry:bad.example:horizontal'),null);
 assert.equal(registryLogoForId('registry:other.example:symbol')?.ratio,1);
 assert.equal(identifyLogoBrand({brand:'鳥貴族'},{type:'node',id:1}).id,'registry:torikizoku.co.jp');
 const linked=identifyLogoBrand({brand:'鳥貴族','brand:wikidata':'Q123'},{type:'node',id:1});
 assert.equal(linked.id,'wikidata:Q123');
 assert.equal(linked.registryDomain,'torikizoku.co.jp');
 const east=identifyLogoBrand({name:'鳥貴族','brand:wikidata':'Q11675129',level:'5'},
  {type:'node',id:5789646456});
 assert.equal(east.registryDomain,'torikizoku.co.jp');
 const eastFloor=describeRemoteLogoCandidate([{brand:east,level:'5',name:'鳥貴族'}],
  {'building:levels':'6'},24,null,'way/72709448',0,0);
 assert.deepEqual(eastFloor.ids,['registry:torikizoku.co.jp:horizontal'],
  'Ignored QID must not enqueue Wiki; Registry remains eligible');
 assert.deepEqual(eastFloor.fallbacks,{},'no P154-failure gate on Registry');
 const qidStore=[{brand:linked,level:'0',name:'鳥貴族'}];
 const ground=describeRemoteLogoCandidate(qidStore,{'building:levels':'3'},12,null,'way/10',0,0);
 assert.deepEqual(ground.ids,['Q123','registry:torikizoku.co.jp:horizontal']);
 const upper=describeRemoteLogoCandidate([{...qidStore[0],level:'0;1'}],{'building:levels':'3'},12,null,'way/10',0,0);
 assert.deepEqual(upper.ids,['Q123','registry:torikizoku.co.jp:horizontal'],'both independent sources remain eligible');
 const both=identifyLogoBrand({brand:'別ブランド','brand:wikidata':'Q987'},{type:'node',id:1});
 const symbol=describeRemoteLogoCandidate([{brand:both,level:'0;1',name:'別ブランド'}],
  {'building:levels':'3'},12,null,'way/20',0,0);
 assert.deepEqual(symbol.ids,['Q987','registry:other.example:symbol'],'upper group prefers symbol, independent of P154');
 const registryOnly=describeRemoteLogoCandidate([{brand:identifyLogoBrand({brand:'別ブランド'},{type:'node',id:2}),level:'0'}],
  {'building:levels':'3'},12,null,'way/30',0,0);
 assert.deepEqual(registryOnly.ids,['registry:other.example:horizontal']);
 const missing=describeRemoteLogoCandidate([{brand:linked,level:null}],{'building:levels':'3'},12,null,'way/40',0,0);
 assert.deepEqual(missing.ids,[],'no valid level: no image request');
 assert.deepEqual(advanceRemoteLogoCandidates(['Q123'],[],ground.fallbacks),['Q123']);
 assert.deepEqual(advanceRemoteLogoCandidates(ground.ids,['Q123'],ground.fallbacks),
  ['registry:torikizoku.co.jp:horizontal'],'Wiki failure removes only its own request');
 assert.deepEqual(advanceRemoteLogoCandidates(['registry:torikizoku.co.jp:horizontal'],
  ['registry:torikizoku.co.jp:horizontal'],ground.fallbacks),[],'no retry loop on missing registry');
 assert.equal(await loadLogoRegistryCatalog(),catalog,'catalog cached across consumers');
 assert.equal(requests,5,'no redundant requests');
 // A shared building can receive P154 and then a later Registry logo (or vice versa).
 // The first swap removes the original batch slice; later success must update its live mesh.
 const tile={id:'0_0',gridX:0,gridY:0,sizeM:2000};
 const center=tileCenterWgs84(tile),scale=111320*Math.cos(center.latitude*Math.PI/180);
 const coord=(x,z)=>({lat:center.latitude-z/111320,lon:center.longitude+x/scale});
 const building={type:'way',id:880090,version:1,tags:{building:'yes','building:levels':'6'},
  geometry:[[-12,-10],[12,-10],[12,10],[-12,10],[-12,-10]].map(([x,z])=>coord(x,z))};
 const map={tile,elements:[building,
  {type:'node',id:880091,...coord(-3,0),tags:{name:'Commons店',level:'0','brand:wikidata':'Q123'}},
  {type:'node',id:880092,...coord(3,0),tags:{name:'鳥貴族',brand:'鳥貴族',level:'3','brand:wikidata':'Q123'}},
  {type:'node',id:880093,...coord(5,0),tags:{name:'無関係なWiki店舗',level:'5','brand:wikidata':'Q234'}},
  {type:'node',id:880094,...coord(0,1),tags:{name:'磯丸水産',level:'2'}}]};
 const original=buildMap(map,{halfSize:1000});
 const key='way/'+building.id,registry='registry:torikizoku.co.jp:horizontal';
 // Editor previews use the real map-builder candidate planner and the same
 // per-building remote replacement, never a separate P154/Registry painter.
 const editorWay={type:'way',id:881001,version:1,
  tags:{building:'yes','building:levels':'4'},geometry:building.geometry};
 const editorShop={type:'node',id:881002,...coord(-3,0),
  tags:{shop:'convenience',name:'鳥貴族',brand:'鳥貴族','brand:wikidata':'Q123'}};
 const distantShop={type:'node',id:881003,...coord(120,0),
  tags:{shop:'convenience',name:'Unrelated','brand:wikidata':'Q999',level:'0'}};
 const editorMap=buildMap({tile,elements:[editorWay,editorShop,distantShop]},{halfSize:1000});
 const editorFeature=editorMap.mapFeatures.find(f=>f.type==='building'&&f.osmId===editorWay.id);
 const editorShops=editorMap.labels.filter(l=>l.kind==='poi');
 const makeGeometry=({id,positions,normals,colors})=>({id,positions,normals,colors});
 const previewBefore=createBuildingEditorPreview(editorFeature,editorShops,makeGeometry);
 assert.ok(previewBefore?.geometry.length,'Editor constructs a real building mesh');
 assert.deepEqual(previewBefore.logoCandidates,[],
  'Without level, no unrelated or unusable remote images are requested');
 const previewDraft=createBuildingEditorPreview(editorFeature,editorShops,makeGeometry,{
  osmType:'node',osmId:editorShop.id,tags:{...editorShop.tags,level:'0'}
 });
 assert.ok(previewDraft.logoCandidates.includes('Q123'),
  'level draft activates the same Commons candidate planner');
 assert.ok(previewDraft.logoCandidates.includes(registry),
  'level draft activates the same Registry candidate planner');
 assert.equal(previewDraft.logoCandidates.includes('Q999'),false,
  'Outside, unrelated shop is never a preview logo candidate');
 assert.equal(applyBuildingEditorPreviewLogos(previewDraft,['Q999'],makeGeometry),false,
  'An unrelated ready image cannot modify this building');
 assert.equal(previewDraft.buildingSlices.has('way/'+editorWay.id),true,
  'Before upload, the original opaque building still owns its wall');
 assert.equal(applyBuildingEditorPreviewLogos(previewDraft,['Q123',registry],makeGeometry),true);
 assert.equal(previewDraft.buildingSlices.has('way/'+editorWay.id),false,
  'Ready logos remove the original wall, not overlay a second coplanar mesh');
 assert.ok(previewDraft.liveMeshes.has('way/'+editorWay.id));
 assert.ok(previewDraft.texturedFaces.some(f=>f.texture===registry),
  'Registry uses the same shared remote facade geometry as normal map');
 assert.equal(applyBuildingEditorPreviewLogos(previewDraft,['Q123',registry],makeGeometry),false,
  'Once-ready imagery is not repeatedly patched every frame');
 assert.equal(editorShop.tags.level,undefined,'The real OSM node stays unchanged');
 assert.deepEqual(previewBefore.logoCandidates,[],'The left pre-edit preview stays unchanged');
 assert.equal(createLateLogoCandidateIndex(previewDraft.sourceMap,1000)
  .candidates(previewDraft.mapFeatures,'other.example').length,0,
  'Unrelated Registry publication does not invalidate this preview');
 assert.equal(createLateLogoCandidateIndex(previewDraft.sourceMap,1000)
  .candidates(previewDraft.mapFeatures,'torikizoku.co.jp').length,1,
  'Late Registry publication can target the edited building alone');
 const renamed=createBuildingEditorPreview(editorFeature,editorShops,makeGeometry,{
  osmType:'node',osmId:editorShop.id,
  tags:{...editorShop.tags,brand:'Other',name:'Different','brand:wikidata':'Q456',level:'0'}
 });
 assert.ok(renamed.logoCandidates.includes('Q456'),'Brand QID draft reselects a new P154');
 assert.equal(renamed.logoCandidates.includes(registry),false,
  'Changed brand must stop using its prior Registry linkage');
 assert.equal(applyBuildingEditorPreviewLogos(renamed,['Q123',registry],makeGeometry),false,
  'Stale async completion never alters the newest edited preview');
 assert.equal(applyBuildingEditorPreviewLogos(renamed,['Q456'],makeGeometry),true);
 assert.ok(renamed.texturedFaces.some(f=>f.texture==='wikidata:Q456'),
  'P154-only candidate shares the same building overlay path');
 console.log('Editor scoped P154/Registry preview and stale-candidate protection: PASS');
 // A new Registry entry can arrive before a building batch. It must use the
 // same queue as Wiki, without waiting for the map's final ready flag.
 const indexed=createLateLogoCandidateIndex(map,1000);
 assert.ok(indexed,'an available Registry can be indexed independently of map completion');
 const buildingFeature=original.mapFeatures.find(f=>f.type==='building'&&f.osmId===building.id);
 assert.equal(indexed.candidates([], 'torikizoku.co.jp').length,0,'unpublished building is not queued');
 const discovered=indexed.candidates([buildingFeature],'torikizoku.co.jp');
 assert.equal(discovered.length,1,'own building publication releases its Registry candidate');
 assert.ok(discovered[0].ids.includes(registry),'new Registry logo included independently of Wiki');
 const fakePriority=()=>({centers:new Map(),dirty:false});
 const notBuilt={buildingSlices:new Map(),liveMeshes:new Map(),genericPending:new Map(),
  genericReady:new Map(),genericFallbacks:new Map(),genericLogoPriority:fakePriority()};
 assert.deepEqual(enqueueRemoteLogoCandidate(notBuilt,discovered[0],{registryOnly:true}),[],
  'unpublished building leaves its Registry candidate deferred');
 notBuilt.buildingSlices.set(key,{meshIndex:0,start:0,end:18});
 const wikiCandidate={osmKey:key,ids:['Q123'],centerX:0,centerZ:0,fallbacks:{}};
 assert.deepEqual(enqueueRemoteLogoCandidate(notBuilt,wikiCandidate),['Q123'],
  'Wiki uses the common candidate queue');
 assert.deepEqual(enqueueRemoteLogoCandidate(notBuilt,discovered[0],{registryOnly:true}),[registry],
  'Registry appends to Wiki without overwriting it');
 assert.deepEqual(notBuilt.genericPending.get(key),['Q123',registry],
  'both tenants remain pending even if the new Registry arrived late');
 assert.deepEqual(enqueueRemoteLogoCandidate(notBuilt,discovered[0],{registryOnly:true}),[],
  'repeated metadata publication is idempotent');
 notBuilt.genericPending.set(key,[]);
 notBuilt.genericReady.set(key,new Set([registry]));
 assert.deepEqual(enqueueRemoteLogoCandidate(notBuilt,discovered[0],{registryOnly:true}),[],
  'already displayed Registry is not re-queued');
 assert.deepEqual(indexed.candidates([buildingFeature],'unknown.example'),[],
  'unrelated Registry notifications do not enqueue this building');

 const geometry=({id,positions,normals,colors})=>({id,positions,normals,colors});
 const makeWorld=()=>{
  const world={sourceMap:map,meshes:original.meshes.map((mesh,i)=>({...mesh,id:'test:'+i})),
   texturedFaces:[...original.texturedFaces],liveMeshes:new Map(),buildingSlices:new Map(),
   genericReady:new Map()};
  let offset=0;
  for(const batch of original.displayBatches){
   for(const slice of batch.buildingSlices||[])world.buildingSlices.set(slice.osmKey,
    {meshIndex:offset+slice.meshIndex,start:slice.start,end:slice.end});
   offset+=batch.meshes.length;
  }
  return world;
 };
 for(const order of [['Q123',registry],[registry,'Q123']]){
  const world=makeWorld(),slice=world.buildingSlices.get(key);
  const originalMesh=world.meshes[slice.meshIndex];
  const untouchedPng=world.texturedFaces.find(face=>face.texture==='isomaru');
  assert.ok(untouchedPng,'legacy PNG adapter shares the initial wall inlay');
  assert.equal(refreshRemoteLogoBuilding(world,key,['Q234'],geometry),true,'unrelated Wiki tenant');
  assert.equal(world.buildingSlices.has(key),false,
   'opaque original wall slice is removed before presenting the remote image');
  assert.ok(world.liveMeshes.has(key),'only the affected building gets a replacement wall shell');
  assert.notEqual(world.meshes[slice.meshIndex],originalMesh,
   'the original uncut wall is no longer rendered behind the logo');
  const untouched=world.texturedFaces.find(face=>face.texture==='wikidata:Q234');
  assert.ok(untouched,'independent Wiki tenant has a facade');
  assert.equal(refreshRemoteLogoBuilding(world,key,[order[0]],geometry),true,'first tenant overlay');
  const shellAfterFirst=world.liveMeshes.get(key);
  assert.ok(shellAfterFirst?.positions?.length,'normal walls outside the image still exist');
  assert.equal(refreshRemoteLogoBuilding(world,key,[order[1]],geometry),true,'second tenant overlay');
  assert.deepEqual([...world.genericReady.get(key)].sort(),[...order,'Q234'].sort(),'independent sources remain ready');
  assert.equal(world.texturedFaces.find(face=>face.texture==='wikidata:Q234'),untouched,
   'Registry override never rebuilds an unrelated tenant facade');
  assert.equal(world.texturedFaces.find(face=>face.texture==='isomaru'),untouchedPng,
   'Registry and Wiki arrival never replaces an unrelated local PNG face');
  const wikiFaces=world.texturedFaces.filter(face=>face.texture==='wikidata:Q123');
  const registryFaces=world.texturedFaces.filter(face=>face.texture===registry);
  assert.equal(wikiFaces.length,1,'Wiki tenant retained');
  assert.equal(registryFaces.length,1,'Registry tenant displayed');
  // Validate the actual published shell, not only a geometry planner:
  // opaque walls must be absent behind remote upper-floor image inlays.
  // The WGS84 projection slightly changes the wall's horizontal position
  // and angle. Use the actual source footprint edge, not its old flat Z.
  const [edgeA,edgeB]=buildingFeature.points;
  const dx=edgeB[0]-edgeA[0],dz=edgeB[1]-edgeA[1],length=Math.hypot(dx,dz);
  const noWallAcross=(mesh,y)=>{
   for(let i=0;i<mesh.positions.length;i+=9){
    const vertices=[0,3,6].map(j=>unplaceBuildingPoint(buildingFeature.pose,mesh.positions.slice(i+j,i+j+3)));
    const points=vertices.map(([x,y,z])=>[x,z]);
    if(points.some(([x,z])=>Math.abs(dx*(z-edgeA[1])-dz*(x-edgeA[0]))/length>1e-4))continue;
    const along=points.map(([x,z])=>(dx*(x-edgeA[0])+dz*(z-edgeA[1]))/length);
    if(Math.max(...along)-Math.min(...along)<.1)continue;
    const h=vertices.map(v=>v[1]);
    if(Math.min(...h)<y-.01&&Math.max(...h)>y+.01)return false;
   }
   return true;
  };
  const shell=world.liveMeshes.get(key);
  assert.ok(noWallAcross(shell,14),
   'Registry upper-floor image replaces its opaque wall rather than z-fighting');
  assert.ok(noWallAcross(shell,22),
   'independent Wiki upper-floor image uses the same exclusion');
  assert.ok(noWallAcross(shell,10),
   'transitional PNG uses the identical image-to-wall exclusion');
  assert.equal(noWallAcross(shell,6),false,
   'unoccupied floors retain their ordinary wall');
  const maxWikiY=Math.max(...wikiFaces[0].positions.filter((_,i)=>i%3===1));
  assert.ok(maxWikiY<4.1,'Registry overrides shared level three, not unrelated Wiki ground tenant');
  assert.ok([...world.liveMeshes.keys()].every(k=>k===key||k.startsWith(key+'|logo:')),
   'only the affected wall shell and independent tenant overlays are created');
  assert.notEqual(world.liveMeshes.get(key),shellAfterFirst,
   'new logo recomputes only the common wall shell, preserving existing tenant faces');
  const before=world.texturedFaces.slice(),beforeGeometry=new Map(world.liveMeshes);
  assert.equal(refreshRemoteLogoBuilding(world,key,['registry:missing.example:horizontal'],geometry),false,
   'invalid Registry cannot replace a successful tenant');
  assert.deepEqual(world.texturedFaces,before,'failed source preserves all displayed faces');
  assert.deepEqual([...world.liveMeshes],[...beforeGeometry],'failed source preserves overlay geometry');
 }
 // A stalled P154 lookup for a different tenant must never block a ready Registry logo.
 const candidates=['Q259340','registry:hokennomadoguchi.com:horizontal','Q6109053'];
 const checkedIds=[];
 const availability=partitionRemoteLogoCandidates(candidates,id=>{
  checkedIds.push(id);
  return id==='registry:hokennomadoguchi.com:horizontal';
 });
 assert.deepEqual(checkedIds,candidates,'every candidate checked even if earlier ones are pending');
 assert.deepEqual(availability.ready,['registry:hokennomadoguchi.com:horizontal']);
 assert.deepEqual(availability.waiting,['Q259340','Q6109053']);
 assert.deepEqual(partitionRemoteLogoCandidates(availability.waiting,id=>id==='Q259340'),{
  ready:['Q259340'],waiting:['Q6109053']},'a later success can be added independently');
 assert.deepEqual(partitionRemoteLogoCandidates(availability.waiting,()=>false).ready,[],
  'unfinished remote candidates must not generate a sign');
 console.log('Optional logo catalog, priority, level variants, independent readiness and late multi-logo swaps: PASS');
}finally{releaseSlowMetadata();unsubscribe();globalThis.fetch=previousFetch;}

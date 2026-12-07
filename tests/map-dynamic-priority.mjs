#!/usr/bin/env node
// Step 4-B behavioral checks, independent from the frozen Step 3 no-movement
// byte-for-byte comparison in tests/map-nondeg.mjs.
import assert from 'node:assert/strict';
import {shopsInFocusedBuilding} from '../komorebi3d/maps/map-occupants.js';
import {createMapBuildSteps} from '../komorebi3d/maps/map-builder.js';

const lat0=35.78444,lon0=139.90061,metersPerLon=111320*Math.cos(lat0*Math.PI/180);
const point=(x,z)=>({lon:lon0+x/metersPerLon,lat:lat0-z/111320});
const elements=[];
for(let i=0;i<16;i++){
 const x=(i+1)*25,z=0;
 elements.push({type:'way',id:10000+i,tags:{building:'yes',name:'Building '+i},geometry:[
  point(x-5,z-5),point(x+5,z-5),point(x+5,z+5),point(x-5,z+5),point(x-5,z-5)
 ]});
 elements.push({type:'way',id:20000+i,tags:{highway:'residential'},geometry:[
  point(x-5,40),point(x+5,40)
 ]});
}
// Same-name building and distinct same-name POIs retain independent identities.
elements.push({type:'node',id:30001,lat:point(150,0).lat,lon:point(150,0).lon,tags:{shop:'convenience',name:'Building 5'}});
elements.push({type:'node',id:30002,lat:point(425,20).lat,lon:point(425,20).lon,tags:{amenity:'cafe',name:'Standalone POI'}});
elements.push({...elements.at(-2),id:30003,tags:{shop:'convenience',name:'Building 5',level:'1'}});
elements.push({...elements.at(-3),tags:{shop:'convenience',name:'Duplicate ID',level:'9'}});
const map={source:'OpenStreetMap contributors',elements};

function run(positions,splitPreparation=false){
 const gen=createMapBuildSteps(map,{latitude:lat0,longitude:lon0,halfSize:500,priorityX:0,priorityZ:0,timeBatched:true,splitPreparation});
 const eventPhases=[],batches=[],progress=[],published=[],features=[];
 let sawBothBeforeDone=false;
 let focus=positions.default??[0,0];
 let result=gen.next();
 while(!result.done){
  const item=result.value;
  if(item.type==='feature'){
   progress.push(item.processed);
   focus=positions[item.processed]??focus;
   result=gen.next({flush:true,playerX:focus[0],playerZ:focus[1]});
  }else if(item.type==='batch'){
   batches.push(item.batch);
   published.push(...item.batch.labels);features.push(...item.batch.mapFeatures);
   const shops=shopsInFocusedBuilding(features,published,'way:10005');
   if(item.processed<elements.length&&shops.some(x=>x.osmId===30001)&&shops.some(x=>x.osmId===30003))sawBothBeforeDone=true;
   result=gen.next();
  }else if(item.type==='preparation'){
   assert.equal(progress.length,0,'preparation must precede features');
   assert.equal(batches.length,0,'preparation must precede publication');
   result=gen.next();
  }else if(item.type==='priority'){
   eventPhases.push(item.phase);
   result=gen.next();
  }else throw Error('Unexpected event '+item.type);
 }
 assert.deepEqual(progress,Array.from({length:elements.length},(_,i)=>i+1));
 assert.equal(result.value.counts.buildings,16);
 assert.equal(result.value.counts.roads,16);
 assert.equal(result.value.counts.rails,0);
 assert.equal(result.value.mapFeatures.length,32);
 assert.equal(result.value.labels.length,19); // 16 buildings + three distinct POIs
 assert.equal(published.filter(x=>x.kind==='poi'&&x.osmId===30001).length,1);
 assert.equal(published.find(x=>x.kind==='poi'&&x.osmId===30001).name,'Building 5');
 assert.equal(published.filter(x=>x.kind==='poi').length,3);
 if(!positions[1])assert.ok(sawBothBeforeDone,'same-name tenants must appear before map completion');
 const final=result.value;
 assert.equal(final.displayBatches.reduce((count,b)=>count+b.mapFeatures.length,0),final.mapFeatures.length);
 assert.equal(final.displayBatches.reduce((count,b)=>count+b.labels.length,0),final.labels.length);
 assert.deepEqual(new Set(final.displayBatches.flatMap(b=>b.mapFeatures)).size,final.mapFeatures.length);
 assert.deepEqual(new Set(final.displayBatches.flatMap(b=>b.labels)).size,final.labels.length);
 return {final,batches,eventPhases};
}

const stable=run({default:[0,0]});
const split=run({default:[0,0]},true);
assert.deepEqual(split.final,stable.final,'preparation scheduling must preserve complete geometry and identity');
const moved=run({1:[400,0],default:[400,0]});
assert.ok(moved.eventPhases.includes('done'),'400m movement must reprioritize');
const earlyLabels=moved.batches.slice(1,4).flatMap(b=>b.labels.map(l=>l.name));
assert.ok(earlyLabels.includes('Building 15'),'unbuilt far building should move to front');
assert.ok(!stable.batches.slice(1,4).flatMap(b=>b.labels.map(l=>l.name)).includes('Building 15'),
 'initial static order must not already contain far building');

const returned=run({1:[400,0],10:[0,0],default:[0,0]});
assert.equal(returned.eventPhases.filter(phase=>phase==='done').length,2,
 'moving back must reorder again');
for(const actual of [moved,returned]){
 assert.deepEqual(actual.final.counts,stable.final.counts);
 assert.deepEqual(actual.final.labels,stable.final.labels,'final identity-preserved labels must be invariant');
 assert.deepEqual(actual.final.mapFeatures,stable.final.mapFeatures,'final minimap features must be invariant');
}
console.log('Dynamic priority PASS: movement, no duplicate or missing geometry/labels');


 // Independent ordinary-building assets must preserve exact per-building geometry
 // regardless of the requested flush cadence or generation order.
 function buildIndependent(focus,flushEvery,independent){
  const gen=createMapBuildSteps(map,{latitude:lat0,longitude:lon0,halfSize:500,
   priorityX:focus,priorityZ:0,timeBatched:true,plainBuildingReuse:()=>null,
   independentPlainBuildings:independent,diagnoseMeshKinds:true});
  let r=gen.next();
  while(!r.done){
   const v=r.value;
   r=gen.next(v.type==='feature'?{flush:v.processed%flushEvery===0,playerX:focus,playerZ:0}:undefined);
  }
  return r.value;
 }
 function buildingAttributes(result,independent){
  const out=new Map();
  for(const batch of result.displayBatches)for(const s of batch.buildingSlices||[]){
   assert.ok(!out.has(s.osmKey),'duplicate building slice');
   const g=batch.meshes[s.meshIndex];
   assert.ok(g&&s.end>s.start,'valid slice');
   if(independent&&s.plainInput){
    assert.equal(s.start,0);
    assert.equal(s.end,g.positions.length);
    assert.equal(batch.meshKinds[s.meshIndex],'building');
   }
   out.set(s.osmKey,['positions','normals','colors'].map(n=>g[n].slice(s.start,s.end)));
  }
  return out;
 }
 const baseline=buildIndependent(0,7,false);
 const independentA=buildIndependent(0,7,true),independentB=buildIndependent(400,11,true);
 const expected=buildingAttributes(baseline,false);
 assert.equal(expected.size,16);
 for(const actual of [independentA,independentB]){
  const attrs=buildingAttributes(actual,true);
  assert.equal(attrs.size,expected.size);
  assert.ok(actual.displayBatches.some(b=>b.buildingSlices?.some(s=>s.plainInput)));
  for(const [key,value] of expected)assert.deepEqual(attrs.get(key),value);
  assert.deepEqual(actual.counts,baseline.counts);
  assert.deepEqual(actual.labels,baseline.labels);
  assert.deepEqual(actual.mapFeatures,baseline.mapFeatures);
 }
 console.log('Independent building geometry PASS');

{
 const transportMap={elements:[
  {type:'way',id:1,tags:{highway:'residential'},geometry:[point(10,0),point(20,0)]},
  {type:'way',id:2,tags:{highway:'footway'},geometry:[point(40,0),point(50,0)]},
  {type:'way',id:3,tags:{railway:'rail'},geometry:[point(70,0),point(80,0)]}
 ]};
 function transportRun(focus,independent,flush){
  const gen=createMapBuildSteps(transportMap,{latitude:lat0,longitude:lon0,halfSize:500,timeBatched:true,priorityX:focus,independentTransport:independent,diagnoseMeshKinds:true});
  let r=gen.next();while(!r.done)r=gen.next(r.value.type==='feature'?{flush,playerX:focus,playerZ:0}:undefined);
  return r.value;
 }
 const normal=transportRun(0,false,false);
 const a=transportRun(0,true,true),b=transportRun(100,true,false);
 function assets(result){
  const out=new Map();
  for(const batch of result.displayBatches)for(let i=0;i<batch.meshes.length;i++){
   const kind=batch.meshKinds[i];if(!['road','walk','rail'].includes(kind))continue;
   assert.ok(!out.has(kind));out.set(kind,batch.meshes[i]);
   if(batch.transportKeys)assert.equal(batch.transportKeys[i],kind+':way/'+({road:1,walk:2,rail:3}[kind]));
  }
  return out;
 }
 for(const result of [a,b]){
  assert.deepEqual(assets(result),assets(normal));
  assert.equal(assets(result).size,3);
  assert.deepEqual(result.counts,normal.counts);
  assert.deepEqual(result.mapFeatures,normal.mapFeatures);
 }
}
console.log('Transport priority and geometry PASS');

{
 // Ground excavation must remain a whole mesh; individual overlay and
 // parking assets must retain exactly the original rendered triangles.
 const rect=(x,z,w,h)=>[point(x,z),point(x+w,z),point(x+w,z+h),point(x,z+h),point(x,z)];
 const surfaceMap={elements:[
  {type:'way',id:41,tags:{natural:'water'},geometry:rect(-20,-20,40,40)},
  {type:'way',id:42,tags:{landuse:'grass'},geometry:rect(-30,-30,60,60)},
  {type:'way',id:43,tags:{natural:'wood'},geometry:rect(60,60,20,20)},
  {type:'way',id:44,tags:{amenity:'parking'},geometry:rect(100,100,30,30)}
 ]};
 function runSurface(focus,independent,flush){
  const gen=createMapBuildSteps(surfaceMap,{latitude:lat0,longitude:lon0,halfSize:500,timeBatched:true,priorityX:focus,diagnoseMeshKinds:true,independentSurfaces:independent});
  let r=gen.next();while(!r.done)r=gen.next(r.value.type==='feature'?{flush,playerX:focus,playerZ:0}:undefined);
  return r.value;
 }
 function triangles(result){
  const out=[];
  for(const b of result.displayBatches)for(let j=0;j<b.meshes.length;j++){
   const m=b.meshes[j];
   for(let i=0;i<m.positions.length;i+=9)out.push(JSON.stringify([b.meshKinds[j],...['positions','normals','colors'].map(n=>m[n].slice(i,i+9))]));
  }
  return out.sort();
 }
 const baseline=runSurface(0,false,false);
 for(const result of [runSurface(0,true,true),runSurface(200,true,false)]){
  assert.deepEqual(triangles(result),triangles(baseline));
  assert.deepEqual(result.displayBatches[0].meshes,baseline.displayBatches[0].meshes);
  assert.deepEqual(result.displayBatches[0].transportKeys,['terrain:ground']);
  const keys=result.displayBatches.flatMap(b=>b.transportKeys||[]).filter(Boolean).sort();
  assert.deepEqual(keys,['parking:way/44','terrain:ground','terrain:way/42','terrain:way/43']);
  assert.deepEqual(result.counts,baseline.counts);
  assert.deepEqual(result.mapFeatures,baseline.mapFeatures);
 }
}
console.log('Surface and parking geometry PASS');

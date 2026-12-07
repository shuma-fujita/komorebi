#!/usr/bin/env node
import assert from 'node:assert/strict';
import {matchStoreBuildings,withStoreFootprintReuse} from '../komorebi3d/objects/buildings/store-matching.js?v=dual-tag-store-levels-20261206';
{
 const box=(id,x,z,w,h)=>({type:'way',id,tags:{building:'yes'},geometry:[[x,z],[x+w,z],[x+w,z+h],[x,z+h],[x,z]].map(([lon,lat])=>({lon,lat}))});
 const poi=(id,x,z,brand)=>({type:'node',id,lat:z,lon:x,tags:{shop:'yes',brand}});
 const elements=[box(1,25,20,15,20),box(2,25,24,3,4),box(3,41,20,10,20),
  poi(11,26,25,'a'),poi(12,24.5,35,'b'),poi(13,40.5,25,'a'),poi(14,30,30,'b')];
 const project=p=>Array.isArray(p)?p:[p.lon,p.lat];
 const identify=brand=>tags=>tags?.brand===brand?{id:brand}:null;
 const independent=['a','b'].map(brand=>matchStoreBuildings(elements,project,100,identify(brand)));
 const shared=withStoreFootprintReuse(project,()=>['a','b'].map(brand=>matchStoreBuildings(elements,project,100,identify(brand))));
 assert.deepEqual(shared,independent);
 assert.deepEqual([...shared[0].keys()],[2],'smallest footprint wins; ambiguous outside POI remains unmatched');
 assert.deepEqual([...shared[1].keys()],[1],'unique outside match crosses grid boundary');
 assert.equal(shared[1].get(1).length,2);
 elements[4].lon=80;
 assert.equal(matchStoreBuildings(elements,project,100,identify('b')).get(1).length,1,'new build must not reuse stale ownership');
}

import {buildMap} from '../komorebi3d/maps/map-builder.js?v=startup-direct-20261207';
import {identifyLogoBrand,matchLogoBuildings,contiguousLogoGroups} from '../komorebi3d/objects/buildings/logos/osm-adapter.js?v=remove-hidakaya-20261206';
import {hasLocalFacadePng} from '../komorebi3d/maps/map-facade-textures.js?v=startup-direct-20261207';
import {matchFoodBuildings} from '../komorebi3d/objects/buildings/food/osm-adapter.js';
import {applySavedOsmTagChangesToMap} from '../komorebi3d/maps/osm-pending-changes.js';
import {patchLiveGeofabrikMap} from '../komorebi3d/maps/map-live-osm-changes.js?v=remove-hidakaya-20261206';
const lat=35.78444,lon=139.90061,sx=111320*Math.cos(lat*Math.PI/180);
const coord=(x,z)=>({lat:lat-z/111320,lon:lon+x/sx});
const project=p=>[(p.lon-lon)*sx,-(p.lat-lat)*111320];
const building={type:'way',id:880001,tags:{building:'yes','building:levels':'6'},geometry:[[-12,-10],[12,-10],[12,10],[-12,10],[-12,-10]].map(([x,z])=>coord(x,z))};
const poi=(id,name,category,level='2')=>({type:'node',id,...coord(0,0),tags:{name,level,'brand:wikidata':'Q4674469',...category}});
const untaggedPoi=(id,name,category,level='2')=>poi(id,name,{'brand:wikidata':undefined,...category},level);
const map=tenant=>({elements:[building,tenant]});
const build=tenant=>buildMap(map(tenant),{latitude:lat,longitude:lon,halfSize:1000});
// One representative per distinct matching route, not per registered brand.
const cases=[
 ['ドトールコーヒーショップ 松戸店',{amenity:'cafe'},'doutor'],
 ['大黒屋 松戸店',{shop:'pawnbroker'},'daikokuya'],
 ['磯丸水産 松戸駅前店',{office:'company'},'isomaru']
];
for(const [name,category,texture] of cases){
 assert.equal(hasLocalFacadePng(texture),true,name+' fixture must have a registered PNG');
 assert.equal(identifyLogoBrand({name,...category})?.id,texture,name+' with PNG should work without QID');
 const withoutQid=untaggedPoi(880002,name,category);
 assert.equal(build(withoutQid).texturedFaces[0]?.texture,texture,name+' PNG fallback should paint');
 const tenant=poi(880002,name,category);
 assert.equal(identifyLogoBrand(tenant.tags)?.id,texture,name);
 const matches=matchLogoBuildings(map(tenant).elements,project,1000).get(building.id);
 assert.equal(matches?.[0]?.brand.id,texture,name+' matched to footprint');
 const faces=build(tenant).texturedFaces;
 assert.equal(faces.length,1,name+' should paint exactly one storey');
 assert.equal(faces[0].texture,texture);
 assert.equal(faces[0].ownerKey,'way/'+building.id);
 assert.ok(faces[0].positions.every((n,i)=>i%3!==1||(n>=8-1e-8&&n<=12+1e-8)));
}
// Representative Commons-only QID contract: no name fallback, QID is authoritative.
assert.equal(identifyLogoBrand({name:'ローソン'}),null,'Commons-only name cannot activate a legacy PNG');
assert.equal(identifyLogoBrand({name:'ローソン','brand:wikidata':'Q1557223'})?.id,'wikidata:Q1557223');
for(const [name,id] of [['DOUTOR','doutor'],['大黒屋','daikokuya']]){
 assert.equal(identifyLogoBrand({brand:name,'brand:wikidata':'Q4674469'})?.id,id);
 for(const level of ['0','0;1','2']){
  const faces=build(poi(880002,name,{},level)).texturedFaces;
  assert.equal(faces.length,1);
  assert.equal(faces[0].texture,id);
 }
 for(const level of ['','6','1;;2'])assert.equal(build(poi(880002,name,{},level)).texturedFaces.length,0);
}
// A similarly named unrelated restaurant must never claim the Tonichi branding.
assert.notEqual(identifyLogoBrand({name:'とんかつ松乃家'})?.id,'tonkatsuTonichi');
assert.equal(build(poi(880002,'とんかつとん一',{amenity:'restaurant'},'')).texturedFaces.length,0);
assert.equal(build(poi(880002,'とんかつとん一',{amenity:'restaurant'},'6')).texturedFaces.length,0);
// Contiguous groups must stay inside occupied floors, regardless of sign size.
for(const [name,level,low,high] of [
 ['磯丸水産','2;3;4',8,20],['磯丸水産','0;1;2',0,12],['快活CLUB','1;2;3;4',4,20]
]){
 const faces=build(poi(880002,name,{},level)).texturedFaces;
 assert.equal(faces.length,1);
 assert.ok(faces[0].positions.every((v,i)=>i%3!==1||v>=low-1e-8&&v<=high+1e-8));
}
assert.equal(build(poi(880002,'ウエルシア',{shop:'chemist'},'1;2;3;')).texturedFaces.length,1);
assert.equal(build(poi(880002,'ウエルシア',{shop:'chemist'},'1;;3')).texturedFaces.length,0);
const split=build(poi(880002,'磯丸水産',{amenity:'pub'},'0;1;3;4')).texturedFaces;
assert.equal(split.length,2,'Non-contiguous groups keep separate centered logos');
for(const [i,face] of split.entries())assert.ok(face.positions.every((v,j)=>j%3!==1||v>=[0,12][i]-1e-8&&v<=[8,20][i]+1e-8));
assert.deepEqual(contiguousLogoGroups([
 {bottom:9,top:12},{bottom:0,top:3},{bottom:3,top:6}
]).map(g=>[g.bottom,g.top]),[[0,6],[9,12]]);
assert.equal(build(poi(880002,'磯丸水産',{amenity:'pub'},'')).texturedFaces.length,0);
assert.equal(build(poi(880002,'磯丸水産',{amenity:'pub'},'6')).texturedFaces.length,0);
assert.equal(build(untaggedPoi(880002,'知らない店舗',{amenity:'pub'})).texturedFaces.length,0);
const noPoint={...poi(880002,'磯丸水産',{amenity:'pub'}),lat:lat+0.02};
assert.equal(build(noPoint).texturedFaces.length,0);
const mcd=untaggedPoi(880002,'マクドナルド',{amenity:'fast_food'});
assert.equal(hasLocalFacadePng('mcdonalds'),false);
assert.equal(identifyLogoBrand(mcd.tags),null,'Name alone must not activate a removed legacy brand');
assert.equal(identifyLogoBrand({name:'ファミリーマート'}),null,'Commons-only brand still requires QID');
assert.equal(identifyLogoBrand({name:'アコム'}),null,'Acom no longer has a name-only registry');
assert.equal(identifyLogoBrand({name:'アコム','brand:wikidata':'Q4674469'})?.id,'wikidata:Q4674469');
assert.equal(matchFoodBuildings(map(mcd).elements,project,1000).has(building.id),false);
const wikiMcd={...mcd,tags:{...mcd.tags,'brand:wikidata':'Q38076'}};
assert.equal(identifyLogoBrand(wikiMcd.tags)?.id,'wikidata:Q38076');
assert.equal(matchFoodBuildings(map(wikiMcd).elements,project,1000).has(building.id),false);
assert.equal(matchLogoBuildings(map(wikiMcd).elements,project,1000).get(building.id)?.[0]?.brand.id,'wikidata:Q38076');
console.log('Industry-independent logos: category independence, generic Wikidata migration, multi-floor and guards PASS');

// An unrelated business with a similar name must not inherit another logo.
assert.equal(identifyLogoBrand({name:'楽天銀行'}),null);
assert.equal(hasLocalFacadePng('rakutenMobile'),false);
assert.equal(hasLocalFacadePng('manekineko'),false);
assert.equal(hasLocalFacadePng('hidakaya'),false);
assert.equal(identifyLogoBrand({name:'日高屋'}),null);
assert.equal(identifyLogoBrand({name:'日高屋','brand:wikidata':'Q11326050'})?.id,'wikidata:Q11326050');
assert.equal(identifyLogoBrand({brand:'吉野家','brand:wikidata':'Q776272'}),null,'Ignored QID must not activate P154');
assert.equal(identifyLogoBrand({brand:'KFC','brand:wikidata':'Q524757'}),null,'Ignored KFC QID must not activate P154');
assert.equal(identifyLogoBrand({brand:'カラオケ まねきねこ'}),null,'Removed local logo must not match by brand alone');
for(const qid of ['Q11294889','Q88326334'])assert.equal(identifyLogoBrand({brand:'カラオケ まねきねこ','brand:wikidata':qid})?.id,'wikidata:'+qid);
assert.equal(identifyLogoBrand({name:'楽天モバイル'}),null,'Removed local logo must not match by name alone');
// Representative two-tenant saved overlay and live geometry update.
{
const lat=35.78444,lon=139.90061,scale=111320*Math.cos(lat*Math.PI/180);
const coord=(x,z)=>({lat:lat-z/111320,lon:lon+x/scale});
const project=p=>[(p.lon-lon)*scale,-(p.lat-lat)*111320];
const building={type:'way',id:88442211,version:1,
 tags:{building:'yes','building:levels':'6'},
 geometry:[[-12,-9],[12,-9],[12,9],[-12,9],[-12,-9]].map(([x,z])=>coord(x,z))};
const kai={type:'node',id:88442212,version:1,...coord(-3,0),
 tags:{amenity:'internet_cafe',name:'快活CLUB テスト店',level:'1','brand:wikidata':'Q4674469'}};
const bam={type:'node',id:88442213,version:1,...coord(3,0),
 tags:{amenity:'restaurant',name:'バーミヤン テスト店',level:'2','brand:wikidata':'Q4674469'}};
const tile={id:'0_0',gridX:0,gridY:0,sizeM:2000};
const map=(kt=kai.tags,bt=bam.tags)=>({source:'OpenStreetMap contributors',tile,
 elements:[building,{...kai,tags:{...kt}},{...bam,tags:{...bt}}]});
const build=data=>buildMap(data,{latitude:lat,longitude:lon,halfSize:1000});
const saved=globalThis.localStorage,cache=new Map();
globalThis.localStorage={
 get length(){return cache.size;},key(i){return [...cache.keys()][i]??null;},
 getItem(k){return cache.get(k)??null;},setItem(k,v){cache.set(k,String(v));},
 removeItem(k){cache.delete(k);}
};
try{
 cache.set('komorebi3d:osm-tag-changes:v2:node/'+kai.id,JSON.stringify({
  type:'node',id:String(kai.id),osmVersion:null,changes:{level:'3'},tags:null,baseTags:null}));
 const old=map(),next=map();
 assert.equal(applySavedOsmTagChangesToMap(old,{source:'old'}),0);
 assert.equal(applySavedOsmTagChangesToMap(next,{source:'new'}),1);
 assert.ok(build(next).texturedFaces.find(f=>f.texture==='kaikatsu').positions
  .every((v,i)=>i%3!==1||v>=12-1e-8&&v<=16+1e-8));
}finally{
 if(saved===undefined)delete globalThis.localStorage;
 else globalThis.localStorage=saved;
}
const data=map(),original=build(data);
const world={ready:true,sourceMap:data,
 meshes:original.meshes.map((m,i)=>({...m,id:'test:'+i})),
 texturedFaces:[...original.texturedFaces],liveMeshes:new Map(),
 buildingSlices:new Map(),labels:original.labels,mapFeatures:original.mapFeatures};
let offset=0;
for(const batch of original.displayBatches){
 for(const s of batch.buildingSlices||[])world.buildingSlices.set(s.osmKey,
  {meshIndex:offset+s.meshIndex,start:s.start,end:s.end});
 offset+=batch.meshes.length;
}
const geometry=({id,positions,normals,colors})=>({id,positions,normals,colors});
assert.equal(patchLiveGeofabrikMap(world,{type:'node',id:bam.id,
 version:1,changes:{level:'4'}},geometry).applied,true);
assert.ok(world.texturedFaces.find(f=>f.texture==='bamiyan').positions
 .every((v,i)=>i%3!==1||v>=16-1e-8&&v<=20+1e-8));
assert.equal(patchLiveGeofabrikMap(world,{type:'node',id:kai.id,
 version:1,changes:{name:'別店舗',brand:'別店舗'}},geometry).applied,true);
assert.deepEqual(world.texturedFaces.map(f=>f.texture),['bamiyan']);
}

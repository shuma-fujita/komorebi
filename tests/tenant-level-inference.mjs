#!/usr/bin/env node
import assert from 'node:assert/strict';
import {inferBuildingLevelsFromTenants} from '../komorebi3d/maps/map-tenant-levels.js';
import {resolveStorePaint} from '../komorebi3d/objects/buildings/store-levels.js';
import {buildMap} from '../komorebi3d/maps/map-builder.js';

const point=(x,z)=>({lat:-z/111320,lon:x/111320});
const building=(id,tags={},x=0,z=0,width=12)=>({
 type:'way',id,tags:{building:'yes',...tags},
 geometry:[point(x,z),point(x+width,z),point(x+width,z+width),point(x,z+width),point(x,z)]
});
const tenant=(x,z,level,tags={})=>({type:'node',id:Math.floor(x*1000+z*100),
 ...point(x,z),tags:{shop:'massage',level,...tags}});
const project=p=>[p.lon*111320,-p.lat*111320];
const wayId=72570799;
const fam=tenant(3,3,'0',{shop:'convenience',name:'ファミリーマート'});
const goo=tenant(5,5,'1',{shop:'massage',name:'グーイット'});
const data=[building(wayId),fam,goo];
assert.equal(inferBuildingLevelsFromTenants(data,project,250).get(wayId),2);
assert.equal(inferBuildingLevelsFromTenants([building(1),tenant(3,3,'2')],project,250).get(1),3);
assert.equal(inferBuildingLevelsFromTenants([building(1),tenant(30,30,'3')],project,250).has(1),false);
assert.equal(inferBuildingLevelsFromTenants([building(1),tenant(3,3,'B1')],project,250).has(1),false);
for(const value of ['1;2;3;','1;2;3;;','1;2;3; ;']){
 const data=[building(1),tenant(3,3,'0'),tenant(5,5,value)];
 assert.equal(inferBuildingLevelsFromTenants(data,project,250).get(1),4);
 assert.equal(buildMap({elements:data},{latitude:0,longitude:0,halfSize:250}).mapFeatures.find(f=>f.osmId===1).height,16);
 assert.equal(data[2].tags.level,value);
}
for(const value of ['1;;3','1;abc;3','1;;3;',';']){
 assert.equal(inferBuildingLevelsFromTenants([building(1),tenant(3,3,value)],project,250).has(1),false);
}
const nested=inferBuildingLevelsFromTenants([building(1,{},0,0,20),building(2,{},5,5,6),tenant(6,6,'1')],project,250);
assert.equal(nested.has(1),false);
assert.equal(nested.get(2),2);

const family={id:'familymart',sign:null,stripes:[]};
const paint=(tags,height,inferred)=>resolveStorePaint([{brand:family,level:'0'}],tags,height,inferred)
 .map(s=>[s.bottom,s.top]);
assert.deepEqual(paint({},8,2),[[0,4]]);
assert.deepEqual(resolveStorePaint([{brand:family,level:'1;2;3;'}],{},16,4).map(s=>[s.bottom,s.top]),[[4,8],[8,12],[12,16]]);
assert.deepEqual(paint({height:'8','building:levels':'2'},8,null),[[0,4]]);
assert.deepEqual(paint({},4,null),[],'Missing building floor metadata cannot trigger a whole-wall fallback');
const other={id:'other'};
const resolve=(level)=>resolveStorePaint([{brand:family,level}],{'building:levels':'4'},16);
for(const level of [undefined,'','1;;2','4','0;4','-1'])assert.deepEqual(resolve(level),[]);
assert.deepEqual(resolve('0;2').map(s=>[s.bottom,s.top]),[[0,4],[8,12]]);
assert.deepEqual(resolve('-1;0').map(s=>[s.bottom,s.top]),[[0,4]]);
assert.deepEqual(resolveStorePaint([{brand:family,level:''},{brand:other,level:'1'}],{'building:levels':'4'},16).map(s=>[s.brand.id,s.bottom,s.top]),[['other',4,8]]);
assert.deepEqual(resolveStorePaint([{brand:family,level:'0;1'},{brand:other,level:'1;2'}],{'building:levels':'4'},16).map(s=>[s.brand.id,s.bottom,s.top]),[['familymart',0,4],['other',8,12]]);

const run=(tags)=>buildMap({elements:[building(wayId,tags),fam,goo]},
 {latitude:0,longitude:0,halfSize:250});
assert.equal(run({}).mapFeatures.find(f=>f.osmId===wayId).height,8);
assert.equal(run({height:'9'}).mapFeatures.find(f=>f.osmId===wayId).height,9);
assert.equal(run({'building:levels':'2'}).mapFeatures.find(f=>f.osmId===wayId).height,8);
console.log('Tenant level inference: height inference and trailing separator tests PASS');

// Dual-tagged building/shops and explicit single-storey fallback.
const dual={brand:family,sameBuilding:true,facility:true};
const spans=(stores,tags,height,inferred=null)=>resolveStorePaint(stores,tags,height,inferred).map(s=>[s.bottom,s.top]);
assert.deepEqual(spans([dual],{},4),[[0,4]]);
assert.deepEqual(spans([dual],{'building:levels':'2'},6),[[0,3],[3,6]]);
assert.deepEqual(spans([{...dual,level:'1'}],{'building:levels':'2'},6),[[3,6]]);
assert.deepEqual(spans([{...dual,level:'bad'}],{},4),[]);
assert.deepEqual(spans([{...dual,level:'-1'}],{'building:levels':'1'},3),[]);
assert.deepEqual(spans([{...dual,hasOtherFacilities:true}],{},4),[]);
assert.deepEqual(spans([{brand:family}],{'building:levels':'1'},3),[[0,3]]);
assert.deepEqual(spans([{brand:family}],{},4,1),[]);
const standalone=building(283311999,{shop:'convenience','brand:wikidata':'Q259340'});
const result=buildMap({elements:[standalone]},{latitude:0,longitude:0,halfSize:250});
assert.ok(result.displayBatches.flatMap(b=>b.genericLogoCandidates||[]).some(c=>c.osmKey==='way/283311999'&&c.ids.includes('Q259340')));
assert.equal(standalone.tags.level,undefined);
const conflict=buildMap({elements:[standalone,tenant(3,3,undefined)]},{latitude:0,longitude:0,halfSize:250});
assert.ok(!conflict.displayBatches.flatMap(b=>b.genericLogoCandidates||[]).some(c=>c.ids.includes('Q259340')));

// Both floor sources must use the same geometry, including tall buildings.
for(const count of [1,2,15,16,44,45]){
 const explicit=buildMap({elements:[building(1,{'building:levels':String(count)})]},{latitude:0,longitude:0,halfSize:250});
 const inferred=buildMap({elements:[building(1),tenant(3,3,String(count-1))]},{latitude:0,longitude:0,halfSize:250});
 assert.equal(explicit.mapFeatures.find(f=>f.osmId===1).height,count*4);
 assert.equal(inferred.mapFeatures.find(f=>f.osmId===1).height,explicit.mapFeatures.find(f=>f.osmId===1).height);
}

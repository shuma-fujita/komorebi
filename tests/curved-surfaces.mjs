import assert from 'node:assert/strict';
import {createMapCoordinates} from '../komorebi3d/maps/map-coordinates.js';
import {surfaceTriangles} from '../komorebi3d/maps/curved-surfaces.js';
import {localToEcef,localToGeodetic} from '../engine/universe/coordinates/wgs84.js';
import {buildMap} from '../komorebi3d/maps/map-builder.js';
import {LAND_Y,WATER_Y} from '../komorebi3d/maps/terrain-surfaces.js';
const near=(a,b,t,msg)=>assert.ok(Math.abs(a-b)<=t,msg+': '+a+' != '+b);
const tile=(x,y)=>({id:x+'_'+y,gridX:x,gridY:y,sizeM:2000});
const m=createMapCoordinates(tile(0,0)),n=createMapCoordinates(tile(1,0));
const vector=([x,y,z])=>({x,y,z});
for(const z of [-1000,-900,0,900,1000]){
 const a=localToEcef(vector(m.gridToSurface([1000,0,z])),m.frame);
 const b=localToEcef(vector(n.gridToSurface([-1000,0,z])),n.frame);
 near(Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z),0,1e-7,'shared grid edge');
}
for(const x of [-1000,-500,0,500,1000])for(const z of [-1000,0,1000]){
 const p=m.localToSurface([x,0,z]);
 const g=localToGeodetic(vector(p),m.frame);
 near(g.height,0,1e-7,'ellipsoid');
 const back=m.xy(m.osmAt(x,z));near(back[0],x,1e-7,'east roundtrip');near(back[1],z,1e-7,'south roundtrip');
}
near(m.surfaceY(1000,0),-.0783,.001,'curvature');
function area2(a,b,c){
 const u=b.map((v,i)=>v-a[i]),v=c.map((w,i)=>w-a[i]);
 return Math.hypot(u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]);
}
for(const triangle of [[[-1000,0,-1000],[-1000,0,1000],[1000,0,1000]],[[0,-1,-1000],[0,0,-1000],[0,0,1000]],[[0,0,0],[200,0,1],[150,0,20]]]){
 const ts=[...surfaceTriangles(...triangle)];let total=0;
 for(const t of ts){total+=area2(...t);for(const axis of [0,2])assert.ok(Math.max(...t.map(p=>p[axis]))-Math.min(...t.map(p=>p[axis]))<=100+1e-7);}
 near(total,area2(...triangle),1e-6,'area conservation');
}
const land=m.gridToSurface([1000,0,1000]),water=m.gridToSurface([1000,-1,1000]);
near(Math.hypot(...land.map((v,i)=>v-water[i])),1,1e-8,'water depth');
const ring=pts=>[...pts,pts[0]].map(([x,z])=>m.osmAt(x,z));
const map={tile:tile(0,0),elements:[
 {type:'way',id:1,tags:{natural:'water'},geometry:ring([[-200,-200],[200,-200],[200,200],[-200,200]])},
 {type:'way',id:2,tags:{highway:'residential'},geometry:[m.osmAt(-800,-500),m.osmAt(800,-500)]}
]};
const original=JSON.stringify(map);
const built=buildMap(map,{halfSize:1000,independentSurfaces:true,independentTransport:true});
assert.equal(JSON.stringify(map),original);
assert.equal(built.displayBatches[0].meshes.length,1);
assert.equal(built.displayBatches[0].transportKeys[0],'terrain:ground');
const floor=built.displayBatches[0].meshes[0];
assert.ok(floor.positions.length>18);
let wet=0,dry=0;
for(let i=0;i<floor.positions.length;i+=3){
 const g=localToGeodetic(vector(floor.positions.slice(i,i+3)),m.frame);
 if(Math.abs(g.height-WATER_Y)<1e-6)wet++;
 else if(Math.abs(g.height-LAND_Y)<1e-6)dry++;
 else {
 // Riverbank triangles have intermediate heights when clipped.
 assert.ok(g.height>=WATER_Y-1e-6&&g.height<=LAND_Y+1e-6,'unexpected floor height '+g.height);
 }
}
assert.ok(wet&&dry);
const road=built.displayBatches.flatMap(b=>b.meshes.filter((_,i)=>b.transportKeys?.[i]==='road:way/2'))[0];
assert.ok(road.positions.length>18);
for(let i=0;i<road.positions.length;i+=3){
 const [x,y,z]=road.positions.slice(i,i+3);near(y-m.surfaceY(x,z),.047,1e-8,'road offset');
}
console.log('Curved OSM surfaces PASS: shared edge, exact ellipsoid heights, area, water depth, one ground mesh and road conformity.');

import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {terrainKind,terrainPolygons,terrainTriangles,TERRAIN_STYLES,excavationParts,LAND_Y,WATER_Y,WATER_DEPTH_M} from '../komorebi3d/maps/terrain-surfaces.js';
import {buildMap} from '../komorebi3d/maps/map-builder.js';

const lat=35.78444,lon=139.90061,scale=111320*Math.cos(lat*Math.PI/180);
const point=(x,z)=>({lon:lon+x/scale,lat:lat-z/111320});
const xy=p=>[(p.lon-lon)*scale,-(p.lat-lat)*111320];
const ring=(points)=>[...points,points[0]].map(([x,z])=>point(x,z));
const rect=(x0,z0,x1,z1)=>ring([[x0,z0],[x1,z0],[x1,z1],[x0,z1]]);
const water={type:'relation',id:1,tags:{type:'multipolygon',natural:'water'},polygons:[
 {outer:rect(-40,-40,40,40),inners:[rect(-5,-5,5,5)]},
 {outer:rect(10,10,15,15),inners:[]}
]};
const polygon=terrainPolygons(water,xy)[0];
const triangles=[...terrainTriangles(polygon,20)];
const area=t=>Math.abs((t[1][0]-t[0][0])*(t[2][1]-t[0][1])-(t[1][1]-t[0][1])*(t[2][0]-t[0][0]))/2;
assert.ok(Math.abs(triangles.reduce((n,t)=>n+area(t),0)-1500)<.001,'tile area minus island');
for(const t of triangles){
 assert.ok(t.flat().every(v=>Number.isFinite(v)&&Math.abs(v)<=20+1e-8));
 const cx=t.reduce((s,p)=>s+p[0],0)/3,cz=t.reduce((s,p)=>s+p[1],0)/3;
 assert.ok(Math.abs(cx)>=5||Math.abs(cz)>=5,'no triangles in hole');
}
const concave={outer:[[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]],holes:[]};
assert.ok(Math.abs([...terrainTriangles(concave,20)].reduce((n,t)=>n+area(t),0)-51)<1e-8);
assert.equal(terrainPolygons({...water,polygons:[{outer:rect(-10,-10,10,10),inners:[[point(1,1)]]}]},xy).length,0);
assert.equal(terrainKind({waterway:'river'}),null);
assert.equal(terrainKind({man_made:'bridge'}),null);
assert.equal(terrainKind({natural:'water',area:'no'}),null);
assert.equal(terrainPolygons({type:'way',tags:{natural:'water'},geometry:rect(0,0,2,2).slice(0,-1)},xy).length,0);
const way=(id,tags)=>({type:'way',id,tags,geometry:rect(-8,-8,8,8)});
const elements=[water,way(2,{landuse:'grass'}),way(3,{landuse:'farmland'}),way(4,{natural:'wood'}),way(5,{natural:'sand'}),
 {type:'way',id:6,tags:{highway:'residential',bridge:'yes'},geometry:[point(-20,0),point(20,0)]}];
const original=JSON.stringify(elements);
const result=buildMap({elements},{halfSize:20});
assert.equal(JSON.stringify(elements),original,'source must stay untouched');
assert.equal(result.counts.roads,1);
assert.equal(result.mapFeatures.length,1,'no new minimap/collision feature contract');
const ys=new Set(result.meshes.flatMap(m=>m.positions.filter((_,i)=>i%3===1)));
const styles=Object.values(TERRAIN_STYLES);
assert.ok(styles.every(s=>ys.has(s.y)&&s.y<.012));
assert.ok(styles.slice(0,-1).every((s,i)=>s.y>LAND_Y&&(i===0||s.y>styles[i-1].y)));
assert.equal(LAND_Y-WATER_Y,WATER_DEPTH_M);
for(const mesh of result.meshes){
 for(let i=0;i<mesh.positions.length;i+=9){
  if(styles.some(s=>s.y===mesh.positions[i+1])&&mesh.positions[i+1]===mesh.positions[i+4]&&mesh.positions[i+1]===mesh.positions[i+7]){
   assert.ok(mesh.normals[i+1]>.999,'terrain normal points up');
  }
 }
}
// Independent analytical areas and perimeters for overlaps, shared edges,
// holes, crossing diagonals, tile edges, and fully flooded tiles.
const pRect=(x0,z0,x1,z1)=>({outer:[[x0,z0],[x1,z0],[x1,z1],[x0,z1]],holes:[]});
function measure(water,half){
 const parts=[...excavationParts(water,half)];
 const total=key=>parts.flatMap(p=>p[key]||[]).reduce((s,t)=>s+area(t),0);
 const bankLength=parts.filter(p=>p.bank).reduce((s,{bank:[a,b]})=>s+Math.hypot(a[0]-b[0],a[1]-b[1]),0);
 return [total('land'),total('water'),bankLength];
}
function near(actual,expected){assert.ok(Math.abs(actual-expected)<1e-6,actual+' != '+expected);}
for(const [water,expected] of [
 [[pRect(-5,-5,5,5),pRect(0,-5,10,5)],[1450,150,50]],
 [[pRect(-5,-5,0,5),pRect(0,-5,5,5)],[1500,100,40]],
 [[pRect(-5,-5,5,5),pRect(-5,-5,5,5)],[1500,100,40]],
 [[{...pRect(-10,-10,10,10),holes:[pRect(-2,-2,2,2).outer]}],[1216,384,96]],
 [[pRect(-30,-5,30,5)],[1200,400,80]],
 [[pRect(-30,-30,30,30)],[0,1600,0]],
 [[{outer:[[0,0],[10,0],[5,10]],holes:[]},{outer:[[0,5],[10,5],[5,-5]],holes:[]}],[1531.25,68.75,NaN]]
]){
 const actual=measure(water,20);
 expected.forEach((v,i)=>{if(Number.isFinite(v))near(actual[i],v);});
}
near([...terrainTriangles(pRect(-10,-10,10,10),20,[pRect(-5,-5,5,5)])].reduce((n,t)=>n+area(t),0),300);
const dir='komorebi3d/maps/data/tiles-2km-geofabrik';
const idx=JSON.parse(readFileSync(dir+'/index.json','utf8'));
const live=JSON.parse(readFileSync(dir+'/'+idx.tiles['0_0'],'utf8'));
let polygons=0,waterCount=0;
for(const e of live.elements){
 for(const p of terrainPolygons(e,xy)){
  const ts=[...terrainTriangles(p,1000)];
  if(ts.length){polygons++;if(terrainKind(e.tags)==='water')waterCount++;}
  assert.ok(ts.every(t=>t.flat().every(v=>Number.isFinite(v)&&Math.abs(v)<=1000+1e-7)));
 }
}
assert.ok(waterCount>0,'published tile must have visible water polygons');
console.log('Terrain PASS: holes, concavity, clipping, winding, priorities, unchanged source, live polygons='+polygons+', water='+waterCount);

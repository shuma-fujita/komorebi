// Step 2: flat OSM surface shapes. Keep source geometry intact; clipping is
// rendering-only. No engine dependencies, water-width inference or tree meshes.
export const TERRAIN_STYLES=Object.freeze({
 grass:Object.freeze({color:0xa4bd80,y:-.18}),
 farmland:Object.freeze({color:0xb5b27c,y:-.14}),
 forest:Object.freeze({color:0x63865c,y:-.10}),
 sand:Object.freeze({color:0xd9c7a0,y:-.06}),
 water:Object.freeze({color:0x6caccb,y:-.02})
});
export function terrainKind(tags={}){
 if(tags.area==='no')return null;
 if(tags.natural==='water'||tags.waterway==='riverbank')return 'water';
 if(['sand','beach'].includes(tags.natural))return 'sand';
 if(tags.natural==='wood'||tags.landuse==='forest')return 'forest';
 if(tags.landuse==='farmland')return 'farmland';
 if(tags.natural==='grassland'||tags.landuse==='grass')return 'grass';
 return null;
}
const same=(a,b)=>a[0]===b[0]&&a[1]===b[1];
function projectRing(raw,xy){
 if(!Array.isArray(raw)||raw.length<4||raw.some(p=>!Number.isFinite(p?.lat)||!Number.isFinite(p?.lon)))return null;
 const points=raw.map(xy);
 if(points.some(p=>!p.every(Number.isFinite))||!same(points[0],points.at(-1)))return null;
 const ring=points.filter((p,i)=>i===0||!same(p,points[i-1]));
 ring.pop();
 return ring.length>=3?ring:null;
}
export function terrainPolygons(element,xy){
 if(!terrainKind(element.tags))return [];
 const records=element.type==='way'?[{outer:element.geometry,inners:[]}]:
  element.type==='relation'&&element.tags?.type==='multipolygon'&&Array.isArray(element.polygons)?element.polygons:[];
 const result=[];
 for(const record of records){
  const outer=projectRing(record?.outer,xy);
  if(!outer||!Array.isArray(record.inners))continue;
  const holes=record.inners.map(r=>projectRing(r,xy));
  if(holes.some(r=>!r))continue; // Never silently fill a malformed hole.
  result.push({outer,holes});
 }
 return result;
}
// Scan-convert valid polygons into trapezoids between consecutive vertex Z
// levels. Even-odd pairing handles concavities and holes without bridging
// rings or adding a triangulation library. Clip each convex cell to the map.
const cross=(a,b,c)=>(b[0]-a[0])*(c[1]-a[1])-(b[1]-a[1])*(c[0]-a[0]);
function clipX(points,bound,keep){
 const result=[];
 for(let i=0;i<points.length;i++){
  const a=points[i],b=points[(i+1)%points.length],inside=keep(a[0],bound),next=keep(b[0],bound);
  if(inside)result.push(a);
  if(inside!==next)result.push([bound,a[1]+(b[1]-a[1])*(bound-a[0])/(b[0]-a[0])]);
 }
 return result;
}
export function* terrainTriangles({outer,holes},half){
 if(!Number.isFinite(half)||half<=0)return;
 const rings=[outer,...holes],edges=[],levels=new Set([-half,half]);
 for(const ring of rings)for(let i=0;i<ring.length;i++){
  const a=ring[i],b=ring[(i+1)%ring.length];
  if(a[1]>-half&&a[1]<half)levels.add(a[1]);
  if(a[1]===b[1])continue;
  const [lo,hi]=a[1]<b[1]?[a,b]:[b,a];
  if(hi[1]<=-half||lo[1]>=half)continue;
  edges.push({lo,hi});
 }
 const zs=[...levels].sort((a,b)=>a-b);
 edges.sort((a,b)=>a.lo[1]-b.lo[1]);
 const xAt=({lo,hi},z)=>lo[0]+(hi[0]-lo[0])*(z-lo[1])/(hi[1]-lo[1]);
 let cursor=0,active=[];
 for(let i=1;i<zs.length;i++){
  const low=zs[i-1],high=zs[i],mid=low+(high-low)/2;
  active=active.filter(e=>e.hi[1]>mid);
  while(cursor<edges.length&&edges[cursor].lo[1]<mid){
   const edge=edges[cursor++];
   if(edge.hi[1]>mid)active.push(edge);
  }
  active.sort((a,b)=>xAt(a,mid)-xAt(b,mid));
  if(active.length%2)return; // Malformed ring; stop rather than inventing a fill.
  for(let j=0;j<active.length;j+=2){
   const l=active[j],r=active[j+1];
   let cell=[[xAt(l,low),low],[xAt(r,low),low],[xAt(r,high),high],[xAt(l,high),high]];
   cell=clipX(cell,-half,(x,b)=>x>=b);
   cell=clipX(cell,half,(x,b)=>x<=b);
   for(let k=1;k+1<cell.length;k++){
    const a=cell[0],b=cell[k],c=cell[k+1],area=cross(a,b,c);
    if(Math.abs(area)<=1e-9)continue;
    // X/Z winding must be clockwise to produce upward Y normals.
    yield area>0?[a,c,b]:[a,b,c];
   }
  }
 }
}
export function paintTerrain(mesh,element,xy,half,tri){
 const kind=terrainKind(element.tags);
 if(!kind)return;
 const {color,y}=TERRAIN_STYLES[kind];
 for(const polygon of terrainPolygons(element,xy)){
  for(const triangle of terrainTriangles(polygon,half)){
   const [a,b,c]=triangle.map(([x,z])=>[x,y,z]);
   tri(mesh,a,b,c,color);
  }
 }
}

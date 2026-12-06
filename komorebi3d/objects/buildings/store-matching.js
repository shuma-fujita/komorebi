// Shared POI-to-OSM-footprint matcher: smallest containing building wins.
// A POI outside all footprints may match only one unique nearby building.
import {BUILDING_POI_OUTSIDE_TOLERANCE_METRES} from '../../maps/building-poi-match-const.js?v=shared-outside-1m-20261119';
function inside(point,points){
 const [x,z]=point;let result=false;
 for(let i=0,j=points.length-1;i<points.length;j=i++){
  const [ax,az]=points[i],[bx,bz]=points[j];
  const cross=(x-ax)*(bz-az)-(z-az)*(bx-ax);
  if(Math.abs(cross)<1e-7&&x>=Math.min(ax,bx)-1e-7&&x<=Math.max(ax,bx)+1e-7&&z>=Math.min(az,bz)-1e-7&&z<=Math.max(az,bz)+1e-7)return true;
  if((az>z)!==(bz>z)&&x<(bx-ax)*(z-az)/(bz-az)+ax)result=!result;
 }
 return result;
}
function outsideDistance(point,poly){
 let closest=Infinity;
 for(let i=0;i<poly.length;i++){
  const a=poly[i],b=poly[(i+1)%poly.length],dx=b[0]-a[0],dz=b[1]-a[1];
  const t=Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dz)/(dx*dx+dz*dz||1)));
  closest=Math.min(closest,Math.hypot(point[0]-a[0]-dx*t,point[1]-a[1]-dz*t));
 }
 return closest;
}
export function matchStoreBuildings(elements,project,halfSize,identifyBrand){
 const buildings=[];
 for(const element of elements){
  if(element.type!=='way'||!element.tags?.building||element.tags.building==='no'||!Array.isArray(element.geometry)||element.geometry.length<4)continue;
  const points=element.geometry.map(project);
  if(Math.hypot(points[0][0]-points.at(-1)[0],points[0][1]-points.at(-1)[1])>.5)continue;
  points.pop();if(points.length<3)continue;
  let twice=0;for(let i=0,j=points.length-1;i<points.length;j=i++)twice+=points[j][0]*points[i][1]-points[i][0]*points[j][1];
  const area=Math.abs(twice)/2;if(area<3||area>35000)continue;
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  if(minX>halfSize||maxX< -halfSize||minZ>halfSize||maxZ< -halfSize)continue;
  buildings.push({id:element.id,points,area,minX,maxX,minZ,maxZ});
 }
 const matched=new Map(),facilityOwners=new Map(),buildingById=new Map(buildings.map(b=>[b.id,b])),tolerance=BUILDING_POI_OUTSIDE_TOLERANCE_METRES;
 for(const element of elements){
  const brand=identifyBrand(element.tags,element);
  const facility=['shop','amenity','tourism','office','leisure','healthcare'].some(k=>element.tags?.[k]);
  if(!brand&&!facility)continue;
  const own=element.type==='way'?buildingById.get(element.id):null;
  // OSM shops may be mapped as an area (way), not only as a node.
  // Reuse the same smallest-containing-footprint ownership policy.
  let point=null;
  if(element.type==='node'&&Number.isFinite(element.lat)&&Number.isFinite(element.lon))
   point=project(element);
  else if(element.type==='way'&&Array.isArray(element.geometry)&&element.geometry.length>=3){
   const coords=element.geometry.filter(p=>Number.isFinite(p.lat)&&Number.isFinite(p.lon));
   if(coords.length<3)continue;
   const vertices=coords.length>3&&coords[0].lat===coords.at(-1).lat&&coords[0].lon===coords.at(-1).lon?coords.slice(0,-1):coords;
   const projected=vertices.map(project);
   point=[projected.reduce((sum,p)=>sum+p[0],0)/projected.length,
    projected.reduce((sum,p)=>sum+p[1],0)/projected.length];
  }
  if(!own&&(!point||Math.abs(point[0])>halfSize||Math.abs(point[1])>halfSize))continue;
  let owner=own||null;
  if(!own)for(const b of buildings){
   if(point[0]<b.minX||point[0]>b.maxX||point[1]<b.minZ||point[1]>b.maxZ)continue;
   if(inside(point,b.points)&&(!owner||b.area<owner.area))owner=b;
  }
  if(!owner&&tolerance>0){
   const near=buildings.filter(b=>point[0]>=b.minX-tolerance&&point[0]<=b.maxX+tolerance&&point[1]>=b.minZ-tolerance&&point[1]<=b.maxZ+tolerance&&outsideDistance(point,b.points)<=tolerance);
   if(near.length===1)owner=near[0];
  }
  if(!owner)continue;
  if(!facilityOwners.has(owner.id))facilityOwners.set(owner.id,new Set());
  facilityOwners.get(owner.id).add(element.type+'/'+element.id);
  if(!brand)continue;
  if(!matched.has(owner.id))matched.set(owner.id,[]);
  matched.get(owner.id).push({brand,sameBuilding:Boolean(own),facility:facility,level:element.tags?.level,wikidata:element.tags?.['brand:wikidata'],
   name:String(element.tags?.['name:ja']||element.tags?.name||element.tags?.['brand:ja']||element.tags?.brand||'').trim()});
 }
 for(const [id,stores] of matched)for(const store of stores)store.hasOtherFacilities=facilityOwners.get(id).size>1;
 return matched;
}

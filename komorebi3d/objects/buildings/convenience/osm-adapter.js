export {resolveStorePaint as resolveConveniencePaint} from '../store-levels.js?v=shared-floor-20261126';
import {BUILDING_POI_OUTSIDE_TOLERANCE_METRES} from '../../../maps/building-poi-match-const.js?v=shared-outside-1m-20261119';
// OSM adapter: brand matching, OSM floor metadata and legacy storefront walls.
import {CONVENIENCE_DOOR_WIDTH_M} from './const.js?v=convenience-one-sign-v3-20261112';
import {convenienceRoofColor,paintConvenienceGlazing,paintConvenienceSign,entranceLogoSize} from './common.js?v=occupancy-facade-modes-v1-20261123';
import {sevenEleven} from './seven-eleven.js?v=seven-sign-green-bands-v2-20261112';
import {lawsonStore100} from './lawson-store100.js?v=lawson-storefront-20261119';
import {ministop} from './ministop.js?v=ministop-white-logo-v2-20261112';
import {getFacadeImageAspectRatio,getMinistopFacadePalette} from '../../../maps/map-facade-textures.js?v=commons-aspect-recovery-v1-20261129';
// Distance tolerance in centimetres; edit 100 to adjust the allowed POI offset.
export const CONVENIENCE_MATCH_TOLERANCE_CM=BUILDING_POI_OUTSIDE_TOLERANCE_METRES*100;
// Standard Lawson now uses the shared image-logo facade. Keep Store 100 dedicated.
// FamilyMart is handled by the category-independent Commons image-logo pass.
const brands=[sevenEleven,lawsonStore100,ministop];
const normalized=value=>String(value||'').normalize('NFKC').toLowerCase().replace(/[\s\u2010-\u2015\u2212\uff0d-]/g,'');
function identifyBrand(tags){
 if(tags.shop!=='convenience')return null;
 const values=[tags['brand:ja'],tags.brand,tags['brand:en'],tags['name:ja'],tags.name,tags['name:en']];
 // Natural Lawson remains intentionally unpainted until its own brand module exists.
 // Inspect all provided names so a generic 'LAWSON' tag cannot override it.
 if(values.some(value=>{
  const name=normalized(value);
  return name.startsWith(normalized('ナチュラルローソン'))||name.startsWith('naturallawson');
 }))return null;
 for(const brand of brands){
  if(values.some(value=>{
   const name=normalized(value);
   return name&&brand.names.some(alias=>name.startsWith(normalized(alias)));
  }))return brand;
 }
 return null;
}
function polygonArea(poly){
 let area=0;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++)
  area+=poly[j][0]*poly[i][1]-poly[i][0]*poly[j][1];
 return Math.abs(area/2);
}
function insidePolygon(point,poly){
 let inside=false;
 for(let i=0,j=poly.length-1;i<poly.length;j=i++){
  const a=poly[i],b=poly[j];
  if((a[1]>point[1])!==(b[1]>point[1])&&
      point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0])inside=!inside;
 }
 return inside;
}
// Shortest planar distance from a POI to one footprint edge, in metres.
function edgeDistance(point,a,b){
 const dx=b[0]-a[0],dz=b[1]-a[1];
 const lengthSquared=dx*dx+dz*dz;
 const t=lengthSquared?Math.max(0,Math.min(1,((point[0]-a[0])*dx+(point[1]-a[1])*dz)/lengthSquared)):0;
 return Math.hypot(point[0]-a[0]-t*dx,point[1]-a[1]-t*dz);
}
function footprintDistance(point,points){
 let shortest=Infinity;
 for(let i=0;i<points.length;i++)
  shortest=Math.min(shortest,edgeDistance(point,points[i],points[(i+1)%points.length]));
 return shortest;
}
// One-time matching. Containing footprints take priority; an outside POI may
// match only if exactly one building is within the configurable tolerance.
export function matchConvenienceBuildings(elements,project,halfSize){
 const candidates=[];
 for(const element of elements){
  if(element.type!=='way'||!element.tags?.building||element.tags.building==='no')continue;
  const geometry=element.geometry||[];
  if(geometry.length<4)continue;
  const points=geometry.map(project);
  if(Math.hypot(points[0][0]-points[points.length-1][0],points[0][1]-points[points.length-1][1])>.5)continue;
  points.pop();
  if(points.length<3)continue;
  const area=polygonArea(points);
  if(area<3||area>35000)continue;
  const xs=points.map(p=>p[0]),zs=points.map(p=>p[1]);
  const minX=Math.min(...xs),maxX=Math.max(...xs),minZ=Math.min(...zs),maxZ=Math.max(...zs);
  if(minX>halfSize||maxX< -halfSize||minZ>halfSize||maxZ< -halfSize)continue;
  candidates.push({id:element.id,points,area,minX,maxX,minZ,maxZ});
 }
 const matched=new Map();
 const toleranceMetres=CONVENIENCE_MATCH_TOLERANCE_CM/100;
 for(const element of elements){
  if(element.type!=='node'||!Number.isFinite(element.lat)||!Number.isFinite(element.lon))continue;
  const brand=identifyBrand(element.tags||{});
  if(!brand)continue;
  const point=project(element);
  if(Math.abs(point[0])>halfSize||Math.abs(point[1])>halfSize)continue;
  let best=null;
  for(const building of candidates){
   if(point[0]<building.minX||point[0]>building.maxX||point[1]<building.minZ||point[1]>building.maxZ)continue;
   if(!insidePolygon(point,building.points))continue;
   if(!best||building.area<best.area)best=building;
  }
  if(!best&&toleranceMetres>0){
   const nearby=[];
   for(const building of candidates){
    if(point[0]<building.minX-toleranceMetres||point[0]>building.maxX+toleranceMetres||
       point[1]<building.minZ-toleranceMetres||point[1]>building.maxZ+toleranceMetres)continue;
    if(footprintDistance(point,building.points)<=toleranceMetres)nearby.push(building);
    if(nearby.length>1)break;
   }
   if(nearby.length===1)best=nearby[0];
  }
  if(!best)continue;
  if(!matched.has(best.id))matched.set(best.id,[]);
  matched.get(best.id).push({brand,level:element.tags?.level});
 }
 return matched;
}
function validPositiveNumber(value){
 if(value===undefined||value===null||!/^\d+(?:\.\d+)?$/.test(String(value).trim()))return null;
 const n=Number(value);
 return Number.isFinite(n)&&n>0?n:null;
}
function convenienceStoreFacade(quad,mesh,a,b,bottom,top,side,outward,brand,{blocked=false,baseColor=0xa8afb5,texturedFaces=null,ownerKey=null}={}){
 if(!brand.sign)return false;
 const dx=b[0]-a[0],dz=b[1]-a[1],length=Math.hypot(dx,dz);
 if(length<.1||top-bottom<.2)return false;
 const entrance=side==='front'&&length>=CONVENIENCE_DOOR_WIDTH_M;
 const signBottom=top-(top-bottom)*.2;
 const point=(u,y,offset=0)=>[a[0]+dx*u/length+outward*dz/length*offset,y,
   a[1]+dz*u/length-outward*dx/length*offset];
 const rect=(u0,u1,y0,y1,tint,offset=0)=>{
  if(u1<=u0||y1<=y0)return;
  quad(mesh,point(u0,y0,offset),point(u1,y0,offset),
    point(u1,y1,offset),point(u0,y1,offset),tint);
 };
 // Keep the legacy storefront colors, glass and fascia, but replace only
 // MINISTOP's hand-drawn emblem/letters with its Commons P154 texture.
 const wikiFacade=brand.id==='ministop'&&Array.isArray(texturedFaces);
 const wikiLogo=wikiFacade&&entrance;
 const colors=wikiFacade?getMinistopFacadePalette():null;
 const sign=wikiFacade?{...brand.sign,label:'',background:colors.white,
  bands:brand.sign.bands.map(band=>({
   ...band,
   // Extend only the upper yellow strip to the fascia top.
   to:band.color===0xffd900?1:band.to,
   color:band.color===0xffd900?colors.yellow:band.color===0x0875da?colors.blue:band.color
  })),logo:{background:colors.yellow,quads:[],entranceBands:true,
   entranceBandGap:Math.min(length*.8,entranceLogoSize(length,top-signBottom,
    getFacadeImageAspectRatio('ministop',3.2),{fit:true}).width+(top-signBottom)*.12)}}:brand.sign;
 // The legacy building mesh is lit, while Commons logos are rendered unlit.
 // Render the yellow/blue strips as unlit solid facade surfaces too, using
 // exactly the palette sampled from the Commons logo. Preserve the legacy
 // fascia geometry, red strip, entrance plate and dividers.
 const signRect=(u0,u1,y0,y1,tint,offset=0)=>{
  if(wikiFacade&&(
   (Math.abs(offset)<1e-7||Math.abs(offset-.016)<1e-7)&&tint===colors.white||
   (Math.abs(offset-.006)<1e-7||Math.abs(offset-.018)<1e-7)&&
    (tint===colors.yellow||tint===colors.blue)||
   Math.abs(offset-.012)<1e-7&&tint===colors.yellow
  )){
   const a=point(u0,y0,offset),b=point(u1,y0,offset);
   const c=point(u1,y1,offset),d=point(u0,y1,offset);
   const surface={texture:'ministop',ownerKey,backgroundColor:tint,
    backgroundUV:[.04,.04],backgroundSample:'fixed',logoAspectRatio:1,
    backgroundPositions:[],positions:[],uvs:[]};
   for(const v of [a,b,c,a,c,d])surface.backgroundPositions.push(...v);
   texturedFaces.push(surface);
   return;
  }
  rect(u0,u1,y0,y1,tint,offset);
 };
 paintConvenienceSign(signRect,(p0,p1,p2,p3,t)=>quad(mesh,p0,p1,p2,p3,t),
   point,sign,{length,bottom:signBottom,top,entrance});
 if(wikiLogo){
  const bandHeight=top-signBottom;
  const aspect=getFacadeImageAspectRatio('ministop',3.2);
  const {width,height:logoHeight}=entranceLogoSize(length,bandHeight,aspect,{fit:true});
  if(width>0&&logoHeight>0){
   const left=(length-width)/2,right=left+width;
   const low=signBottom+(bandHeight-logoHeight)/2,high=low+logoHeight;
   const a=point(left,low,.07),b=point(right,low,.07);
   const c=point(right,high,.07),d=point(left,high,.07);
   const surface={texture:'ministop',ownerKey,backgroundColor:sign.logo.background,
    backgroundUV:[.04,.04],backgroundSample:'fixed',logoAspectRatio:aspect,
    backgroundPositions:[],positions:[],uvs:[]};
   for(const [p,uv] of [[a,[0,0]],[b,[1,0]],[c,[1,1]],[a,[0,0]],[c,[1,1]],[d,[0,1]]]){
    surface.positions.push(...p);surface.uvs.push(...uv);
   }
   texturedFaces.push(surface);
  }
 }
 if(blocked)rect(0,length,bottom,signBottom,baseColor);
 else paintConvenienceGlazing(rect,{length,bottom,top:signBottom,
   side:entrance?'front':side==='back'?'back':'side',backWall:true});
 return true;
}

// OSM tags are interpreted here, but the actual roof-color rule is shared.
export function resolveOsmConvenienceRoofColor(spans,tags,height,baseColor){
 if(!spans?.length)return baseColor;
 const levels=tags?.['building:levels'];
 const singleStorey=levels===undefined||levels===null||String(levels).trim()===''?
  height<=5:validPositiveNumber(levels)===1;
 return convenienceRoofColor({hasStore:true,singleStorey,baseColor});
}

export function paintConvenienceWall(quad,mesh,a,b,height,baseColor,spans,facadeSide='side',outward=1,blocked=false,plainWallExclusions=[],texturedFaces=null,ownerKey=null){
 const emitWall=(bottom,top,color)=>{
  if(top>bottom+1e-8)
   quad(mesh,[a[0],bottom,a[1]],[b[0],bottom,b[1]],[b[0],top,b[1]],[a[0],top,a[1]],color);
 };
 const wall=(bottom,top,color)=>{
  // Exclude only the original opaque building wall, not legacy storefront
  // geometry. Intervals are sorted by height and cover actual image facades.
  let cursor=bottom;
  for(const span of plainWallExclusions){
   if(span.top<=cursor+1e-8)continue;
   if(span.bottom>=top-1e-8)break;
   emitWall(cursor,Math.min(top,span.bottom),color);
   cursor=Math.max(cursor,span.top);
   if(cursor>=top-1e-8)return;
  }
  emitWall(cursor,top,color);
 };
 let cursor=0;
 for(const span of spans||[]){
  if(span.bottom>cursor)wall(cursor,span.bottom,baseColor);
  // The first-floor fascia is the same blocked surface as its glass.
  // Higher-floor signs are unaffected by neighboring buildings.
  if(blocked&&span.bottom<1e-8){
   wall(span.bottom,span.top,baseColor);
  }else if(!span.brand.sign||!convenienceStoreFacade(quad,mesh,a,b,span.bottom,span.top,facadeSide,outward,span.brand,{texturedFaces,ownerKey})){
   wall(span.bottom,span.top,baseColor);
  }

  cursor=Math.max(cursor,span.top);
 }
 if(cursor<height)wall(cursor,height,baseColor);
}

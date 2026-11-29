// Matsudo-only MINISTOP Commons fascia. The same band renderer handles
// ordinary panels and the entrance; the entrance adds only the P154 logo.
import {paintConvenienceSign,entranceLogoSize} from './common.js?v=occupancy-facade-modes-v1-20261123';
import {ministop} from './ministop.js?v=ministop-white-logo-v2-20261112';
import {getFacadeImageAspectRatio,getMinistopFacadePalette} from '../../../maps/map-facade-textures.js?v=commons-aspect-recovery-v1-20261129';

export function paintMinistopCommonsFascia({rect,point,quad,mesh,length,signBottom,top,entrance,texturedFaces,ownerKey}){
 const brand=ministop;
 const wikiFacade=true;
 const wikiLogo=entrance;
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

}

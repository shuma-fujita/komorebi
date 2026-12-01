// MINISTOP: Commons P154 logo with the sampled yellow/blue fascia and red lower stripe.
import {getMinistopFacadePalette} from '../../../../maps/map-facade-textures.js?v=commons-aspect-recovery-v1-20261129';
export default function q1038929FacadeOptions(){
 const palette=getMinistopFacadePalette();
 if(!['yellow','blue','white'].every(color=>Number.isInteger(palette[color])))return null;
 return {
  backgroundColor:palette.yellow,
  backgroundSample:'fixed',
  logoVerticalRange:[.08,.92],
  sideBands:[
   {from:.56,to:.68,color:palette.white},
   {from:.29,to:.56,color:palette.blue},
   {from:.18,to:.29,color:palette.white},
   {from:.07,to:.18,color:0xf23f32},
   {from:0,to:.07,color:palette.white}
  ]
 };
}

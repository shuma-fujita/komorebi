// MINISTOP: Commons P154 logo with the sampled yellow/blue fascia and red lower stripe.
import {getMinistopFacadePalette} from '../../../../maps/map-facade-textures.js?v=commons-aspect-recovery-v1-20261129';
export default function q1038929FacadeOptions(){
 const palette=getMinistopFacadePalette();
 return {
  backgroundColor:palette.yellow,
  backgroundSample:'fixed',
  logoVerticalRange:[.08,.92],
  sideBands:[
   {from:.68,to:1,color:palette.yellow},
   {from:.29,to:.56,color:palette.blue},
   {from:.07,to:.18,color:0xf23f32}
  ]
 };
}

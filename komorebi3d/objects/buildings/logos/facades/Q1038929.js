// MINISTOP: Commons blue logo; yellow fascia is measured from the approved device screenshot.
// The logo itself has no yellow pixels, so yellow cannot be sampled from that image.
// White separators are structural white.
import {getMinistopFacadePalette} from '../../../../maps/map-facade-textures.js?v=commons-aspect-recovery-v1-20261129';
export default function q1038929FacadeOptions(){
 const palette=getMinistopFacadePalette();
 const yellow=0xf9da49; // RGB sampled from the approved yellow fascia screenshot
 const blue=Number.isInteger(palette.blue)?palette.blue:null;
 return {
  backgroundColor:yellow,
  backgroundSample:'fixed',
  logoVerticalRange:[.08,.92],
  sideBands:[
   {from:.56,to:.68,color:0xffffff},
   ...(blue===null?[]:[{from:.29,to:.56,color:blue}]),
   {from:.18,to:.29,color:0xffffff},
   {from:.07,to:.18,color:0xf23f32},
   {from:0,to:.07,color:0xffffff}
  ]
 };
}

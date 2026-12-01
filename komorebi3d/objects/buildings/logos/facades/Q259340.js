// Seven-Eleven: Commons logo with breathing room on a white central plate.
import {getSevenElevenFacadePalette} from '../../../../maps/map-facade-textures.js?v=commons-aspect-recovery-v1-20261129';
export default function q259340FacadeOptions(){
 const palette=getSevenElevenFacadePalette();
 if(!['orange','green','red'].every(color=>Number.isInteger(palette[color])))return null;
 return {
  backgroundColor:0xffffff,
  backgroundSample:'fixed',
  logoVerticalRange:[.14,.86],
  logoSidePadding:.60,
  sideBands:[
   {from:.77,to:.92,color:palette.orange},
   {from:.36,to:.66,color:palette.green},
   {from:.09,to:.21,color:palette.red}
  ]
 };
}

// FamilyMart: keep the Commons-sampled blue/green fascia palette.
import {getFamilymartFacadePalette} from '../../../../maps/map-facade-textures.js?v=commons-aspect-recovery-v1-20261129';
export default function familymartFacadeOptions(){
 const palette=getFamilymartFacadePalette();
 if(!['green','blue'].every(color=>Number.isInteger(palette[color])))return null;
 return {
  backgroundColor:0xffffff,
  sideBands:[{from:0,to:.09,color:palette.blue},{from:.76,to:1,color:palette.green}],
  logoVerticalRange:[.13,.73],bandsAcrossLogo:true,backgroundSample:'fixed'
 };
}

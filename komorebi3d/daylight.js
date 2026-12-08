// Komorebi time-to-light policy; celestial geometry is independent.
import {sunDirection,celestialAt,CELESTIAL_DISPLAY_SCALE} from './celestial.js';
export {sunDirection};
export const INITIAL_DAY_MINUTES=720;
const noon=sunDirection(INITIAL_DAY_MINUTES);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
function color(a,b,t){
 return '#'+a.map((v,i)=>Math.round(mix(v,b[i],t)).toString(16).padStart(2,'0')).join('');
}
export function daylightAt(minutes){
 const direction=sunDirection(minutes),height=direction[1];
 // The sun emits in every direction at constant source strength.
 // Approximate atmospheric transmission along its ray, not clock-hour dimming.
 // Surface incidence is already calculated by the renderer's Lambert lighting.
 // Do not multiply by solar elevation a second time.
 const above=Math.max(0,height);
 const elevation=Math.asin(clamp(above))*180/Math.PI;
 const airMass=1/(above+.50572*Math.pow(elevation+6.07995,-1.6364));
 const noonElevation=Math.asin(noon[1])*180/Math.PI;
 const noonAirMass=1/(noon[1]+.50572*Math.pow(noonElevation+6.07995,-1.6364));
 const transmission=Math.min(1,Math.exp(-.035*(airMass-noonAirMass)));
 // Smooth geometric horizon occlusion; the sky remains lit around the horizon.
 const visible=smooth(height/.008);
 const skyLight=smooth((height+.20)/.27);
 const warmth=smooth(height/.23);
 return {ambient:{
  color:color([150,173,220],[255,255,255],skyLight),
  intensity:mix(.14,.60,skyLight)
 },directional:{
  color:color([255,155,87],[255,242,223],warmth),
  intensity:.55*transmission*visible,
  direction
 }};
}
// Independent moon state; incoming light is the vector from moon to sun.
// Match the existing visual solar radius, with a separately adjustable moon multiplier.
export const MOON_DISPLAY_MULTIPLIER=1;
export function moonAt(minutes){
 const {sun,moon}=celestialAt(minutes);
 const toSun=sun.direction.map((v,i)=>v*sun.distanceKm-moon.direction[i]*moon.distanceKm);
 return {direction:moon.direction,toSun,angularRadius:moon.angularRadius*CELESTIAL_DISPLAY_SCALE*MOON_DISPLAY_MULTIPLIER};
}
export function createDaylightController(){
 let minutes=INITIAL_DAY_MINUTES,lighting=daylightAt(minutes),moon=moonAt(minutes);
 return {
  getMinutes:()=>minutes,getLighting:()=>lighting,
  setMinutes(value){
   if(!Number.isFinite(value))return false;
   const next=((Math.round(value)%1440)+1440)%1440;
   if(next===minutes)return false;
   minutes=next;lighting=daylightAt(minutes);moon=moonAt(minutes);return true;
  },
  apply(renderer){if(renderer){renderer.setLighting(lighting);renderer.setMoon(moon);}}
 };
}

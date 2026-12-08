// Komorebi's time-to-light policy. No renderer, DOM or geometry dependencies.
// Fixed winter reference at Matsudo: 2026-12-08, calibrated to the approved noon light.
// x east, y up, z south. Rotate around the north celestial pole, not world Y.
export const INITIAL_DAY_MINUTES=720;
const noon=[-0.1107958552868869,0.5182634351521433,0.8480137323390156];
const latitude=35.78444*Math.PI/180;
const pole=[0,Math.sin(latitude),-Math.cos(latitude)];
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const axisDot=dot(pole,noon),tangent=cross(pole,noon);
const clamp=x=>Math.max(0,Math.min(1,x));
const smooth=x=>{const t=clamp(x);return t*t*(3-2*t);};
const mix=(a,b,t)=>a+(b-a)*t;
function color(a,b,t){
 return '#'+a.map((v,i)=>Math.round(mix(v,b[i],t)).toString(16).padStart(2,'0')).join('');
}
export function sunDirection(minutes){
 if(!Number.isFinite(minutes))throw new TypeError('Invalid day minutes');
 const angle=-(minutes-720)*Math.PI/720,c=Math.cos(angle),s=Math.sin(angle);
 return noon.map((v,i)=>v*c+tangent[i]*s+pole[i]*axisDot*(1-c));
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
export function createDaylightController(){
 let minutes=INITIAL_DAY_MINUTES,lighting=daylightAt(minutes);
 return {
  getMinutes:()=>minutes,getLighting:()=>lighting,
  setMinutes(value){
   if(!Number.isFinite(value))return false;
   const next=((Math.round(value)%1440)+1440)%1440;
   if(next===minutes)return false;
   minutes=next;lighting=daylightAt(minutes);return true;
  },
  apply(renderer){renderer?.setLighting(lighting);}
 };
}

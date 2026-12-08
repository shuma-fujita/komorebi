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
 // Horizon-linked transitions; no direct sun below the horizon.
 // Night remains navigable; ambient twilight begins before the sunrise.
 const day=smooth((height+.11)/(noon[1]+.11));
 const direct=smooth(height/noon[1]);
 const twilight=smooth((height+.11)/.11);
 const morningEvening=smooth(height/.30);
 return {ambient:{
  color:color([150,173,220],[255,255,255],day),
  intensity:mix(.14,.60,day)
 },directional:{
  color:color([255,155,87],[255,242,223],morningEvening),
  intensity:.55*direct,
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

import {ATMOSPHERE_GLSL} from './Atmosphere.js';
// A directional sun is projected at infinity, independent of camera translation.
// The disc is deliberately enlarged for readability.
const radius=Math.tan(.85*Math.PI/180);
// Shared visual style for both rendering backends.
export const SUN_HALO=2.4;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const m=Math.hypot(...a);return m>1e-9?a.map(v=>v/m):null;};
export function projectSun(camera,aspect,light,halo=1){
 return projectCelestial(camera,aspect,light.direction,radius,halo,halo===SUN_HALO_RICH?1.02:1);
}
export function projectCelestial(camera,aspect,direction,radius,halo=1,coreEdge=1){
 if(!(aspect>0))return null;
 const forward=unit(camera.target.map((v,i)=>v-camera.eye[i]));
 if(!forward)return null;
 const right=unit(cross(forward,[0,1,0]))??[1,0,0],up=cross(right,forward);
 const depth=dot(direction,forward);
 if(depth<=1e-6)return null;
 const f=1/Math.tan(camera.fovDegrees*Math.PI/360);
 const center=[dot(direction,right)*f/(depth*aspect),dot(direction,up)*f/depth];
 const size=[radius*f*halo/(depth*aspect),radius*f*halo/depth];
 if(Math.abs(center[0])>1+size[0]||Math.abs(center[1])>1+size[1])return null;
 // World-space ray elevation across the projected quad (not screen Y).
 const horizon=[radius*halo*right[1],radius*halo*up[1],direction[1]];
 const span=Math.hypot(horizon[0],horizon[1])/halo;
 if(horizon[2]+span*coreEdge<=0)return null;
 const visible=span>0?Math.max(0,Math.min(1,(horizon[2]+span*coreEdge)/(2*span*coreEdge))):1;
 return {center,size,horizon,visible};
}
const HORIZON_GLSL=`
 uniform vec3 uHorizon;
 uniform float uVisible;
 bool belowHorizon(){return dot(uHorizon.xy,vCorner)+uHorizon.z<0.0;}
`;
export const SUN_FRAGMENT=`
 precision mediump float;
 varying vec2 vCorner;
 uniform float uHalo;
 uniform vec3 uSky;
 ${ATMOSPHERE_GLSL}
 ${HORIZON_GLSL}
 void main(){
  if(belowHorizon())discard;
  float r=length(vCorner);
  if(r>1.0)discard;
  float core=1.0-smoothstep(.96/uHalo,1.0/uHalo,r);
  float glow=(1.0-smoothstep(1.0/uHalo,1.0,r))*.30;
  float amount=uHalo>1.0?max(core,glow*uVisible):1.0;
  gl_FragColor=vec4(mix(atmosphereSky(uSky),vec3(1.0,.96,.78),amount),1.0);
 }`;
export function skyRgb(hex="#c0d6c5"){
 const n=parseInt(hex.slice(1),16);
 return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
}

// B-only artistic sun profile; A retains the shared baseline unchanged.
export const SUN_HALO_RICH=4.2;
export const SUN_FRAGMENT_RICH=`
 precision mediump float;
 varying vec2 vCorner;
 uniform float uHalo;
 uniform vec3 uSky;
 ${ATMOSPHERE_GLSL}
 ${HORIZON_GLSL}
 void main(){
  if(belowHorizon())discard;
  float r=length(vCorner);
  if(r>1.0)discard;
  float core=1.0-smoothstep(.86/uHalo,1.02/uHalo,r);
  float inner=1.0-smoothstep(0.65/uHalo,2.0/uHalo,r);
  float outer=1.0-smoothstep(0.0,1.0,r);
  float glow=min(0.72,0.48*inner+0.38*outer);
  vec3 warm=mix(atmosphereSky(uSky),vec3(1.0,.82,.48),glow*uVisible);
  gl_FragColor=vec4(mix(warm,vec3(1.0,.99,.92),core),1.0);
 }`;

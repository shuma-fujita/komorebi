// A directional sun is projected at infinity, independent of camera translation.
// The disc is deliberately enlarged for readability.
const radius=Math.tan(.85*Math.PI/180);
// Shared visual style for both rendering backends.
export const SUN_HALO=2.4;
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const m=Math.hypot(...a);return m>1e-9?a.map(v=>v/m):null;};
export function projectSun(camera,aspect,light,halo=1){
 if(light.intensity<=0||light.direction[1]<=0||!(aspect>0))return null;
 const forward=unit(camera.target.map((v,i)=>v-camera.eye[i]));
 if(!forward)return null;
 const right=unit(cross(forward,[0,1,0]))??[1,0,0],up=cross(right,forward);
 const depth=dot(light.direction,forward);
 if(depth<=1e-6)return null;
 const f=1/Math.tan(camera.fovDegrees*Math.PI/360);
 const center=[dot(light.direction,right)*f/(depth*aspect),dot(light.direction,up)*f/depth];
 const size=[radius*f*halo/(depth*aspect),radius*f*halo/depth];
 if(Math.abs(center[0])>1+size[0]||Math.abs(center[1])>1+size[1])return null;
 return {center,size};
}
export const SUN_FRAGMENT=`
 precision mediump float;
 varying vec2 vCorner;
 uniform float uHalo;
 uniform vec3 uSky;
 void main(){
  float r=length(vCorner);
  if(r>1.0)discard;
  float core=1.0-smoothstep(.96/uHalo,1.0/uHalo,r);
  float glow=(1.0-smoothstep(1.0/uHalo,1.0,r))*.30;
  float amount=uHalo>1.0?max(core,glow):1.0;
  gl_FragColor=vec4(mix(uSky,vec3(1.0,.96,.78),amount),1.0);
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
 void main(){
  float r=length(vCorner);
  if(r>1.0)discard;
  float core=1.0-smoothstep(.86/uHalo,1.02/uHalo,r);
  float inner=1.0-smoothstep(0.65/uHalo,2.0/uHalo,r);
  float outer=1.0-smoothstep(0.0,1.0,r);
  float glow=min(0.72,0.48*inner+0.38*outer);
  vec3 warm=mix(uSky,vec3(1.0,.82,.48),glow);
  gl_FragColor=vec4(mix(warm,vec3(1.0,.99,.92),core),1.0);
 }`;

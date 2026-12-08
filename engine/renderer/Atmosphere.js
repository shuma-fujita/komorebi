// Lightweight analytic single-scattering approximation in display RGB.
// No clock, world geometry, textures, ray marching or per-pixel loops.
// Sun direction remains meaningful even when ground-level direct light is zero.
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);return n>1e-9?a.map(v=>v/n):null;};
export function skyCamera(camera,aspect){
 const forward=unit(camera.target.map((v,i)=>v-camera.eye[i]));
 if(!forward||!(aspect>0))return null;
 const right=unit(cross(forward,[0,1,0]))??[1,0,0],up=cross(right,forward);
 const t=Math.tan(camera.fovDegrees*Math.PI/360);
 return {forward,right:right.map(v=>v*t*aspect),up:up.map(v=>v*t)};
}
export const ATMOSPHERE_GLSL=`
 uniform vec3 uAtmosphereSun;
 uniform vec3 uSkyForward,uSkyRight,uSkyUp;
 uniform vec2 uSkyViewport;
 uniform float uAtmosphereEnabled;
 vec3 atmosphereSky(vec3 fallback){
  if(uAtmosphereEnabled<0.5)return fallback;
  vec2 screen=gl_FragCoord.xy/uSkyViewport*2.0-1.0;
  vec3 view=normalize(uSkyForward+screen.x*uSkyRight+screen.y*uSkyUp);
  float y=max(view.y,0.0);
  float h=uAtmosphereSun.y;
  // Approximate optical path length in a finite curved atmosphere.
  float viewMass=1.0/(0.12+y);
  float sunMass=1.0/(0.045+max(h,0.0));
  // Higher atmosphere remains illuminated after surface sunset.
  float sunlit=smoothstep(-0.20,0.045,h);
  float mu=clamp(dot(view,uAtmosphereSun),-1.0,1.0);
  float rayleighPhase=0.75*(1.0+mu*mu);
  vec3 beta=vec3(0.10,0.24,0.53);
  vec3 scatter=vec3(1.0)-exp(-beta*viewMass);
  vec3 transmission=exp(-beta*sunMass*0.24);
  vec3 rayleigh=1.5*scatter*transmission*rayleighPhase;
  // Broad forward scattering from aerosols, attenuated along solar path.
  float forwardLobe=pow(max(0.0,0.5+0.5*mu),8.0);
  vec3 aerosol=vec3(1.0,0.94,0.82)*exp(-beta*sunMass*0.10)
    *(0.045+0.60*forwardLobe)*(1.0-exp(-0.32*viewMass));
  vec3 radiance=(rayleigh+aerosol)*sunlit+vec3(0.002,0.0035,0.009);
  return sqrt(clamp(radiance,0.0,1.0));
 }
`;
export const SKY_FRAGMENT=`
 precision mediump float;
 ${ATMOSPHERE_GLSL}
 void main(){gl_FragColor=vec4(atmosphereSky(vec3(0.75,0.84,0.77)),1.0);}
`;
export function atmosphereLocations(gl,program){
 return Object.fromEntries(['uAtmosphereSun','uSkyForward','uSkyRight','uSkyUp','uSkyViewport','uAtmosphereEnabled'].map(k=>[k,gl.getUniformLocation(program,k)]));
}
export function bindAtmosphere(gl,u,state){
 gl.uniform1f(u.uAtmosphereEnabled,state?1:0);
 if(!state)return;
 gl.uniform3fv(u.uAtmosphereSun,state.sun);
 gl.uniform3fv(u.uSkyForward,state.forward);
 gl.uniform3fv(u.uSkyRight,state.right);
 gl.uniform3fv(u.uSkyUp,state.up);
 gl.uniform2fv(u.uSkyViewport,state.viewport);
}
export function atmosphereUniforms(T){
 return {uAtmosphereSun:{value:new T.Vector3()},uSkyForward:{value:new T.Vector3()},
 uSkyRight:{value:new T.Vector3()},uSkyUp:{value:new T.Vector3()},
 uSkyViewport:{value:new T.Vector2(1,1)},uAtmosphereEnabled:{value:0}};
}
export function syncAtmosphere(u,state){
 u.uAtmosphereEnabled.value=state?1:0;
 if(!state)return;
 u.uAtmosphereSun.value.set(...state.sun);
 u.uSkyForward.value.set(...state.forward);
 u.uSkyRight.value.set(...state.right);
 u.uSkyUp.value.set(...state.up);
 u.uSkyViewport.value.set(...state.viewport);
}

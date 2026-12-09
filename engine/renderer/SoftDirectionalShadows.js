/** Physically motivated directional-light penumbra, reused by WebGL A and Three.js B.
 * A single depth atlas per light stays allocated; this only adds texture reads.
 * 0.53-degree solar/lunar apparent disc, capped to keep mobile sampling bounded.
 */
export const SHADOW_SUN_HALF_ANGLE_TAN=0.004625155498;
export const SOFT_SHADOW_MAX_TEXELS=12;
export function shadowPenumbraTexels(separationMeters,mapSize,projectionRadius){
 if(!Number.isFinite(separationMeters)||!Number.isFinite(mapSize)||!Number.isFinite(projectionRadius)||mapSize<=0||projectionRadius<=0)throw new RangeError("Invalid shadow dimensions");
 return Math.max(.55,Math.min(SOFT_SHADOW_MAX_TEXELS,
  Math.max(0,separationMeters)*SHADOW_SUN_HALF_ANGLE_TAN*mapSize/(2*projectionRadius)));
}
export const SOFT_DIRECTIONAL_SHADOW_GLSL=`
uniform float uKomorebiShadowRadius;
float komorebiShadowDepth(sampler2D atlas,vec2 uv){
#ifdef KOMOREBI_SHADOW_PACKED_RGBA
  return unpackRGBAToDepth(texture2D(atlas,uv));
#else
  vec2 depthChannels=texture2D(atlas,uv).rg;
  return min(1.0,depthChannels.r+depthChannels.g/255.0);
#endif
}
float komorebiSoftDirectionalShadow(sampler2D atlas,vec2 mapSize,float radius,float bias,vec3 p){
  if(p.x<=0.0||p.x>=1.0||p.y<=0.0||p.y>=1.0||p.z<=0.0||p.z>=1.0)return 1.0;
  vec2 texel=1.0/mapSize;
  float compareDepth=p.z-bias;
  float blockerTotal=0.0,blockerCount=0.0;
  // Fixed taps sample both nearby edges and more distant high-altitude casters.
  float blocker0=komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.00000,0.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker0<compareDepth){blockerTotal+=blocker0;blockerCount+=1.0;}
  float blocker1=komorebiShadowDepth(atlas,clamp(p.xy+vec2(3.00000,0.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker1<compareDepth){blockerTotal+=blocker1;blockerCount+=1.0;}
  float blocker2=komorebiShadowDepth(atlas,clamp(p.xy+vec2(-3.00000,0.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker2<compareDepth){blockerTotal+=blocker2;blockerCount+=1.0;}
  float blocker3=komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.00000,3.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker3<compareDepth){blockerTotal+=blocker3;blockerCount+=1.0;}
  float blocker4=komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.00000,-3.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker4<compareDepth){blockerTotal+=blocker4;blockerCount+=1.0;}
  float blocker5=komorebiShadowDepth(atlas,clamp(p.xy+vec2(6.00000,6.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker5<compareDepth){blockerTotal+=blocker5;blockerCount+=1.0;}
  float blocker6=komorebiShadowDepth(atlas,clamp(p.xy+vec2(-6.00000,6.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker6<compareDepth){blockerTotal+=blocker6;blockerCount+=1.0;}
  float blocker7=komorebiShadowDepth(atlas,clamp(p.xy+vec2(6.00000,-6.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker7<compareDepth){blockerTotal+=blocker7;blockerCount+=1.0;}
  float blocker8=komorebiShadowDepth(atlas,clamp(p.xy+vec2(-6.00000,-6.00000)*texel,texel*.5,1.0-texel*.5));
  if(blocker8<compareDepth){blockerTotal+=blocker8;blockerCount+=1.0;}
  if(blockerCount<0.5)return 1.0;
  // Orthographic directional shadow depth: near=0.1, far=4*radius.
  float separation=max(0.0,(compareDepth-blockerTotal/blockerCount)*(4.0*radius-0.1));
  // Penumbra radius is distance * tan(apparent solar half-angle) in world metres.
  float radiusTexels=clamp(separation*0.004625155*mapSize.x/(2.0*radius),0.55,12.0);
  float lightSum=0.0;
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.17678,0.00000)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.22577,0.20683)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.03456,-0.39377)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.28457,0.37117)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.52222,-0.09237)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.49470,-0.31468)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.16547,0.61553)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.31556,-0.60759)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.68464,0.25003)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.71226,0.29401)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.34335,-0.73373)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.25373,0.80893)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.76475,-0.44319)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(0.89713,-0.19723)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.54751,0.77877)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  lightSum+=step(compareDepth,komorebiShadowDepth(atlas,clamp(p.xy+vec2(-0.12649,-0.97609)*texel*radiusTexels,texel*.5,1.0-texel*.5)));
  float darkness=1.0-lightSum/16.0;
  // Visually negligible partial occlusion fades rather than abruptly popping.
  darkness*=smoothstep(0.06,0.18,darkness);
  return 1.0-darkness;
}
`;
/** Patch only the directional-shadow call of Three r160's light chunk.
 * Spot/point shadows retain their stock implementation. No global ShaderChunk mutation.
 */
export function installSoftDirectionalShadowsForThree(shader,lightsChunk,projectionRadius){
 const marker='getShadow( directionalShadowMap[ i ],';
 if(!lightsChunk.includes(marker))throw new Error('Three.js directional shadow chunk mismatch');
 if(!shader.fragmentShader.includes('#include <lights_fragment_begin>')||
    !shader.fragmentShader.includes('void main() {'))throw new Error('Three.js fragment shader chunk mismatch');
 shader.uniforms.uKomorebiShadowRadius={value:projectionRadius};
 const fn=`#if defined(USE_SHADOWMAP) && NUM_DIR_LIGHT_SHADOWS > 0
#define KOMOREBI_SHADOW_PACKED_RGBA
${SOFT_DIRECTIONAL_SHADOW_GLSL}
#undef KOMOREBI_SHADOW_PACKED_RGBA
float komorebiGetDirectionalShadow(sampler2D atlas,vec2 mapSize,float bias,float unusedRadius,vec4 coord){
  if(coord.w<=0.0)return 1.0;
  return komorebiSoftDirectionalShadow(atlas,mapSize,uKomorebiShadowRadius,-bias,coord.xyz/coord.w);
}
#endif
`;
 shader.fragmentShader=shader.fragmentShader.replace('void main() {',fn+'\nvoid main() {');
 shader.fragmentShader=shader.fragmentShader.replace(
  '#include <lights_fragment_begin>',
  lightsChunk.replace(marker,'komorebiGetDirectionalShadow( directionalShadowMap[ i ],')
 );
}

import assert from 'node:assert/strict';
import {SHADOW_SUN_HALF_ANGLE_TAN,SOFT_SHADOW_MAX_TEXELS,shadowPenumbraTexels,
  SOFT_DIRECTIONAL_SHADOW_GLSL,installSoftDirectionalShadowsForThree} from '../engine/renderer/SoftDirectionalShadows.js';

assert.ok(SHADOW_SUN_HALF_ANGLE_TAN>0.004&&SHADOW_SUN_HALF_ANGLE_TAN<0.005);
const metres=[0,10,100,500,2000];
const radius=1600,size=4096;
const values=metres.map(m=>shadowPenumbraTexels(m,size,radius));
for(let i=1;i<values.length;i++)assert.ok(values[i]>=values[i-1],'penumbra never shrinks with distance');
assert.ok(values[3]>2&&values[3]<4,'500 m separation means several map texels');
assert.ok(values.every(v=>v<=SOFT_SHADOW_MAX_TEXELS),'bounded penumbra');
assert.equal(shadowPenumbraTexels(0,size,radius),.55);
assert.throws(()=>shadowPenumbraTexels(10,size,0));
assert.match(SOFT_DIRECTIONAL_SHADOW_GLSL,/blockerCount/);
// GLSL ES reserves identifiers such as packed; validate the generated fragment source.
assert.doesNotMatch(SOFT_DIRECTIONAL_SHADOW_GLSL,/\b(?:float|vec[234]|int|bool)\s+(?:packed|input|output|common|partition|active)\b/);
assert.match(SOFT_DIRECTIONAL_SHADOW_GLSL,/vec2 depthChannels=texture2D\(atlas,uv\)\.rg/);
assert.match(SOFT_DIRECTIONAL_SHADOW_GLSL,/smoothstep\(0\.06,0\.18,darkness\)/);
const stock='directLight.color *= getShadow( directionalShadowMap[ i ], vec2(1.0) );\n'
  +'other *= getShadow( spotShadowMap[ i ], vec2(1.0) );';
const shader={uniforms:{},fragmentShader:'#include <packing>\n#include <shadowmap_pars_fragment>\nvoid main() {\n#include <lights_fragment_begin>\n}'};
installSoftDirectionalShadowsForThree(shader,stock,radius);
assert.equal(shader.uniforms.uKomorebiShadowRadius.value,radius);
assert.match(shader.fragmentShader,/komorebiGetDirectionalShadow\( directionalShadowMap\[ i \],/);
assert.match(shader.fragmentShader,/getShadow\( spotShadowMap\[ i \],/);
assert.ok(shader.fragmentShader.indexOf('komorebiSoftDirectionalShadow')<shader.fragmentShader.indexOf('void main() {'));
assert.throws(()=>installSoftDirectionalShadowsForThree({uniforms:{},fragmentShader:'void main() {\n#include <lights_fragment_begin>\n}'},'changed API',radius));
console.log('Soft directional shadows policy PASS');

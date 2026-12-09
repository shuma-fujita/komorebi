import assert from 'node:assert/strict';
import {SHADOW_MAP_TARGET_SIZE,selectShadowMapSize} from '../engine/renderer/ShadowMapSize.js';
assert.equal(SHADOW_MAP_TARGET_SIZE,8192);
for(const [tex,rb,result] of [[16384,16384,8192],[8192,8192,8192],[8192,4096,4096],[2048,8192,2048]]){
 const gl={MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,MAX_VIEWPORT_DIMS:3,getParameter:k=>k===1?tex:k===2?rb:[16384,16384]};
 assert.equal(selectShadowMapSize(gl),result);
}
assert.throws(()=>selectShadowMapSize({MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,MAX_VIEWPORT_DIMS:3,getParameter:()=>512}));
const gl={MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,MAX_VIEWPORT_DIMS:3,getParameter:k=>k===1?16384:k===2?16384:[4096,8192]};
assert.equal(selectShadowMapSize(gl),4096,'viewport width must cap shadow map size');
console.log('Shadow map size fallback PASS');

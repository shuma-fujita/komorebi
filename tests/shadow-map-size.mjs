import assert from 'node:assert/strict';
import {SHADOW_MAP_TARGET_SIZE,selectShadowMapSize} from '../engine/renderer/ShadowMapSize.js';
// Hardware selection must never exceed the configured cap or GPU limits.
for(const [tex,rb,viewport] of [
 [16384,16384,[16384,16384]],
 [8192,8192,[8192,8192]],
 [8192,4096,[8192,8192]],
 [2048,8192,[8192,8192]],
 [16384,16384,[4096,8192]]
]){
 const gl={MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,MAX_VIEWPORT_DIMS:3,
  getParameter:k=>k===1?tex:k===2?rb:viewport};
 const chosen=selectShadowMapSize(gl);
 assert.ok([1024,2048,4096].includes(chosen),'supported resolution');
 assert.ok(chosen<=Math.min(tex,rb,viewport[0],viewport[1],SHADOW_MAP_TARGET_SIZE),'within GPU and quality caps');
 const expected=[4096,2048,1024].find(n=>n<=Math.min(tex,rb,viewport[0],viewport[1],SHADOW_MAP_TARGET_SIZE));
 assert.equal(chosen,expected);
}
assert.throws(()=>selectShadowMapSize({
 MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,MAX_VIEWPORT_DIMS:3,getParameter:()=>512
}));
console.log('Shadow map size fallback PASS');

import assert from 'node:assert/strict';
import {SHADOW_MAP_TARGET_SIZE,selectShadowMapSize} from '../engine/renderer/ShadowMapSize.js';
assert.equal(SHADOW_MAP_TARGET_SIZE,8192);
for(const [tex,rb,result] of [[16384,16384,8192],[8192,8192,8192],[8192,4096,4096],[2048,8192,2048]]){
 const gl={MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,getParameter:k=>k===1?tex:rb};
 assert.equal(selectShadowMapSize(gl),result);
}
assert.throws(()=>selectShadowMapSize({MAX_TEXTURE_SIZE:1,MAX_RENDERBUFFER_SIZE:2,getParameter:()=>512}));
console.log('Shadow map size fallback PASS');

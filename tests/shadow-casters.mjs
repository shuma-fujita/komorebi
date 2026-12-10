// Renderers A/B share this contract. River excavation includes deep side
// walls in the same ground mesh; that must not turn all terrain into a caster.
import assert from 'node:assert/strict';
import {castsDirectionalShadow} from '../engine/3d/renderer/ShadowCasters.js';
const sceneItem=(positions,options={})=>({
 geometry:{positions},position:[0,0,0],visible:true,opacity:1,...options
});
const riverFloor=sceneItem([
  0,-.22,0, 50,-.22,0, 0,-1.22,30,
  50,-1.22,30, 0,-.22,30, 50,-.22,0
]);
assert.equal(castsDirectionalShadow(riverFloor),false,'excavated land/water receives light without casting self-shadows');
assert.equal(castsDirectionalShadow(sceneItem([0,.047,0, 2,.047,0, 2,.047,2])),false,'ground road');
const building=sceneItem([0,0,0, 2,4,0, 0,4,2]);
assert.equal(castsDirectionalShadow(building),true,'building occludes the sun');
assert.equal(castsDirectionalShadow(sceneItem([0,6,0, 2,6,0, 0,6,2])),true,'elevated roof');
assert.equal(castsDirectionalShadow(sceneItem([0,0,0, 2,0,0, 0,0,2],{position:[0,3,0]})),true,'elevated flat object');
assert.equal(castsDirectionalShadow({...building,visible:false}),false,'offscreen objects never leave stale shadows');
assert.equal(castsDirectionalShadow({...building,opacity:.5}),false,'transparent objects are out of scope');
assert.equal(castsDirectionalShadow(null),false,'missing objects cannot occlude');
console.log('Shadow caster terrain/building lifecycle PASS');

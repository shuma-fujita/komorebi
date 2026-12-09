import assert from 'node:assert/strict';
import {createRenderSettings} from '../engine/renderer/RenderSettings.js';
import {createShadowProjection,normalizedShadowBias,SHADOW_BIAS_METERS} from '../engine/renderer/ShadowProjection.js';
import {castsDirectionalShadow} from '../engine/renderer/ShadowCasters.js';
import {MeshRendererA} from '../engine/renderer/MeshRendererA.js';
import {MeshRendererB} from '../engine/renderer/MeshRendererB.js';
const config=createRenderSettings({shadow:{center:[0,0,0],radius:1600}});
const projection=createShadowProjection(config);
assert.deepEqual(projection.center,[0,0,0]);
assert.equal(projection.radius,1600);
// Old .0005 normalized bias at 1600 m corresponded to ~3.2 m.
// The new world-space depth tolerance must stay constant at any valid extent.
assert.ok(Math.abs(normalizedShadowBias(1600)*(4*1600-.1)-SHADOW_BIAS_METERS)<1e-10);
assert.ok(Math.abs(normalizedShadowBias(220)*(4*220-.1)-SHADOW_BIAS_METERS)<1e-10);
assert.ok(SHADOW_BIAS_METERS<.5,'shadow bias must not erase small objects');
assert.ok(normalizedShadowBias(1600)<.0001,'normalized bias should scale with world extent');
assert.equal(Object.isFrozen(projection.center),true);
assert.throws(()=>createRenderSettings({shadow:{radius:-1}}));
assert.throws(()=>createRenderSettings({shadow:{center:[0,NaN,0]}}));
const geometry={positions:[0,0,0,0,6,0,2,0,2]};
const object=x=>({visible:true,opacity:1,geometry,position:[x,0,0],yaw:0});
assert.equal(castsDirectionalShadow(object(0)),true);
const a=Object.create(MeshRendererA.prototype);
a.gl=new Proxy({drawingBufferWidth:800,drawingBufferHeight:500,MAX_VERTEX_ATTRIBS:8},{
 get(o,k){return k in o?o[k]:(...args)=>k==='getParameter'?8:undefined;}
});
a.shadows={program:{},targets:[{framebuffer:1},{framebuffer:2}],position:0,matrix:{},offset:{},yaw:{}};
a.shadowProjection=projection;a.renderSettings=null;
a.lighting={directional:{intensity:1,direction:[.3,.9,.3]},reflected:{intensity:0,direction:[0,1,0]}};
a.prepare=()=>({buffers:{position:1},count:3});
const one=a.renderShadows([object(0)]).matrices[0];
const more=a.renderShadows([object(0),object(700)]).matrices[0];
assert.deepEqual(Array.from(more),Array.from(one),'A caster changes cannot move static shadows');
a.lighting.directional.direction=[-.3,.9,.3];
assert.notDeepEqual(Array.from(a.renderShadows([object(0)]).matrices[0]),Array.from(one),'A sun direction must move shadows');
const light=()=>({castShadow:false,position:{set(...v){this.v=v}},target:{position:{set(...v){this.v=v}},updateMatrixWorld(){}},shadow:{camera:{updateProjectionMatrix(){}}}});
const b=Object.create(MeshRendererB.prototype);
b.shadowProjection=projection;b.lighting={directional:{intensity:1,direction:[.3,.9,.3]},reflected:{intensity:0,direction:[0,1,0]}};
b.sceneLights={directional:light(),reflected:light()};
b.updateShadows([object(0)]);
const pos=b.sceneLights.directional.position.v.slice(),radius=b.sceneLights.directional.shadow.camera.right;
b.updateShadows([object(0),object(700)]);
assert.deepEqual(b.sceneLights.directional.position.v,pos,'B caster changes cannot move shadow camera');
assert.equal(b.sceneLights.directional.shadow.camera.right,radius);
b.updateShadows([]);
assert.equal(b.sceneLights.directional.castShadow,false,'B no casters, no shadow');
console.log('Shadow projection independent of camera/caster count PASS');

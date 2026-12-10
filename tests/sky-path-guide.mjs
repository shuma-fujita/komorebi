import assert from 'node:assert/strict';
import {createSkyGuideProjector,SKY_GUIDE_FRAGMENT} from '../engine/3d/renderer/SkyPathGuide.js';
import {solarPathTracks} from '../komorebi3d/solar-path-guide.js';
const camera={eye:[0,20,0],target:[0,20,-1],fovDegrees:60};
const tracks=[{color:[1,1,1],arcs:[[[0.25,0.3,-1],[0.25,-0.3,-1]]]}];
const project=createSkyGuideProjector(tracks),shown=project(camera,400,300);
assert.equal(shown.length,1);
assert.ok(shown[0].vertices.length>0,'path geometry exists');
assert.equal(shown[0].vertices.length%9,0,'whole triangles');
for(let i=0;i<shown[0].vertices.length;i+=3){
 assert.ok(Math.abs(shown[0].vertices[i])<1.02,'clipped x');
 assert.ok(Math.abs(shown[0].vertices[i+1])<1.02,'clipped y');
 assert.equal(shown[0].vertices[i+2],0);
}
assert.equal(project(camera,400,300),null,'unchanged camera avoids regeneration');
assert.equal(project({...camera,eye:[100,500,100],target:[100,500,99]},400,300),null,'translation does not change sky');
assert.notEqual(project(camera,800,600),null,'viewport refresh');
assert.notEqual(project({...camera,target:[1,20,-1]},400,300),null,'camera orientation refresh');
const hidden=createSkyGuideProjector([{color:[1,1,1],arcs:[[[0,0,1],[0.2,0,1]]]}]);
assert.equal(hidden(camera,400,300)[0].vertices.length,0,'behind camera invisible');
assert.equal(solarPathTracks.length,2);
assert.ok(solarPathTracks.every(t=>t.arcs.some(a=>a.length>1)));
assert.match(SKY_GUIDE_FRAGMENT,/atmosphereSky/);
assert.match(SKY_GUIDE_FRAGMENT,/mix\(sky,uGuideColor,0\.48\)/);
console.log('Sky path background geometry PASS');

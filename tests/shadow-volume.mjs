import assert from 'node:assert/strict';
import {buildVolume} from '../engine/3d/renderer/ShadowVolume.js';
// A planar square facing the light: two caps, four side quads, no interior diagonal.
const p=[0,0,0,0,0,1,1,0,0,1,0,0,0,0,1,1,0,1];
const v=buildVolume(p,[0,1,0]);
assert.equal(v.length/4,36);
assert.ok([...v].every(Number.isFinite));
const directed=new Map();
for(let i=0;i<v.length;i+=12){const keys=[0,4,8].map(k=>Array.from(v.slice(i+k,i+k+4)).join(','));for(let j=0;j<3;j++){const a=keys[j],b=keys[(j+1)%3],key=a+'|'+b;directed.set(key,(directed.get(key)||0)+1);}}
for(const [key,count] of directed){const [a,b]=key.split('|');assert.equal(count,directed.get(b+'|'+a),'closed consistently oriented volume');}
assert.equal(buildVolume(p,[0,-1,0]).length,0);
console.log('Shadow volume topology PASS');

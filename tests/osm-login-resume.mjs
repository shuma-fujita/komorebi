import assert from 'node:assert/strict';
import {saveOsmLoginResume,consumeOsmLoginResume} from '../komorebi3d/maps/osm-login-resume.js';

const original=Object.getOwnPropertyDescriptor(globalThis,'sessionStorage');
const data=new Map();
Object.defineProperty(globalThis,'sessionStorage',{configurable:true,value:{
 getItem:key=>data.get(key)??null,
 setItem:(key,value)=>data.set(key,String(value)),
 removeItem:key=>data.delete(key)
}});
try{
 const game={world:'matsudo',x:125,z:-80,angle:1.5,altitude:42,cameraYaw:2,cameraPitch:.3,zoom:1.2};
 const editor={kind:'poi',osmType:'node',osmId:'474542289',activeSource:'production',
  view:'review',rows:[{key:'name',value:'ファミリーマート'},{key:'level',value:'0'},{key:'',value:'incomplete'}]};
 const state='Z0j12lnM-VGYz_ZtHd5QX2QpKjYaW4RV';
 const make=()=>saveOsmLoginResume({environment:'production',state,game,editor},1000);
 assert.equal(make(),true);
 assert.equal(consumeOsmLoginResume('?code=hi&state=wrong',1100),null,
  'A mismatching OAuth state never restores anything');
 assert.equal(consumeOsmLoginResume('?code=hi&state='+state,1200),null,
  'A mismatching callback consumes its stale snapshot');
 assert.equal(make(),true);
 assert.equal(consumeOsmLoginResume('',1200),null,
  'Ordinary page refresh does not restore or keep a stale OAuth draft');
 assert.equal(consumeOsmLoginResume('?code=hi&state='+state,1300),null);
 assert.equal(make(),true);
 assert.equal(consumeOsmLoginResume('?error=access_denied&state='+state,1300)?.editor.rows[2].value,
  'incomplete','OAuth cancellation restores even unfinished form rows');
 assert.equal(consumeOsmLoginResume('?error=access_denied&state='+state,1400),null,
  'OAuth recovery is one-time only');
 assert.equal(make(),true);
 assert.equal(consumeOsmLoginResume('?code=hi&state='+state,1000+30*60*1000+1),null,
  'Expired OAuth state is never restored');
 assert.equal(saveOsmLoginResume({environment:'test',state,game,editor},10000),true);
 const returned=consumeOsmLoginResume('?code=ok&state='+state,10100);
 assert.equal(returned.environment,'test');
 assert.deepEqual(returned.game,game);
 assert.deepEqual(returned.editor.rows,editor.rows);
 assert.equal(data.size,0,'OAuth resume storage is cleared on callback');
 assert.equal(saveOsmLoginResume({environment:'unknown',state,game,editor}),false);
 console.log('OSM OAuth sessionStorage state and one-time recovery: PASS');
}finally{
 if(original)Object.defineProperty(globalThis,'sessionStorage',original);
 else delete globalThis.sessionStorage;
}

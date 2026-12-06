import assert from 'node:assert/strict';
import {saveOsmLoginResume,consumeOsmLoginResume,
 captureOsmEditorPreviewSource,isOsmEditorPreviewSource} from '../komorebi3d/maps/osm-login-resume.js';
import {buildMap} from '../komorebi3d/maps/map-builder.js';
import {createBuildingEditorPreview} from '../komorebi3d/maps/building-editor-preview.js';
import {shopsInFocusedBuilding} from '../komorebi3d/maps/map-occupants.js';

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
 // A saved, single-building preview must be usable with NO downloaded map.
 const tile={id:'0_0',gridX:0,gridY:0,sizeM:2000};
 const lat=35.78444,lon=139.90061,scale=111320*Math.cos(lat*Math.PI/180);
 const coord=(x,z)=>({lat:lat-z/111320,lon:lon+x/scale});
 const building={type:'way',id:72709448,version:2,
  tags:{building:'yes','building:levels':'5'},
  geometry:[[-12,-10],[12,-10],[12,10],[-12,10],[-12,-10]].map(([x,z])=>coord(x,z))};
 const store={type:'node',id:474542289,version:3,...coord(0,0),
  tags:{shop:'convenience',name:'サンプル店舗','brand:wikidata':'Q123',level:'0'}};
 const unrelated={type:'node',id:987654321,version:1,...coord(180,0),
  tags:{shop:'convenience',name:'遠方店舗','brand:wikidata':'Q999',level:'0'}};
 const built=buildMap({tile,elements:[building,store,unrelated]},{halfSize:1000});
 const feature=built.mapFeatures.find(f=>f.type==='building'&&f.osmId===building.id);
 const shops=shopsInFocusedBuilding(built.mapFeatures,built.labels,'way:'+building.id);
 const previewSource=captureOsmEditorPreviewSource({building:feature,shops});
 assert.ok(isOsmEditorPreviewSource(previewSource,'way:'+building.id));
 assert.equal(isOsmEditorPreviewSource(previewSource,'way:999'),false,
  'Saved preview cannot be substituted for a different building');
 assert.equal(previewSource.shops.length,1,'Only the edited building tenant is retained');
 assert.equal(previewSource.shops[0].osmId,store.id);
 assert.equal(JSON.stringify(previewSource).includes('遠方店舗'),false,
  'An unrelated brand is not saved or requested by the preview');
 const savedEditor={...editor,ownerKey:'way:'+building.id,preview:previewSource};
 assert.equal(saveOsmLoginResume({environment:'production',state,game,editor:savedEditor},5000),true);
 const recovered=consumeOsmLoginResume('?code=ok&state='+state,5100);
 assert.deepEqual(recovered.editor.preview,JSON.parse(JSON.stringify(previewSource)),
  'Saved building geometry survives JSON storage normalization (including negative zero)');
 assert.equal(data.size,0,'Cached geometry and unfinished tags are one-time only');
 const createMeshGeometry=mesh=>mesh;
 const before=createBuildingEditorPreview(recovered.editor.preview.building,
  recovered.editor.preview.shops,createMeshGeometry);
 const after=createBuildingEditorPreview(recovered.editor.preview.building,
  recovered.editor.preview.shops,createMeshGeometry,{
   osmType:'node',osmId:store.id,tags:{...store.tags,name:'再開した編集'}
  });
 assert.ok(before?.geometry.length&&after?.geometry.length,
  'A/B previews regenerate from sessionStorage before map fetch');
 assert.ok(before.logoCandidates.includes('Q123'),'P154 candidate planning works without world maps');
 assert.equal(before.logoCandidates.includes('Q999'),false,
  'No unrelated logo candidate is requested');
 assert.equal(after.sourceMap.elements[1].tags.name,'再開した編集');
 assert.equal(before.sourceMap.elements[1].tags.name,'サンプル店舗',
  'The pre-edit building stays unchanged after a recovered draft');
 assert.equal(store.tags.name,'サンプル店舗','Original OSM data is not mutated');
 console.log('OSM OAuth isolated building preview without map download: PASS');
 console.log('OSM OAuth sessionStorage state and one-time recovery: PASS');
}finally{
 if(original)Object.defineProperty(globalThis,'sessionStorage',original);
 else delete globalThis.sessionStorage;
}

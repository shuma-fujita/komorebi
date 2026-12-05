// Regression tests for the one-key OSM tag-change cache.
import assert from 'node:assert/strict';
const data=new Map();
const store={
 get length(){return data.size;},
 key(i){return [...data.keys()][i]??null;},
 getItem(key){return data.has(key)?data.get(key):null;},
 setItem(key,value){data.set(key,String(value));},
 removeItem(key){data.delete(key);}
};
Object.defineProperty(globalThis,'localStorage',{value:store,configurable:true});
const {getSavedOsmTagChange,getAllSavedOsmTagChanges,saveStoredOsmTagChange,
 releaseStoredOsmTagChange,recordConfirmedOsmTagChanges,reconcilePendingOsmTagChanges,
 applySavedOsmTagChangesToMap,osmTagChangeStorageKey}
 =await import('../komorebi3d/maps/osm-pending-changes.js');
const base={'building:levels':'4'},next={'building:levels':'5'};
const draft=(id)=>({type:'way',id:String(id),osmVersion:null,
 changes:next,baseTags:base});
const map=(id,version,tags)=>({elements:[{type:'way',id:String(id),version,tags:{...tags}}]});

saveStoredOsmTagChange(draft(1));
assert.equal(data.size,1);
assert.ok(data.has('komorebi3d:osm-tag-changes:v2:way/1'));
assert.equal(getSavedOsmTagChange('way',1).osmVersion,null);
assert.equal(reconcilePendingOsmTagChanges(map(1,99,base),{source:'new'}),0);
assert.equal(data.size,1,'A newer version alone does not clear a local review');
const snapshot=map(1,12,base);
assert.equal(applySavedOsmTagChangesToMap(snapshot,{source:'new'}),1);
assert.equal(snapshot.elements[0].version,12,'A test overlay does not change the OSM source version');
assert.equal(snapshot.elements[0].tags['building:levels'],'5');
assert.equal(snapshot.reviewStorageOriginalTags.get('way/1')['building:levels'],'4');
assert.equal(reconcilePendingOsmTagChanges(map(1,99,next),{source:'old'}),0);
assert.equal(reconcilePendingOsmTagChanges({elements:[]},{source:'new'}),0);
assert.equal(reconcilePendingOsmTagChanges(map(1,99,{...next,name:'Unrelated tag'}),{source:'new'}),1);
assert.equal(data.size,0,'Matching local changes are automatically cleared');
saveStoredOsmTagChange({...draft(1),changes:{...next,name:null,shop:'yes'}});
assert.equal(reconcilePendingOsmTagChanges(map(1,100,{...next,shop:'yes',name:'Still present'}),{source:'new'}),0);
assert.equal(reconcilePendingOsmTagChanges(map(1,100,{...next}),{source:'new'}),0);
assert.equal(reconcilePendingOsmTagChanges(map(1,100,{...next,shop:'yes'}),{source:'new'}),1);
assert.equal(data.size,0);

const sent=recordConfirmedOsmTagChanges({type:'way',id:'2',version:17,changes:next,baseTags:base});
assert.equal(sent.entry.version,17,'The downstream 3D patcher still receives version');
assert.equal(getSavedOsmTagChange('way',2).osmVersion,17);
assert.deepEqual(Object.keys(JSON.parse(data.get(osmTagChangeStorageKey('way','2')))),
 ['type','id','osmVersion','changes','baseTags'],'New records have only the five canonical fields');
assert.deepEqual({...getSavedOsmTagChange('way',2).baseTags},base);
assert.throws(()=>saveStoredOsmTagChange(draft(2)),/本番送信済み/);
assert.equal(reconcilePendingOsmTagChanges(map(2,16,base),{source:'new'}),0);
assert.equal(data.size,1);
assert.equal(reconcilePendingOsmTagChanges(map(2,17,next),{source:'old'}),0);
assert.equal(data.size,1,'Never reconcile against the old comparison map');
assert.equal(reconcilePendingOsmTagChanges(map(2,16,next),{source:'new'}),0);
assert.equal(reconcilePendingOsmTagChanges(map(2,null,next),{source:'new'}),0);
assert.equal(applySavedOsmTagChangesToMap(map(2,17,base),{source:'new'}),0,'Do not overlay an already reached version');
assert.equal(reconcilePendingOsmTagChanges(map(2,17,base),{source:'new'}),1);
assert.equal(data.size,0);
assert.equal(getSavedOsmTagChange('way',2),null);
recordConfirmedOsmTagChanges({type:'way',id:'2',version:17,changes:next,baseTags:base});
assert.equal(reconcilePendingOsmTagChanges(map(2,18,base),{source:'new'}),1);
assert.equal(data.size,0,'Later OSM versions supersede local edits');

// Old-format keys are visible to the administrator but never moved or
// silently deleted by current OSM code.
const oldProduction='komorebi3d:osm-production-pending:v1:';
const oldReview='komorebi3d:osm-review-storage-check:v1:';
data.set(oldReview+'way/3',JSON.stringify({
 type:'way',id:'3',version:null,changes:next,tags:next,baseTags:base
}));
data.set(oldProduction+'way/4',JSON.stringify({
 type:'way',id:'4',version:13,changes:next
}));
assert.equal(getSavedOsmTagChange('way',3),null,'Legacy review must never be migrated');
assert.equal(getSavedOsmTagChange('way',4),null,'Legacy production must never be migrated');
assert.equal(getAllSavedOsmTagChanges().length,0,'Only canonical v2 keys are active');
assert.equal(data.size,2,'No old data should be removed without an explicit delete');
releaseStoredOsmTagChange('way',3);
assert.equal(data.size,2,'Releasing v2 never removes the old key');

const {listLocalStorage,deleteLocalStorageKey,keyDescription}
 =await import('../komorebi3d/local-storage-panel.js');
assert.deepEqual(listLocalStorage().map(entry=>entry.key).sort(),
 [oldProduction+'way/4',oldReview+'way/3'].sort());
assert.match(keyDescription(oldProduction+'way/4'),/旧形式/);
const reviewed=data.get(oldReview+'way/3');
assert.throws(()=>deleteLocalStorageKey(oldReview+'way/3','stale'),/変更されました/);
assert.equal(data.size,2,'Failed confirmation must preserve data');
const removed=deleteLocalStorageKey(oldReview+'way/3',reviewed);
assert.equal(removed.key,oldReview+'way/3');
assert.equal(data.size,1,'Only the selected legacy key is deleted');
deleteLocalStorageKey(oldProduction+'way/4',data.get(oldProduction+'way/4'));
assert.equal(data.size,0);

// Legacy v2 payloads are not rewritten: obsolete tags are ignored even if contradictory.
const legacyV2Key=osmTagChangeStorageKey('way','7');
const legacyV2Value=JSON.stringify({type:'way',id:'7',osmVersion:null,
 changes:{'building:levels':'6'},tags:{'building:levels':'99',name:'wrong'},
 baseTags:{'building:levels':'4',name:'以前の名前'}});
data.set(legacyV2Key,legacyV2Value);
assert.equal('tags' in getSavedOsmTagChange('way','7'),false);
const legacyV2Map=map('7',12,{'building:levels':'4',name:'以前の名前'});
assert.equal(applySavedOsmTagChangesToMap(legacyV2Map,{source:'new'}),1);
assert.equal(legacyV2Map.elements[0].tags['building:levels'],'6');
assert.equal(legacyV2Map.elements[0].tags.name,'以前の名前');
assert.equal(data.get(legacyV2Key),legacyV2Value,'Never migrate the old stored JSON');
releaseStoredOsmTagChange('way','7');

// Legacy production v2 had no baseline. Its version and changes still work.
const oldConfirmedKey=osmTagChangeStorageKey('way','8');
const oldConfirmedValue=JSON.stringify({type:'way',id:'8',osmVersion:19,
 changes:{'building:levels':'5'},tags:null,baseTags:null});
data.set(oldConfirmedKey,oldConfirmedValue);
assert.equal(getSavedOsmTagChange('way','8').baseTags,null);
const oldConfirmedMap=map('8',18,base);
assert.equal(applySavedOsmTagChangesToMap(oldConfirmedMap,{source:'new'}),1);
assert.equal(oldConfirmedMap.elements[0].tags['building:levels'],'5');
assert.equal(reconcilePendingOsmTagChanges(map('8',19,next),{source:'new'}),1);
assert.equal(data.has(oldConfirmedKey),false);

// Repeated production writes preserve the first baseline and combine the diffs.
recordConfirmedOsmTagChanges({type:'way',id:'9',version:21,
 changes:{name:'新店舗'},baseTags:{name:'旧店舗',level:'0'}});
recordConfirmedOsmTagChanges({type:'way',id:'9',version:22,
 changes:{level:'1'},baseTags:{name:'新店舗',level:'0'}});
const repeated=getSavedOsmTagChange('way','9');
assert.deepEqual({...repeated.baseTags},{name:'旧店舗',level:'0'});
assert.deepEqual({...repeated.changes},{name:'新店舗',level:'1'});
releaseStoredOsmTagChange('way','9');

// Repeated local reviews also retain the original baseline, without storing tags.
const {saveOsmReviewStorageCheck}=await import('../komorebi3d/maps/osm-review-storage-check.js');
const localReview=(level,previousLevel)=>({osm:{type:'way',id:'10'},
 originalTags:{name:'やよい軒',level:previousLevel},
 tags:level===null?{name:'やよい軒'}:{name:'やよい軒',level},
 changes:{level}});
saveOsmReviewStorageCheck(localReview('1','0'));
saveOsmReviewStorageCheck(localReview('2','1'));
let localRecord=JSON.parse(data.get(osmTagChangeStorageKey('way','10')));
assert.deepEqual(Object.keys(localRecord),['type','id','osmVersion','changes','baseTags']);
assert.deepEqual(localRecord.baseTags,{name:'やよい軒',level:'0'});
assert.deepEqual(localRecord.changes,{level:'2'});
saveOsmReviewStorageCheck(localReview(null,'2'));
localRecord=JSON.parse(data.get(osmTagChangeStorageKey('way','10')));
assert.deepEqual(localRecord.changes,{level:null});
releaseStoredOsmTagChange('way','10');

// Removing a canonical key through the manager invokes the same release API.
saveStoredOsmTagChange(draft(6));
const key=osmTagChangeStorageKey('way','6');
const snapshotValue=data.get(key);
const administrative=deleteLocalStorageKey(key,snapshotValue);
assert.deepEqual(administrative.osm,{type:'way',id:'6'});
assert.equal(data.has(key),false);
assert.equal(getSavedOsmTagChange('way',6),null);
console.log('OSM unified storage + localStorage manager: save, release, reconciliation, no migration, individual deletion PASS');

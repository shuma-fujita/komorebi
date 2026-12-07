// Diagnostic only. No network, geometry generation, or mutation.
export async function compareMapElements(oldMap,newMap,{budgetMs=3,shouldContinue=()=>true,pause=()=>new Promise(resolve=>setTimeout(resolve,0))}={}){
 if(!Array.isArray(oldMap?.elements)||!Array.isArray(newMap?.elements)||oldMap.tile?.id!==newMap.tile?.id)throw Error('incompatible maps');
 if(!(budgetMs>0))throw Error('invalid budget');
 const start=performance.now();let slice=start,cpuMs=0,maxSliceMs=0;
 const index=new Map(),seen=new Set();
 const counts={common:0,changed:0,oldOnly:0,newOnly:0};
 const key=e=>{if(!['node','way','relation'].includes(e?.type)||e.id==null)throw Error('invalid OSM identity');return e.type+'/'+e.id;};
 // Object key order is immaterial; array order (geometry/members) is not.
 function equal(a,b){
  if(a===b)return true;
  if(!a||!b||typeof a!=='object'||typeof b!=='object'||Array.isArray(a)!==Array.isArray(b))return false;
  const keys=Object.keys(a);
  return keys.length===Object.keys(b).length&&keys.every(k=>Object.prototype.hasOwnProperty.call(b,k)&&equal(a[k],b[k]));
 }
 function record(){const ms=performance.now()-slice;cpuMs+=ms;maxSliceMs=Math.max(maxSliceMs,ms);}
 for(const [phase,elements] of [[0,oldMap.elements],[1,newMap.elements]]){
  for(const e of elements){
   if(!shouldContinue())return null;
   const k=key(e);
   if(phase===0){if(index.has(k))throw Error('duplicate old identity: '+k);index.set(k,e);}
   else{
    if(seen.has(k))throw Error('duplicate new identity: '+k);seen.add(k);
    if(!index.has(k))counts.newOnly++;
    else{counts[equal(index.get(k),e)?'common':'changed']++;index.delete(k);}
   }
   if(performance.now()-slice>=budgetMs){record();await pause();slice=performance.now();}
  }
 }
 if(!shouldContinue())return null;
 counts.oldOnly=index.size;record();
 return {...counts,oldTotal:oldMap.elements.length,newTotal:newMap.elements.length,cpuMs,maxSliceMs,elapsedMs:performance.now()-start};
}

// Step 2-A: reuse only an exact whole-building geometry, never a slice.
export function matchingBuildingGeometry(other,key,data){
 if(!other||!data||!key)return null;
 const span=other.buildingSlices?.get(key);
 const candidate=span?other.meshes?.[span.meshIndex]:other.liveMeshes?.get(key);
 if(!candidate||!Object.isFrozen(candidate)||!candidate.positions?.length)return null;
 if(span&&(span.start!==0||span.end!==candidate.positions.length))return null;
 for(const name of ['positions','normals','colors']){
  const a=data[name],b=candidate[name];
  if(!a||!b||a.length!==b.length)return null;
  for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))return null;
 }
 return candidate;
}

// Step 2-B: only previously published, whole, plain building geometry.
export function findReusablePlainBuilding(other,key,input){
 const span=other?.buildingSlices?.get(key);
 if(!span?.plainInput||!input)return null;
 const geometry=other.meshes?.[span.meshIndex];
 if(!geometry||!Object.isFrozen(geometry)||span.start!==0||span.end!==geometry.positions.length)return null;
 if(span.plainInput.shape!==input.shape)return null;
 // Conservative raw OSM equality (key-order differences may miss reuse).
 if(JSON.stringify(span.plainInput.element)!==JSON.stringify(input.element))return null;
 return geometry;
}

// Streaming caller only: consume raw geometry after publication; never touch frozen renderer arrays.
export function releasePublishedMeshData(batch){let released=0;for(const mesh of batch.meshes){for(const name of ['positions','normals','colors']){const a=mesh[name];if(!Array.isArray(a)||Object.isFrozen(a))throw Error('expected mutable build array');released+=a.length;mesh[name]=[];}}batch.meshes.length=0;return released;}

// Count identity-distinct CPU geometry held by the two map mesh collections.
export function countRetainedMapGeometry(worlds){const seen=new Set();let references=0,referencedVertices=0,uniqueVertices=0,numericValues=0;for(const world of worlds){if(!world)continue;for(const g of [...world.meshes,...world.liveMeshes.values()]){if(!g)continue;references++;referencedVertices+=g.vertexCount;if(seen.has(g))continue;seen.add(g);uniqueVertices+=g.vertexCount;for(const name of ['positions','normals','colors'])numericValues+=g[name].length;}}return {references,uniqueMeshes:seen.size,referencedVertices,uniqueVertices,numericValues};}

// Reuse a plain building range without allocating a sliced temporary array.
export function findReusablePlainBuildingSpan(other,key,input){
 const span=other?.buildingSlices?.get(key);
 if(!span?.plainInput||!input)return null;
 const geometry=other.meshes?.[span.meshIndex];
 if(!geometry||!Object.isFrozen(geometry)||!Number.isInteger(span.start)||!Number.isInteger(span.end)||span.start<0||span.end<=span.start||span.end>geometry.positions.length)return null;
 if(span.plainInput.shape!==input.shape||JSON.stringify(span.plainInput.element)!==JSON.stringify(input.element))return null;
 return {geometry,start:span.start,end:span.end};
}

// Reuse a complete grouped geometry, including a different member order.
export function matchBuildingGroup(other,slices,data){
 if(!other||!data||slices.length<2)return null;
 const first=other.buildingSlices?.get(slices[0].osmKey);
 if(!first)return null;
 const geometry=other.meshes?.[first.meshIndex];
 if(!geometry||!Object.isFrozen(geometry)||!geometry.positions?.length||geometry.positions.length!==data.positions.length)return null;
 const ranges=[],keys=new Set();
 for(const s of slices){
  if(keys.has(s.osmKey))return null;
  keys.add(s.osmKey);
  const t=other.buildingSlices.get(s.osmKey);
  if(!t||t.meshIndex!==first.meshIndex||t.end-t.start!==s.end-s.start)return null;
  if(![s.start,s.end,t.start,t.end].every(Number.isInteger)||s.start<0||t.start<0||s.end<=s.start||t.end<=t.start||s.end>data.positions.length||t.end>geometry.positions.length)return null;
  ranges.push({slice:s,start:t.start,end:t.end});
 }
 function covers(spans,length){
  let end=0;
  for(const s of [...spans].sort((a,b)=>a.start-b.start)){
   if(s.start!==end)return false;
   end=s.end;
  }
  return end===length;
 }
 if(!covers(slices,data.positions.length)||!covers(ranges,geometry.positions.length))return null;
 for(const name of ['positions','normals','colors']){
  const a=data[name],b=geometry[name];
  if(!a||!b||a.length!==data.positions.length||b.length!==geometry.positions.length)return null;
  for(const r of ranges)for(let i=0;i<r.end-r.start;i++)
   if(!Object.is(a[r.slice.start+i],b[r.start+i]))return null;
 }
 return {geometry,ranges};
}

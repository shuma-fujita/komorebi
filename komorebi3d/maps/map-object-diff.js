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

// Low-priority regroup: reuse an existing complete anchor across target batch boundaries.
export function* regroupIdleBuildings(anchor,target,{createGeometry,isCached,isProtected=()=>false,onProtected=()=>{},maxPositions=6000,maxMeshes=4}){
 const names=['positions','normals','colors'];
 const index=function*(world){
  const groups=new Map();
  for(const [key,span] of world.buildingSlices){
   let keys=groups.get(span.meshIndex);if(!keys)groups.set(span.meshIndex,keys=[]);
   keys.push(key);yield;
  }
  return groups;
 };
 const anchors=yield* index(anchor),targets=yield* index(target);
 const anchorRefs=new WeakSet();
 for(const g of anchor.meshes){if(g)anchorRefs.add(g);yield;}
 for(const g of anchor.liveMeshes.values()){if(g)anchorRefs.add(g);yield;}
 let serial=0;
 function complete(world,index,keys){
  const g=world.meshes[index];
  if(!g||!keys?.length||keys.length>128||g.positions.length>maxPositions)return null;
  const spans=[];
  for(const key of keys){
   const s=world.buildingSlices.get(key);
   if(!s||s.meshIndex!==index||world.genericPending?.has(key))return null;
   if(isProtected(key)){onProtected();return null;}
   spans.push({key,start:s.start,end:s.end});
  }
  spans.sort((a,b)=>a.start-b.start);
  let end=0;
  for(const s of spans){if(s.start!==end||s.end<=s.start||s.end%9!==0)return null;end=s.end;}
  return end===g.positions.length?{g,spans}:null;
 }
 for(const [ai,keys] of anchors){
  const a=complete(anchor,ai,keys);
  if(!a){yield;continue;}
  const indices=new Set();
  for(const k of keys){const s=target.buildingSlices.get(k);if(s)indices.add(s.meshIndex);}
  if(indices.size<2||indices.size>maxMeshes||keys.some(k=>!target.buildingSlices.has(k))){yield;continue;}
  const groups=[];let total=0,blocked=false;
  for(const i of indices){
   const t=complete(target,i,targets.get(i));
   if(!t||anchorRefs.has(t.g)||isCached(t.g)||anchor.meshes.includes(t.g)||[...anchor.liveMeshes.values(),...target.liveMeshes.values()].includes(t.g)){blocked=true;break;}
   total+=t.g.positions.length;groups.push({i,...t});
  }
  if(blocked||total>maxPositions){yield {blocked};continue;}
  const byKey=new Map();
  for(const t of groups)for(const s of t.spans)byKey.set(s.key,{...s,g:t.g});
  let same=true;
  for(const s of a.spans){
   const t=byKey.get(s.key);
   if(!t||s.end-s.start!==t.end-t.start){same=false;break;}
   for(const name of names){
    for(let j=0;j<s.end-s.start;j++)if(!Object.is(a.g[name][s.start+j],t.g[name][t.start+j])){same=false;break;}
    if(!same)break;
   }
   if(!same)break;
  }
  if(!same){yield;continue;}
  const common=new Set(keys),remainder=[...byKey.values()].filter(s=>!common.has(s.key));
  const data={positions:[],normals:[],colors:[]},offsets=[];
  for(const s of remainder){
   const start=data.positions.length;
   for(const name of names)for(let j=s.start;j<s.end;j++)data[name].push(s.g[name][j]);
   offsets.push({key:s.key,start,end:data.positions.length});
  }
  const residual=data.positions.length?createGeometry({id:groups[0].g.id+':idle:'+ ++serial,...data}):null;
  // No yield between validation, allocation and commit: editor/render cannot interleave.
  const first=groups[0].i,second=groups[1].i;
  for(const t of groups){target.meshes[t.i]=null;targets.delete(t.i);}
  target.meshes[first]=a.g;targets.set(first,[...keys]);
  for(const s of a.spans)Object.assign(target.buildingSlices.get(s.key),{meshIndex:first,start:s.start,end:s.end});
  if(residual){
   target.meshes[second]=residual;targets.set(second,offsets.map(s=>s.key));
   for(const s of offsets)Object.assign(target.buildingSlices.get(s.key),{meshIndex:second,start:s.start,end:s.end});
  }
  // Drop temporary refs before yielding; the generator never keeps replaced geometry across frames.
  groups.length=0;byKey.clear();remainder.length=0;
  for(const name of names)data[name]=[];
  yield {vertices:a.g.vertexCount,meshes:indices.size-(residual?2:1)};
 }
}

// Read-only guard for the pinned renderer cache layouts. Unknown backends fail closed.
export function rendererRetainsGeometry(renderers,geometry){
 for(const r of renderers){
  if(!r)continue;
  if(r.buffers instanceof Map){if(r.buffers.has(geometry))return true;}
  else if(r.geometries instanceof Map){if(r.geometries.has(geometry))return true;}
  else return true; // unknown backend: fail closed
 }
 return false;
}

// Safari fallback: independent, opportunistic frame sampling, no forced deadline.
export function scheduleMapIdleFallback(step,{raf,timer,now,current,eligible,pauseReason=()=> 'paused',delay=160}){
 timer(()=>{
  if(!current())return;
  if(!eligible()){step(null,pauseReason());return;}
  let previous=null;const gaps=[];
  function sample(t){
   if(!current())return;
   if(!eligible()){step(null,pauseReason());return;}
   if(previous!==null)gaps.push(t-previous);
   previous=t;
   if(gaps.length<4){raf(sample);return;}
   const sorted=[...gaps].sort((a,b)=>a-b),low=sorted[0],high=sorted[3],median=(sorted[1]+sorted[2])/2;
   const observed={low,high,median};
   // Permit ordinary refresh-rate jitter; never infer slack from a dropped frame.
   if(low<4||high>40||high-low>Math.max(5,median*.3)){step(null,'frame-jitter',observed);return;}
   // rAF timestamps may be offset from performance.now() on Safari.
   // Anchor the estimate to callback entry, subtract elapsed callback/timer time.
   const entered=now(),frameEnd=entered+Math.min(low,16.7)-4;
   timer(()=>{
    if(!current())return;
    if(!eligible()){step(null,pauseReason(),observed);return;}
    const remaining=frameEnd-now();
    if(remaining<2){step(null,'timer-slack',{...observed,lag:now()-entered});return;}
    step({timeRemaining:()=>Math.max(0,frameEnd-now())},null,{...observed,lag:now()-entered});
   },0);
  }
  raf(sample);
 },delay);
}

// Diagnostic only: count current mesh references and identity-distinct geometry.
// Building spans retain their current offsets after cuts/regrouping. If shared
// references disagree on category totals, classify the whole geometry as unknown.
export function countMapGeometryKinds(worlds){
 const names=['plain','special','live','road','walk','rail','parking','terrain','unknown'];
 const result=Object.fromEntries(names.map(k=>[k,{referenced:0,unique:0}]));
 const seen=new Map();
 function add(g,counts){
  if(!g)return;
  const signature=names.map(k=>counts[k]||0).join(',');
  const entry=seen.get(g);
  if(entry){entry.refs++;if(entry.signature!==signature)entry.mixed=true;}
  else seen.set(g,{counts,signature,refs:1,mixed:false});
 }
 for(const w of worlds){
  if(!w)continue;
  const spans=new Map();
  for(const span of w.buildingSlices.values()){
   let a=spans.get(span.meshIndex);if(!a)spans.set(span.meshIndex,a=[]);a.push(span);
  }
  for(let j=0;j<w.meshes.length;j++){
   const g=w.meshes[j];if(!g)continue;
   const kind=w.meshKinds?.[j];
   if(kind!=='building'){add(g,{[names.includes(kind)?kind:'unknown']:g.vertexCount});continue;}
   const a=spans.get(j)||[];a.sort((x,y)=>x.start-y.start);
   let end=0,plain=0,special=0,valid=true;
   for(const span of a){
    if(span.start!==end||span.end<span.start||span.end%3!==0){valid=false;break;}
    const n=(span.end-span.start)/3;
    if(span.plainInput)plain+=n;else special+=n;
    end=span.end;
   }
   add(g,valid&&end===g.vertexCount*3?{plain,special}:{unknown:g.vertexCount});
  }
  for(const g of w.liveMeshes.values())if(g)add(g,{live:g.vertexCount});
 }
 for(const [g,e] of seen){
  const counts=e.mixed?{unknown:g.vertexCount}:e.counts;
  for(const [k,n] of Object.entries(counts)){result[k].referenced+=n*e.refs;result[k].unique+=n;}
 }
 return result;
}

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
export function matchingBuildingGeometry(other,key,data,report){
 const miss=reason=>{report?.(reason);return null;};
 if(!other||!data||!key)return miss('missing');
 const span=other.buildingSlices?.get(key);
 const candidate=span?other.meshes?.[span.meshIndex]:other.liveMeshes?.get(key);
 if(!candidate)return miss('missing');
 if(!Object.isFrozen(candidate)||!candidate.positions?.length)return miss('invalid');
 if(span&&(span.start!==0||span.end!==candidate.positions.length))return miss('boundary');
 for(const name of ['positions','normals','colors']){
  const a=data[name],b=candidate[name];
  if(!a||!b||a.length!==b.length)return miss('length');
  for(let i=0;i<a.length;i++)if(!Object.is(a[i],b[i]))return miss(name);
 }
 report?.('shared');return candidate;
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
export function findReusablePlainBuildingSpan(other,key,input,report){
 const miss=reason=>{report?.(reason);return null;};
 const span=other?.buildingSlices?.get(key);
 if(!span)return miss('missing');
 if(!span.plainInput||!input)return miss('input-unavailable');
 const geometry=other.meshes?.[span.meshIndex];
 if(!geometry||!Object.isFrozen(geometry)||!Number.isInteger(span.start)||!Number.isInteger(span.end)||span.start<0||span.end<=span.start||span.end>geometry.positions.length)return miss('invalid');
 if(span.plainInput.shape!==input.shape)return miss('shape');
 if(JSON.stringify(span.plainInput.element)!==JSON.stringify(input.element))return miss('osm');
 report?.('reused');return {geometry,start:span.start,end:span.end};
}

// Reuse a complete grouped geometry, including a different member order.
export function matchBuildingGroup(other,slices,data,report){
 const miss=reason=>{report?.(reason);return null;};
 if(!other||!data||slices.length<2)return miss('missing');
 const first=other.buildingSlices?.get(slices[0].osmKey);
 if(!first)return miss('missing');
 const geometry=other.meshes?.[first.meshIndex];
 if(!geometry||!Object.isFrozen(geometry)||!geometry.positions?.length)return miss('invalid');
 if(geometry.positions.length!==data.positions.length)return miss('group-length');
 const ranges=[],keys=new Set();
 for(const s of slices){
  if(keys.has(s.osmKey))return miss('invalid');
  keys.add(s.osmKey);
  const t=other.buildingSlices.get(s.osmKey);
  if(!t)return miss('missing');
  if(t.meshIndex!==first.meshIndex)return miss('boundary');
  if(t.end-t.start!==s.end-s.start)return miss('length');
  if(![s.start,s.end,t.start,t.end].every(Number.isInteger)||s.start<0||t.start<0||s.end<=s.start||t.end<=t.start||s.end>data.positions.length||t.end>geometry.positions.length)return miss('invalid');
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
 if(!covers(slices,data.positions.length)||!covers(ranges,geometry.positions.length))return miss('coverage');
 for(const name of ['positions','normals','colors']){
  const a=data[name],b=geometry[name];
  if(!a||!b||a.length!==data.positions.length||b.length!==geometry.positions.length)return miss('invalid');
  for(const r of ranges)for(let i=0;i<r.end-r.start;i++)
   if(!Object.is(a[r.slice.start+i],b[r.start+i]))return miss(name);
 }
 report?.('shared');return {geometry,ranges};
}

// Low-priority regroup: reuse an existing complete anchor across target batch boundaries.
export function* regroupIdleBuildings(anchor,target,{createGeometry,isCached,isProtected=()=>false,onProtected=()=>{},report,maxPositions=6000,maxMeshes=4}){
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
 let serial=0,completeReason;
 const miss=reason=>{completeReason=reason;return null;};
 function complete(world,index,keys){
  const g=world.meshes[index];
  if(!g||!keys?.length)return miss('invalid');
  if(keys.length>128||g.positions.length>maxPositions)return miss('size');
  const spans=[];
  for(const key of keys){
   const s=world.buildingSlices.get(key);
   if(!s||s.meshIndex!==index)return miss('stale');
   if(world.genericPending?.has(key))return miss('pending');
   if(isProtected(key)){onProtected();return miss('protected');}
   spans.push({key,start:s.start,end:s.end});
  }
  spans.sort((a,b)=>a.start-b.start);
  let end=0;
  for(const s of spans){if(s.start!==end||s.end<=s.start||s.end%9!==0)return miss('coverage');end=s.end;}
  return end===g.positions.length?{g,spans}:miss('coverage');
 }
 for(const [ai,keys] of anchors){
  const a=complete(anchor,ai,keys);
  if(!a){report?.('anchor-'+completeReason,anchor.meshes[ai]?.vertexCount||0);yield;continue;}
  const indices=new Set();
  for(const k of keys){const s=target.buildingSlices.get(k);if(s)indices.add(s.meshIndex);}
  if(indices.size<2||indices.size>maxMeshes||keys.some(k=>!target.buildingSlices.has(k))){report?.(indices.size<2?'single-or-missing':indices.size>maxMeshes?'group-limit':'missing',a.g.vertexCount);yield;continue;}
  const groups=[];let total=0,blocked=false;
  for(const i of indices){
   const t=complete(target,i,targets.get(i));
   if(!t){report?.('target-'+completeReason,a.g.vertexCount);blocked=true;break;}
   if(anchorRefs.has(t.g)){report?.('already-referenced',a.g.vertexCount);blocked=true;break;}
   if(isCached(t.g)){report?.('engine-cache',a.g.vertexCount);blocked=true;break;}
   if(anchor.meshes.includes(t.g)||[...anchor.liveMeshes.values(),...target.liveMeshes.values()].includes(t.g)){report?.('already-referenced',a.g.vertexCount);blocked=true;break;}
   total+=t.g.positions.length;groups.push({i,...t});
  }
  if(blocked||total>maxPositions){if(!blocked)report?.('total-size',a.g.vertexCount);yield {blocked};continue;}
  const byKey=new Map();
  for(const t of groups)for(const s of t.spans)byKey.set(s.key,{...s,g:t.g});
  let same=true,mismatch='length';
  for(const s of a.spans){
   const t=byKey.get(s.key);
   if(!t||s.end-s.start!==t.end-t.start){same=false;break;}
   for(const name of names){
    for(let j=0;j<s.end-s.start;j++)if(!Object.is(a.g[name][s.start+j],t.g[name][t.start+j])){same=false;mismatch=name;break;}
    if(!same)break;
   }
   if(!same)break;
  }
  if(!same){report?.(mismatch,a.g.vertexCount);yield;continue;}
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
  report?.('shared',a.g.vertexCount);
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

// Step 2-K: bounded two-sided regroup. Compare individual building spans,
// independent of the original batch boundaries. No source geometry is kept
// across yields, and no cached/aliased geometry is replaced.
export function* regroupCommonBuildingParts(old,newer,{createGeometry,isCached,isProtected=()=>false,onProtected=()=>{},onRetired,report,maxPositions=6000,maxMeshes=4,maxExtent=160}){
 const names=['positions','normals','colors'],worlds=[old,newer];
 const indices=[new Map(),new Map()],seeds=[];
 for(let side=0;side<2;side++){
  for(const [key,s] of worlds[side].buildingSlices){
   let keys=indices[side].get(s.meshIndex);
   if(!keys)indices[side].set(s.meshIndex,keys=[]);
   keys.push(key);if(side===0)seeds.push(key);yield;
  }
 }
 const tried=new WeakSet();
 let serial=0;
 function read(side,index){
  const w=worlds[side],g=w.meshes[index],keys=indices[side].get(index);
  if(!g||!keys?.length||keys.length>128||!Object.isFrozen(g)||!g.positions?.length||g.positions.length>maxPositions)return null;
  if(names.some(n=>g[n]?.length!==g.positions.length))return null;
  const spans=[];
  for(const key of keys){
   const s=w.buildingSlices.get(key);
   if(!s||s.meshIndex!==index||w.genericPending?.has(key))return null;
   if(isProtected(key)){onProtected();return null;}
   if(!Number.isInteger(s.start)||!Number.isInteger(s.end)||s.end<=s.start||s.end%9!==0)return null;
   spans.push({key,start:s.start,end:s.end,g});
  }
  spans.sort((a,b)=>a.start-b.start);let end=0;
  for(const s of spans){if(s.start!==end)return null;end=s.end;}
  return end===g.positions.length?{index,g,spans}:null;
 }
 function same(a,b){
  if(a.end-a.start!==b.end-b.start)return false;
  for(const n of names)for(let j=0;j<a.end-a.start;j++)if(!Object.is(a.g[n][a.start+j],b.g[n][b.start+j]))return false;
  return true;
 }
 function exclusive(g){
  let refs=0;
  for(const w of worlds){
   for(const x of w.meshes)if(x===g&&++refs>1)return false;
   for(const x of w.liveMeshes.values())if(x===g)return false;
  }
  return refs===1;
 }
 function candidate(key){
  const first=old.buildingSlices.get(key);
  if(!first)return;
  const firstGeometry=old.meshes[first.meshIndex];
  if(!firstGeometry||tried.has(firstGeometry))return;
  tried.add(firstGeometry);
  const groups=[new Map(),new Map()],totals=[0,0];
  function add(side,index){
   if(groups[side].has(index))return true;
   if(groups[side].size>=maxMeshes)return false;
   const a=read(side,index);
   if(!a||totals[side]+a.g.positions.length>maxPositions)return false;
   // Cheap cache check first; exclusive aliases checked before allocation.
   if(isCached(a.g))return false;
   groups[side].set(index,a);totals[side]+=a.g.positions.length;return true;
  }
  if(!add(0,first.meshIndex)){report?.(isCached(firstGeometry)?'parts-engine-cache':'parts-ineligible',firstGeometry.vertexCount);return {blocked:true};}
  // Expand via matching OSM keys, within a bounded local transaction.
  for(let round=0;round<maxMeshes*2;round++){
   const before=groups[0].size+groups[1].size;
   for(let side=0;side<2;side++)for(const a of groups[side].values())for(const span of a.spans){
    const other=worlds[1-side].buildingSlices.get(span.key);
    if(other)add(1-side,other.meshIndex);
   }
   if(before===groups[0].size+groups[1].size)break;
  }
  if(!groups[1].size){report?.('parts-no-target',firstGeometry.vertexCount);return {blocked:true};}
  const byKey=groups.map(gs=>new Map([...gs.values()].flatMap(a=>a.spans.map(s=>[s.key,s]))));
  const common=[];
  let minX=Infinity,maxX=-Infinity,minZ=Infinity,maxZ=-Infinity;
  for(const [k,a] of byKey[0]){
   const b=byKey[1].get(k);if(!b||!same(a,b))continue;
   // Bound the shared chunk's actual horizontal extent, not generation order.
   let loX=minX,hiX=maxX,loZ=minZ,hiZ=maxZ;
   for(let j=a.start;j<a.end;j+=3){
    const x=a.g.positions[j],z=a.g.positions[j+2];
    loX=Math.min(loX,x);hiX=Math.max(hiX,x);loZ=Math.min(loZ,z);hiZ=Math.max(hiZ,z);
   }
   if(hiX-loX>maxExtent||hiZ-loZ>maxExtent)continue;
   minX=loX;maxX=hiX;minZ=loZ;maxZ=hiZ;common.push(a);
  }
  if(!common.length){report?.('parts-no-match',firstGeometry.vertexCount);return;}
  const keys=new Set(common.map(s=>s.key));
  const rest=byKey.map(map=>[...map.values()].filter(s=>!keys.has(s.key)));
  // Never increase per-world draw mesh count in this first experiment.
  if(rest.some((r,side)=>1+Number(r.length>0)>groups[side].size)){
   report?.('parts-mesh-count',common.reduce((n,s)=>n+(s.end-s.start)/3,0));return;
  }
  for(const gs of groups)for(const a of gs.values())if(!exclusive(a.g)){
   report?.('parts-alias',firstGeometry.vertexCount);return {blocked:true};
  }
  // No yield between validation and atomic commit. All allocations precede mutation.
  const build=(spans,id)=>{
   const data={positions:[],normals:[],colors:[]},offsets=[];
   for(const s of spans){
    const start=data.positions.length;
    for(const n of names)for(let j=s.start;j<s.end;j++)data[n].push(s.g[n][j]);
    offsets.push({key:s.key,start,end:data.positions.length});
   }
   return {geometry:createGeometry({id,...data}),offsets};
  };
  const id='map-parts:'+firstGeometry.id+':'+ ++serial;
  const shared=build(common,id+':common');
  const residual=rest.map((r,side)=>r.length?build(r,id+':'+side):null);
  let removed=0;
  for(let side=0;side<2;side++){
   const w=worlds[side],slots=[...groups[side].keys()];
   for(const slot of slots){w.meshes[slot]=null;indices[side].delete(slot);}
   function put(slot,item){
    w.meshes[slot]=item.geometry;if(w.meshKinds)w.meshKinds[slot]='building';
    indices[side].set(slot,item.offsets.map(s=>s.key));
    for(const s of item.offsets)Object.assign(w.buildingSlices.get(s.key),{meshIndex:slot,start:s.start,end:s.end});
   }
   put(slots[0],shared);
   if(residual[side])put(slots[1],residual[side]);
   removed+=slots.length-1-Number(!!residual[side]);
  }
  // All original descriptors were exclusive and have now been detached.
  if(onRetired)for(const gs of groups)for(const a of gs.values())onRetired(a.g);
  report?.('parts-shared',shared.geometry.vertexCount);
  return {vertices:shared.geometry.vertexCount,meshes:removed};
 }
 for(const key of seeds)yield candidate(key);
}

// The queue owns only retired descriptors, not active meshes. One attempt per
// idle slice; B can refuse until its scene has reconciled, including hidden views.
export function createRetiredGeometryQueue({renderers,worlds}){
 const pending=new Set();
 let released=0,vertices=0;
 return {
  get pending(){return pending.size;},get released(){return released;},get vertices(){return vertices;},
  add(g){pending.add(g);},
  step(){
   const g=pending.values().next().value;
   if(!g)return;
   pending.delete(g);
   // Recheck all map owners before touching either renderer.
   for(const w of worlds()){
    if(w.meshes.includes(g))return;
    for(const x of w.liveMeshes.values())if(x===g)return;
   }
   let retained=false;
   for(const r of renderers()){
    if(!r||!rendererRetainsGeometry([r],g))continue;
    if(typeof r.releaseGeometry==='function')r.releaseGeometry(g);
    if(rendererRetainsGeometry([r],g))retained=true;
   }
   if(retained)pending.add(g);
   else{released++;vertices+=g.vertexCount;}
  }
 };
}

// Step 3-A: compare a complete transport asset by source identity and all
// rendered attributes. Store indices, not extra strong geometry references.
export function matchingTransportGeometry(other,key,data){
 const index=other?.transportIndices?.get(key);
 if(!Number.isInteger(index)||index<0)return null;
 const g=other.meshes?.[index];
 if(!g||!Object.isFrozen(g)||!data?.positions?.length)return null;
 for(const n of ['positions','normals','colors']){
  const a=data[n],v=g[n];
  if(!a||!v||a.length!==v.length)return null;
  for(let i=0;i<a.length;i++)if(!Object.is(a[i],v[i]))return null;
 }
 return g;
}

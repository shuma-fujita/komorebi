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

// Pure state transition shared by P154-first and Registry fallback candidates.
export function advanceRemoteLogoCandidates(ids,failed,fallbacks={}){
 const rejected=new Set(failed);
 const next=new Set(ids.filter(id=>!rejected.has(id)));
 for(const id of rejected){
  for(const alternative of fallbacks[id]||[])if(!rejected.has(alternative))next.add(alternative);
 }
 return [...next];
}

// Each store's logo can become ready independently. A pending or stalled
// candidate for another store in the same building must not block it.
export function partitionRemoteLogoCandidates(ids,isReady){
 const ready=[],waiting=[];
 for(const id of ids)(isReady(id)?ready:waiting).push(id);
 return {ready,waiting};
}

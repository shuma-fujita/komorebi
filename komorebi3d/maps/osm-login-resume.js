// One-time editor/game state for an OSM OAuth round trip, never for normal reload.
// No OAuth credentials, tokens or user identifiers are stored here.
const KEY='komorebi3d:osm-oauth-editor-resume:v1';
const TTL_MS=30*60*1000;
const getStore=()=>{try{return sessionStorage;}catch(_){return null;}};

export function saveOsmLoginResume({environment,state,game,editor},now=Date.now()){
 const storage=getStore();
 if(!storage||!['test','production'].includes(environment)||
  typeof state!=='string'||!/^[a-zA-Z0-9_-]{16,}$/.test(state)||
  !game||!editor)return false;
 try{
  storage.setItem(KEY,JSON.stringify({version:1,environment,state,createdAt:now,game,editor}));
  return true;
 }catch(_){return false;}
}

export function consumeOsmLoginResume(search,now=Date.now()){
 const storage=getStore();
 if(!storage)return null;
 // A regular reload must not restore, or leave a stale draft for a later visit.
 const params=new URLSearchParams(search||'');
 if(!params.has('code')&&!params.has('error')){
  try{storage.removeItem(KEY);}catch(_){}
  return null;
 }
 let saved;
 try{saved=JSON.parse(storage.getItem(KEY)||'null');}
 catch(_){saved=null;}
 try{storage.removeItem(KEY);}catch(_){}
 if(!saved||saved.version!==1||!['test','production'].includes(saved.environment)||
  typeof saved.state!=='string'||params.get('state')!==saved.state||
  !Number.isFinite(saved.createdAt)||now<saved.createdAt||now-saved.createdAt>TTL_MS||
  !saved.game||!saved.editor)return null;
 return {environment:saved.environment,game:saved.game,editor:saved.editor};
}

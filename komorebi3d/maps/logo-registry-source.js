// Optional external logo catalog. No dependency on the external application's JavaScript.
import {loadPublicLogoMappings,getLogoMapping,validLogoDomain} from './logo-mappings.js?v=logo-draw-20261203';
const BASE='https://shuma-fujita.github.io/chappy-devkit/logo-registry/';
const VALID_FILE=/^(?:horizontal|symbol)(?:_[0-9]+)?\.(?:svg|png|webp)$/;
const imagePromises=new Map(),imageErrors=new Map();
let catalog=null,catalogPending=null;
const domainList=data=>new Set(Object.values(data.brands).concat(Object.values(data.names),Object.values(data.stores)));
async function readRegistryIndex(){
 const controller=new AbortController();
 const timer=setTimeout(()=>controller.abort(),6000);
 try{
  const response=await fetch(BASE+'index.json',{cache:'no-store',signal:controller.signal,credentials:'omit'});
  if(!response.ok)throw Error('Logo Registry HTTP '+response.status);
  const body=await response.json();
  if(!Array.isArray(body?.brands))throw Error('Logo Registry index format');
  return body.brands;
 }finally{clearTimeout(timer)}
}
// Start early, but never await this from geometry loading or the game loop.
// Failure is contained: ordinary walls and controls remain usable.
export function loadLogoRegistryCatalog(){
 if(catalogPending)return catalogPending;
 catalogPending=(async()=>{
  const mappings=await loadPublicLogoMappings();
  const mapped=domainList(mappings);
  const records=new Map();
  if(mapped.size){
   for(const row of await readRegistryIndex()){
    if(!row||!validLogoDomain(row.domain)||row.folder!==row.domain||
       !mapped.has(row.domain)||!Array.isArray(row.logos))continue;
    const logos=new Map();
    for(const logo of row.logos){
     if(!['horizontal','symbol'].includes(logo?.type)||!VALID_FILE.test(logo.file)||
        !logo.file.startsWith(logo.type+'.')&&!logo.file.startsWith(logo.type+'_'))continue;
     const width=Number(logo.width),height=Number(logo.height);
     if(!(width>0&&height>0&&width<30000&&height<30000))continue;
     logos.set(logo.type,{file:logo.file,ratio:width/height});
    }
    if(logos.size)records.set(row.domain,logos);
   }
  }
  catalog={mappings,records};
  return catalog;
 })().catch(error=>{
  console.warn('Optional logo registry unavailable:',error?.message||error);
  return null;
 });
 return catalogPending;
}
export function getLogoRegistryCatalog(){return catalog;}
export function resolveMappedLogoDomain(tags,element){
 if(!catalog)return null;
 const item={tags,osmType:element?.type,osmId:element?.id};
 const domain=getLogoMapping(catalog.mappings,item,'store')||
  getLogoMapping(catalog.mappings,item,'brand')||
  getLogoMapping(catalog.mappings,item,'name');
 return domain&&catalog.records.has(domain)?domain:null;
}
export function registryLogoChoice(domain,upper=false){
 if(!catalog||!validLogoDomain(domain))return null;
 const logos=catalog.records.get(domain);
 if(!logos)return null;
 const preferred=upper?'symbol':'horizontal';
 const type=logos.has(preferred)?preferred:(preferred==='symbol'?'horizontal':'symbol');
 const item=logos.get(type);
 if(!item)return null;
 return {id:'registry:'+domain+':'+type,domain,type,ratio:item.ratio,
  url:BASE+'logos/'+encodeURIComponent(domain)+'/'+encodeURIComponent(item.file)};
}
export function registryLogoForId(id){
 const match=/^registry:([a-z0-9.-]+):(horizontal|symbol)$/.exec(String(id));
 if(!match)return null;
 const choice=registryLogoChoice(match[1],match[2]==='symbol');
 return choice?.id===id?choice:null;
}
export function registryImageError(id){return imageErrors.get(id)||null;}
export function loadRegistryLogoImage(id){
 const choice=registryLogoForId(id);
 if(!choice)return Promise.reject(Error('Registry logo unavailable'));
 if(imagePromises.has(id))return imagePromises.get(id);
 const job=new Promise((resolve,reject)=>{
  const image=new Image();
  image.crossOrigin='anonymous';image.decoding='async';
  const timer=setTimeout(()=>finish(Error('Registry logo timeout')),7000);
  let done=false;
  const finish=(error)=>{
   if(done)return;
   done=true;clearTimeout(timer);image.onload=null;image.onerror=null;
   if(error){imageErrors.set(id,error.message);reject(error)}
   else resolve(image);
  };
  image.onload=()=>image.naturalWidth&&image.naturalHeight?finish(null):finish(Error('Empty registry logo'));
  image.onerror=()=>finish(Error('Registry logo failed to load'));
  image.src=choice.url;
 });
 imagePromises.set(id,job);
 return job;
}

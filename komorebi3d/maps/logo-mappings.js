// Public mapping data belongs to Komorebi. No Devkit JS or storage dependency.
const EMPTY=()=>({version:1,brands:{},names:{},stores:{}});
const DOMAIN=/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z]{2,63}$/;
const REPO_API='https://api.github.com/repos/shuma-fujita/komorebi';
const FILE='komorebi3d/maps/logo-mappings.json';
export const LOGO_PICKER_URL='https://shuma-fujita.github.io/chappy-devkit/logo-registry/index.html';
export const LOGO_PICKER_ORIGIN=new URL(LOGO_PICKER_URL).origin;
export const logoMappingUrl=new URL('./logo-mappings.json',import.meta.url).href;

export function validLogoDomain(domain){
 return typeof domain==='string'&&domain.length<=253&&DOMAIN.test(domain);
}
export function validLogoSelection(value){
 return value&&typeof value==='object'&&value.type==='logo-selected'&&value.version===1&&validLogoDomain(value.domain);
}
export function logoMappingKey(item,scope){
 const tags=item?.tags||{};
 if(scope==='store'){
  const type=item?.osmType,id=item?.osmId;
  return ['node','way','relation'].includes(type)&&/^[1-9]\d*$/.test(String(id))?type+'/'+id:null;
 }
 const brand=typeof tags.brand==='string'?tags.brand:'';
 const name=typeof tags.name==='string'?tags.name:'';
 const permitted=s=>s.trim()&&!['__proto__','prototype','constructor'].includes(s);
 if(scope==='brand')return permitted(brand)?brand:null;
 if(scope==='name')return !brand.trim()&&permitted(name)?name:null;
 return null;
}
export function logoMappingScope(item){
 return logoMappingKey(item,'brand')?'brand':logoMappingKey(item,'name')?'name':'store';
}
const RECORDS=['brands','names','stores'];
const isPlain=value=>Boolean(value)&&typeof value==='object'&&!Array.isArray(value)&&Object.getPrototypeOf(value)===Object.prototype;
export function parseLogoMappings(value){
 if(!isPlain(value)||value.version!==1)throw Error('ロゴ設定JSONのversionが不正です');
 const result=EMPTY();
 for(const key of RECORDS){
  if(!isPlain(value[key]))throw Error('ロゴ設定JSONの'+key+'が不正です');
  for(const [id,domain] of Object.entries(value[key])){
   if(!id||id==='__proto__'||id==='constructor'||id==='prototype'||!validLogoDomain(domain))
    throw Error('ロゴ設定JSONに不正な紐付けがあります');
   Object.defineProperty(result[key],id,{value:domain,writable:true,configurable:true,enumerable:true});
  }
 }
 return result;
}
export function setLogoMapping(data,item,scope,domain){
 const key=logoMappingKey(item,scope);
 if(!key)throw Error('この店舗には設定できる識別情報がありません');
 if(domain!==null&&!validLogoDomain(domain))throw Error('ドメインが不正です');
 const next=parseLogoMappings(data);
 const collection=scope==='brand'?'brands':scope==='name'?'names':'stores';
 if(domain===null)delete next[collection][key];else Object.defineProperty(next[collection],key,{value:domain,writable:true,configurable:true,enumerable:true});
 return next;
}
export function getLogoMapping(data,item,scope){
 const key=logoMappingKey(item,scope);
 const collection=scope==='brand'?'brands':scope==='name'?'names':'stores';
 return key?data?.[collection]?.[key]||'': '';
}
// Resolve the effective rendering scope without mutating explicit GitHub mappings.
 // Store override > explicit brand > explicit name > brand entry matched by name
 // only when OSM brand is absent. All keys must match exactly.
export function resolveLogoMapping(data,item){
 const direct=getLogoMapping(data,item,'store')||
  getLogoMapping(data,item,'brand')||
  getLogoMapping(data,item,'name');
 if(direct)return direct;
 const name=logoMappingKey(item,'name');
 return name&&Object.hasOwn(data?.brands??{},name)?data.brands[name]:'';
}
export async function loadPublicLogoMappings(){
 const controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),8000);
 try{
  const response=await fetch(logoMappingUrl+'?t='+Date.now(),{cache:'no-store',signal:controller.signal});
  if(!response.ok)throw Error('公開ロゴ設定の取得に失敗 HTTP '+response.status);
  return parseLogoMappings(await response.json());
 }finally{clearTimeout(timeout)}
}
function encodeBase64Unicode(str){
 const bytes=new TextEncoder().encode(str);let binary='';
 for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));
 return btoa(binary);
}
export async function saveLogoMapping(token,item,scope,domain){
 const key=logoMappingKey(item,scope);
 if(!key)throw Error('設定対象が不正です');
 if(domain!==null&&!validLogoDomain(domain))throw Error('ドメインが不正です');
 if(!token?.trim())throw Error('GitHub PATが必要です');
 const url=REPO_API+'/contents/'+FILE,headers={
  Accept:'application/vnd.github+json',Authorization:'Bearer '+token.trim(),
  'Content-Type':'application/json','X-GitHub-Api-Version':'2022-11-28'
 };
 // Always read the current main file before updating; GitHub verifies sha for conflicts.
 const current=await fetch(url+'?ref=main',{headers,cache:'no-store'});
 if(!current.ok)throw Error('GitHubの設定読み取りに失敗 HTTP '+current.status);
 const raw=await current.json();
 if(typeof raw.content!=='string'||typeof raw.sha!=='string')throw Error('GitHubファイル形式が不正です');
 const bytes=Uint8Array.from(atob(raw.content.replace(/\s/g,'')),ch=>ch.charCodeAt(0));
 const data=parseLogoMappings(JSON.parse(new TextDecoder().decode(bytes)));
 const updated=setLogoMapping(data,item,scope,domain);
 const response=await fetch(url,{method:'PUT',headers,body:JSON.stringify({
  message:'common: Update logo mapping ('+scope+' '+key+')',
  sha:raw.sha,branch:'main',content:encodeBase64Unicode(JSON.stringify(updated,null,2)+'\n')
 })});
 if(!response.ok)throw Error(response.status===409?'GitHub mainが更新されました。再試行してください':response.status===401||response.status===403?'GitHub書き込み権限またはPATを確認してください':'GitHub保存失敗 HTTP '+response.status);
 return updated;
}

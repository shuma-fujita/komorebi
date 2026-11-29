import {isIgnoredWikidataLogo} from '../objects/buildings/logos/wikidata-logo-ignore.js';
// Runtime-only Wikimedia logo resolver. One request and decoded image per Wikidata entity.
// Fail closed: the caller retains its bundled PNG on network/CORS/metadata errors.
// Report runtime stages without coupling the resolver to a panel or renderer.
export function reportWikidataLogoStage(id,stage,state,detail=''){
 if(typeof window==='undefined')return;
 const event=new CustomEvent('komorebi:wikidata-logo',{detail:{id,stage,state,detail:String(detail).slice(0,180)}});
 window.dispatchEvent(event);
}
const logoStages=new Map();
const lawsonStages=new Map();
const adoptedColors=new Map();
let logoImageUrl='';
let logoFileName='';
let logoSelection='未選択';
function mountLogoCopyButton(panel){
 if(panel.querySelector('[data-wikidata-copy]'))return;
 const button=document.createElement('button');
 button.type='button';
 button.dataset.wikidataCopy='';
 button.textContent='📋 診断結果をコピー';
 button.style.cssText='display:block;margin-top:8px;padding:7px 12px;border-radius:7px;border:1px solid #799781;background:#e2eddf;color:#20302a;font-weight:700;cursor:pointer';
 const feedback=document.createElement('span');
 feedback.setAttribute('aria-live','polite');
 feedback.style.cssText='display:block;margin-top:4px';
 button.addEventListener('click',async()=>{
  const content=panel.querySelector('[data-wikidata-diagnostic]');
  const result=[...(content?.children||[])].map(child=>child.textContent.trim()).filter(Boolean).join('\n');
  try{
   if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(result);
   else{
    const input=document.createElement('textarea');input.value=result;
    input.style.cssText='position:fixed;left:-9999px;top:0';
    document.body.append(input);input.select();
    const ok=document.execCommand('copy');input.remove();
    if(!ok)throw Error('コピーできませんでした');
   }
   feedback.textContent='コピーしました';
  }catch(error){feedback.textContent='コピー失敗：'+(error?.name||'UnknownError')+'。長押しで診断文を選択してください。';}
 });
 panel.append(button,feedback);
}

function renderLogoDiagnostic(){
 const panel=typeof document!=='undefined'?document.getElementById('wikidata-logo-status'):null;
 if(!panel)return;
 const stage=key=>{
  const value=logoStages.get(key);
  return value?value.state==='loading'?'取得中':value.state==='success'?'成功'+(value.detail?' ('+value.detail+')':''):value.state==='failed'?'失敗 ('+value.detail+')':value.state==='cancelled'?'中断（再生成）':'待機中':'待機中';
 };
 const error=logoStages.get('error');
 const escape=value=>String(value).replace(/[&<>"]/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[ch]));
 let content=panel.querySelector('[data-wikidata-diagnostic]');
 if(!content){
  content=document.createElement('div');
  content.dataset.wikidataDiagnostic='';
  panel.prepend(content);
 }
 content.innerHTML='<strong>🖼️ Wikidataロゴ診断（実測）</strong>'+
  '<div>対象：McDonald’s / Q38076</div>'+
  '<div>Wikidata：'+escape(stage('wikidata'))+' ・ P154：'+escape(stage('p154'))+'</div>'+
  '<div>選択方式：'+escape(logoSelection)+' ・ 採用ファイル：'+escape(logoFileName||'未取得')+'</div>'+
  '<div>Commons：'+escape(stage('commons'))+' ・ テクスチャ：A '+escape(stage('A'))+' / B '+escape(stage('B'))+'</div>'+ 
  '<div>取得ロゴURL：'+(logoImageUrl?'<a href="'+escape(logoImageUrl)+'" target="_blank" rel="noopener noreferrer" style="overflow-wrap:anywhere">'+escape(logoImageUrl)+'</a>':'未取得')+'</div>'+
  '<div>Commonsページ：'+(logoFileName?'<a href="'+escape('https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(logoFileName.replace(/ /g,'_')))+'" target="_blank" rel="noopener noreferrer" style="overflow-wrap:anywhere">'+escape('https://commons.wikimedia.org/wiki/File:'+encodeURIComponent(logoFileName.replace(/ /g,'_')))+'</a>':'未取得')+'</div>'+
  '<div>Wikidataページ：<a href="https://www.wikidata.org/wiki/Q38076" target="_blank" rel="noopener noreferrer">https://www.wikidata.org/wiki/Q38076</a></div>'+
  '<div>'+(error?'PNGフォールバック：'+escape(error.detail):'取得処理：'+(logoStages.size?'実行中／結果表示':'対象ロゴの描画待ち'))+'</div>';
 const lawson=(key)=>{const x=lawsonStages.get(key);return x?x.state+'：'+x.detail:'未測定';};
 content.innerHTML+='<div style="margin-top:10px;border-top:1px solid #aaa;padding-top:8px"><strong>🏪 ローソン背景色診断 / Q1557223</strong></div>'+
  '<div>UV看板：'+escape(lawson('face'))+'</div>'+
  '<div>Commons四隅：'+escape(lawson('corners'))+'</div>'+
  '<div>背景採用：'+escape(lawson('background'))+'</div>'+ 
  '<div>ロゴ寸法：'+escape(lawson('size'))+'</div>'+
  '<div>テクスチャ A：'+escape(lawson('A'))+' / B：'+escape(lawson('B'))+'</div>';
 for(const [id,color] of adoptedColors){
  const line=document.createElement('div');line.textContent='Commons背景 '+id+'：'+color;content.append(line);
 }
 mountLogoCopyButton(panel);
}
if(typeof window!=='undefined')window.addEventListener('komorebi:wikidata-logo',event=>{
 const {id,stage,state,detail}=event.detail||{};
 if(stage==='adoptedColor'&&/^Q[1-9]\d*$/.test(id)){adoptedColors.set(id,detail);renderLogoDiagnostic();return;}
 if(!stage||!['Q38076','Q1557223'].includes(id))return;
 (id==='Q38076'?logoStages:lawsonStages).set(stage,{state,detail});
 renderLogoDiagnostic();
});
if(typeof document!=='undefined'){
 const panel=document.getElementById('wikidata-logo-status');
 if(panel){
  const content=document.createElement('div');
  content.dataset.wikidataDiagnostic='';
  while(panel.firstChild)content.append(panel.firstChild);
  panel.append(content);
  mountLogoCopyButton(panel);
 }
}
// Optional Commons file override per Wikidata entity. Remove an entry to use P154 automatically.
const logoOverrides=Object.freeze({
 Q38076:"McDonald's square 2020.svg",
 Q244457:"Subway 2016 logo.svg",
 Q848773:"Matsuya Foods.svg"
});
const pending=new Map();
function rankStatement(statement,now){
 if(statement.rank==='deprecated'||statement.mainsnak?.snaktype!=='value')return -1;
 const qualifiers=statement.qualifiers||{};
 const timestamp=snak=>Date.parse(snak?.datavalue?.value?.time?.replace(/^\+/,'')||'');
 const starts=(qualifiers.P580||[]).map(timestamp).filter(Number.isFinite);
 const ends=(qualifiers.P582||[]).map(timestamp).filter(Number.isFinite);
 if(starts.length&&Math.min(...starts)>now)return -1;
 if(ends.length&&Math.max(...ends)<now)return -1;
 return (statement.rank==='preferred'?100:0)+(starts.length?10:0)+(starts.length?Math.max(...starts)/1e14:0);
}
export function selectWikidataLogoFile(entity,now=Date.now()){
 return (entity?.claims?.P154||[]).map((s,i)=>({s,i,score:rankStatement(s,now)}))
  .filter(x=>x.score>=0&&typeof x.s.mainsnak?.datavalue?.value==='string')
  .sort((a,b)=>b.score-a.score||a.i-b.i)[0]?.s.mainsnak.datavalue.value??null;
}
async function json(url){
 const response=await fetch(url,{mode:'cors',credentials:'omit'});
 if(!response.ok)throw Error('Wikimedia HTTP '+response.status);
 return response.json();
}
function loadImage(url){
 return new Promise((resolve,reject)=>{
  const image=new Image();image.crossOrigin='anonymous';image.decoding='async';
  image.onload=()=>image.naturalWidth&&image.naturalHeight?resolve(image):reject(Error('Empty Wikimedia logo'));
  image.onerror=()=>reject(Error('Wikimedia image CORS/load failed'));
  image.src=url;
 });
}
export function loadWikidataLogo(id){
 if(!/^Q[1-9]\d*$/.test(id))return Promise.reject(Error('Invalid Wikidata id'));
 // Enforce the same exclusion at the network boundary, including future callers.
 if(isIgnoredWikidataLogo(id))return Promise.reject(Error('Wikidata logo ignored: '+id));
 if(!pending.has(id))pending.set(id,(async()=>{
  reportWikidataLogoStage(id,'wikidata','loading');
  const api='https://www.wikidata.org/w/api.php?origin=*&format=json&action=wbgetentities&props=claims&ids='+encodeURIComponent(id);
  const entity=(await json(api)).entities?.[id];
  if(!entity)throw Error('Wikidata entity missing');
  reportWikidataLogoStage(id,'wikidata','success');
  reportWikidataLogoStage(id,'p154','loading');
  const automaticFile=selectWikidataLogoFile(entity);
  const overrideFile=logoOverrides[id];
  if(!automaticFile&&!overrideFile)throw Error('Wikidata P154 missing');
  reportWikidataLogoStage(id,'p154',automaticFile?'success':'failed',automaticFile||'Wikidata P154 missing');
  const candidates=[...(overrideFile?[{filename:overrideFile,mode:'手動指定'}]:[]),
   ...(automaticFile&&automaticFile!==overrideFile?[{filename:automaticFile,mode:'自動選択（P154）'}]:[])];
  let lastError;
  for(const {filename,mode} of candidates){
   logoFileName=filename;
   logoImageUrl='';
   logoSelection=mode;
   reportWikidataLogoStage(id,'commons','loading');
   try{
    const commons='https://commons.wikimedia.org/w/api.php?origin=*&format=json&action=query&prop=imageinfo&iiprop=url&iiurlwidth=512&titles='+encodeURIComponent('File:'+filename);
    const result=await json(commons);
    const pages=Object.values(result.query?.pages||{});
    const page=pages.find(p=>p.imageinfo?.length)||pages[0];
    const info=page?.imageinfo?.[0];
    const url=info?.thumburl||info?.url;
    if(!url){
     const reason=result.error?.info||result.warnings?.query?.['*']||
      (page?.missing!==undefined?'Commons file missing: '+filename:'Commons imageinfo URL missing');
     throw Error(String(reason).slice(0,180));
    }
    let parsed;
    try{parsed=new URL(url);}catch{throw Error('Invalid Commons image URL');}
    if(parsed.protocol!=='https:'||!['upload.wikimedia.org','thumb.wikimedia.org'].includes(parsed.hostname))
     throw Error('Unexpected Commons image host: '+parsed.hostname);
    const image=await loadImage(parsed.href);
    logoImageUrl=parsed.href;
    // Keep the exact Commons file identity with the decoded image for file-specific processing.
    image.commonsFilename=filename;
    reportWikidataLogoStage(id,'commons','success',image.naturalWidth+'×'+image.naturalHeight);
    return image;
   }catch(error){
    lastError=error;
    reportWikidataLogoStage(id,'commons','failed',error?.message||error);
   }
  }
  throw lastError||Error('Commons logo unavailable');
 })().catch(error=>{
  reportWikidataLogoStage(id,'error','failed',error?.message||error);
  throw error;
 }));
 return pending.get(id);
}

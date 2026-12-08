import {mountEnginePanel} from './engine-panel.js?v=atmosphere-tabs-mock-20261208';
import {mountAtmosphereTabs} from './atmosphere-panel.js?v=atmosphere-model-20261208';
// Mock-only UI demo. Shared pure atmosphere math; no 3D renderer, WebGL or map startup.
import {mountTestControlsPanel,mountMockTouchInput} from './dev-panel-components.js?v=shop-list-desc-mock-20261119';
/* Mock-only: reflect the display mode in the black game surface. */
function renderFauxGame(state){
 const surface=document.getElementById('play-surface');
 if(!surface)return;
 const mode=state.renderMode;
 const names={map:{old:'旧2km',new:'新2km'},engine:{A:'WebGL',B:'Three.js'}};
 const shown=mode==='compare'?['A','B']:[mode];
 surface.classList.toggle('ab-compare',mode==='compare');
 surface.replaceChildren();
 for(const s of shown){
  const v=document.createElement('div');v.className='screen-view';
  const tag=document.createElement('span');tag.className='screen-tag';tag.textContent='画面'+s;
  const body=document.createElement('div');
  body.textContent='🌳 描画なし';
  const sm=document.createElement('small');
  sm.textContent=names.engine[state.screens[s].engine]+' / '+names.map[state.screens[s].map];
  body.appendChild(sm);v.append(tag,body);surface.appendChild(v);
 }
}
(function(){
 const panel=document.querySelector('#test-ops-panel');
 if(!panel)return;
 // The same controls run locally without a Game API; only the game image is fake.
 mountTestControlsPanel(panel,null);
 const readState=()=>{
  const renderMode=panel.querySelector('[data-mode][aria-pressed="true"]')?.dataset.mode||'compare';
  const screens={};
  for(const screen of ['A','B']){
   screens[screen]={};
   for(const kind of ['map','engine']){
    screens[screen][kind]=panel.querySelector('[data-screen="'+screen+'"] [data-setting="'+kind+'"] input:checked')?.value||(kind==='map'?'new':'B');
   }
  }
  return {renderMode,screens};
 };
 const update=()=>{renderFauxGame(readState());const world=panel.querySelector('[data-world][aria-pressed="true"]')?.dataset.world;const surface=document.getElementById('play-surface');if(surface)surface.dataset.world=world||'forest';};
 panel.addEventListener('click',event=>{if(event.target.closest('[data-mode]||[data-world]'))queueMicrotask(update);});
 panel.addEventListener('change',event=>{if(event.target.closest('.screen-settings input'))update();});
 update();
})();

// The game mock is a simple black-green A/B placeholder; no OSM editor overlays.

import {mountDefaultPanelLayoutEditor} from './dev-panel-layout.js?v=engine-panel-mock-20261208';
import {mountLocalStorageManager} from './local-storage-panel.js?v=osm-base-changes-20261206';
// Initialize the hidden optional panel before the layout parks it.
mountLocalStorageManager(document,{readOnly:true});
// Mock-only optional panel. Keep generated mock.html and live dev.html untouched.
{
 const reserve=document.getElementById('panel-reserve');
 if(reserve){
  const panel=document.createElement('section');
  panel.dataset.panelId='devkit';panel.className='devkit-panel';
  panel.setAttribute('role','region');panel.setAttribute('aria-label','Chappy Devkitパネル');
  panel.style.cssText='position:relative;display:flex;flex-direction:column;gap:8px;padding:10px;background:#eff2ec;border:1px solid #c6d0c3;border-radius:9px;min-width:0;min-height:0;overflow:hidden;color:#455a49';
  const title=document.createElement('h2');title.textContent='🧰 Chappy Devkit';title.style.cssText='margin:0;padding-right:48px;font-size:14px';
  const help=document.createElement('button');help.type='button';help.className='panel-help-button';help.setAttribute('aria-label','このエリアの名前：Chappy Devkitパネル');help.setAttribute('aria-describedby','devkit-help-overlay');help.innerHTML='<span>ⓘ</span>';
  const overlay=document.createElement('div');overlay.id='devkit-help-overlay';overlay.className='panel-help-overlay';overlay.setAttribute('role','tooltip');overlay.hidden=true;
  const label=document.createElement('div');label.className='panel-help-label';label.textContent='🧰 Chappy Devkit';overlay.append(label);
  const toolbar=document.createElement('div');toolbar.style.cssText='display:flex;gap:8px;align-items:center;flex-wrap:wrap;font-size:12px';
  const name=document.createElement('strong');name.textContent='🧪 Wikidata Logo Lab';
  const link=document.createElement('a');link.href='https://shuma-fujita.github.io/chappy-devkit/wikidata-logo-lab/';link.target='_blank';link.rel='noopener';link.textContent='別タブで開く';toolbar.append(name,link);
  const frame=document.createElement('iframe');frame.title='Wikidata Logo Lab';frame.setAttribute('referrerpolicy','no-referrer');frame.style.cssText='display:block;flex:1 1 auto;width:100%;min-height:210px;border:1px solid #c6d0c3;border-radius:7px;background:white';
  panel.addEventListener('komorebi:panel-shown',()=>{frame.src=link.href},{once:true});
  panel.append(title,help,toolbar,frame,overlay);reserve.append(panel);
 }
}
// Mock-first: mount the optional Engine panel before the layout parks it.
mountEnginePanel(document,{mountAtmosphere:mountAtmosphereTabs});
mountDefaultPanelLayoutEditor(document);
mountMockTouchInput(document.querySelector('.landscape-game'));


 // Preview the one-tap diagnostic copy interaction before syncing the game UI.
 const logoPanel=document.getElementById('wikidata-logo-status');
 if(logoPanel){
  const copyButton=document.createElement('button');
  copyButton.type='button';
  copyButton.textContent='📋 診断結果をコピー';
  copyButton.style.cssText='display:block;margin-top:8px;padding:7px 12px;border-radius:7px;border:1px solid #799781;background:#e2eddf;color:#20302a;font-weight:700;cursor:pointer';
  const feedback=document.createElement('span');
  feedback.setAttribute('aria-live','polite');
  feedback.style.cssText='display:block;margin-top:4px';
  copyButton.addEventListener('click',async()=>{
   const text=logoPanel.innerText.split('\n').filter(line=>line.trim()&&!line.includes('診断結果をコピー')).join('\n');
   try{
    if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);
    else{
     const input=document.createElement('textarea');input.value=text;
     input.style.cssText='position:fixed;left:-9999px;top:0';
     document.body.append(input);input.select();
     const ok=document.execCommand('copy');input.remove();
     if(!ok)throw Error('コピーできませんでした');
    }
    feedback.textContent='コピーしました';
   }catch{feedback.textContent='コピーに失敗しました。Safariの共有・選択操作をご利用ください。';}
  });
  logoPanel.append(copyButton,feedback);
 }

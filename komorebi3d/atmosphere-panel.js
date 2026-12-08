// Mock-only UI preview. The real sky sampler will be injected after UI approval.
const NS='http://www.w3.org/2000/svg';
const stops=[[0,['#0b1020','#121a2b','#192337']],[5,['#131d32','#29344c','#434455']],[6.5,['#526f99','#bc9690','#edaa73']],[8,['#589dd2','#95c9e5','#d6e7ed']],[12,['#65b4e6','#b4e4f5','#faffff']],[15,['#579fd5','#98c9e5','#e1e9df']],[16.4,['#658bae','#baaf91','#e5b26a']],[17,['#354364','#8b6556','#c88a50']],[18,['#141b32','#252d44','#39384a']],[20,['#0b1020','#121a2b','#192337']],[24,['#0b1020','#121a2b','#192337']]];
const mix=(a,b,t)=>'#'+[1,3,5].map(i=>Math.round(parseInt(a.slice(i,i+2),16)*(1-t)+parseInt(b.slice(i,i+2),16)*t).toString(16).padStart(2,'0')).join('');
export function mockSkyColor(minutes,elevation,azimuth){
 const h=minutes/60;
 let j=stops.findIndex(s=>s[0]>h);if(j<1)j=stops.length-1;
 const a=stops[j-1],b=stops[j],t=(h-a[0])/(b[0]-a[0]);
 const c=a[1].map((v,i)=>mix(v,b[1][i],t)),r=elevation/90;
 const base=r<.5?mix(c[2],c[1],r*2):mix(c[1],c[0],r*2-1);
 // Deliberately illustrative, not a scientific sky calculation.
 const warm=Math.max(0,1-Math.min(Math.abs(h-6),Math.abs(h-17))/2);
 const strength=azimuth===90?(h<12?1:0):azimuth===270?(h>12?1:0):.25;
 return mix(base,'#dca375',warm*strength*(1-r)*.18);
}
export function mountAtmosphereTabs(doc,panel,setClock,{sample=mockSkyColor,caption='UIモック・空の色は仮データ'}={}){
 const make=(tag,attrs={},text)=>{const e=doc.createElement(tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
 const svg=(tag,attrs={},text)=>{const e=doc.createElementNS(NS,tag);for(const [k,v] of Object.entries(attrs))e.setAttribute(k,v);if(text!==undefined)e.textContent=text;return e;};
 const tabs=make('div',{role:'tablist','aria-label':'Engine設定',style:'display:flex;gap:4px;width:100%;flex-shrink:0'});
 const clock=make('div',{id:'engine-clock-tab',role:'tabpanel','aria-labelledby':'engine-tab-clock',style:'width:100%;display:flex;flex-direction:column;align-items:center;gap:6px'});
 const help=panel.querySelector('#engine-help-overlay');
 // Move only the clock contents; retain heading, help and original clock handlers.
 for(const el of [...panel.children].slice(2))if(el!==help)clock.append(el);
 panel.insertBefore(tabs,help);panel.insertBefore(clock,help);
 const sky=make('div',{id:'engine-sky-tab',role:'tabpanel','aria-labelledby':'engine-tab-sky',style:'width:100%;min-width:0;flex-direction:column;gap:8px'});
 panel.insertBefore(sky,help);
 panel.style.background='#111d17';panel.style.color='#d5e5d8';panel.style.borderColor='#40594a';
 panel.style.colorScheme='dark';
 const styleButton=(b,selected)=>{b.style.cssText='flex:1;min-width:0;border:1px solid #40594a;border-radius:7px;padding:8px 4px;font:inherit;font-weight:600;background:'+(selected?'#34563e':'#1b2c21')+';color:'+(selected?'#d7ebdc':'#a7bbae');};
 const tabButtons=['時計','大気'].map((label,i)=>{const b=make('button',{type:'button',role:'tab',id:i?'engine-tab-sky':'engine-tab-clock','aria-controls':i?sky.id:clock.id},label);tabs.append(b);return b;});
 const title=make('div',{style:'display:flex;justify-content:space-between;align-items:center;font-weight:600;font-size:13px'});
 const time=make('strong',{style:'font-size:16px;font-variant-numeric:tabular-nums'},'12:00');title.append(make('span',{},'24時間の空'),time);sky.append(title);
 const compass=make('div',{style:'display:flex;gap:4px','aria-label':'空を見る方角'});sky.append(compass);
 let azimuth=270,minutes=720,dirty=true;
 const dirs=[['北',0],['東',90],['南',180],['西',270]];
 const directionButtons=dirs.map(([label,az])=>{const b=make('button',{type:'button'},label);compass.append(b);b.addEventListener('click',()=>{azimuth=az;dirty=true;render();});return b;});
 const chart=svg('svg',{viewBox:'0 0 340 340',role:'img','aria-label':'24時間の空。内側は地平線、外側は真上。',style:'display:block;width:100%;max-width:340px;height:auto;align-self:center;flex-shrink:0'});
 const cells=svg('g'),guide=svg('g'),hand=svg('g');chart.append(cells,guide,hand);sky.append(chart);
 const point=(r,a)=>[170+r*Math.sin(a),170-r*Math.cos(a)];
 const p=(r,a)=>point(r,a).join(' ');
 for(const r of [46.6,88.2,129.8])guide.append(svg('circle',{cx:170,cy:170,r,fill:'none',stroke:'#92a79a','stroke-opacity':'.5','stroke-dasharray':'3 3','stroke-width':'.7'}));
 for(let h=0;h<24;h++){const a=h*Math.PI/12;const [x1,y1]=point(134,a),[x2,y2]=point(h%3===0?142:137,a);guide.append(svg('line',{x1,y1,x2,y2,stroke:'#819b88'}));if(h%3===0){const [x,y]=point(151,a);guide.append(svg('text',{x,y:y+4,fill:'#a7bbae','font-size':'10','text-anchor':'middle'},String(h).padStart(2,'0')+':00'));}}
 const handBack=svg('line',{x1:170,y1:170,stroke:'#142119','stroke-width':3}),handFront=svg('line',{x1:170,y1:170,stroke:'#fff','stroke-width':1.3});hand.append(handBack,handFront,svg('circle',{cx:170,cy:170,r:5,fill:'#111d17',stroke:'#819b88'}));
 const legend=make('div',{style:'display:flex;justify-content:space-between;gap:4px;color:#a7bbae;font-size:11px'});legend.append(make('span',{},'中心：地平線 0°'),make('span',{},'外周：上空 90°'));sky.append(legend);
 const slider=make('input',{type:'range',min:0,max:1439,step:1,value:720,'aria-label':'大気の時刻',style:'width:100%;accent-color:#729d7d;touch-action:pan-y'});sky.append(slider);
 const ends=make('div',{style:'display:flex;justify-content:space-between;color:#91a899;font-size:11px'});ends.append(make('span',{},'00:00'),make('span',{},'23:59'));sky.append(ends,make('small',{style:'color:#91a899;text-align:center'},caption));
 slider.addEventListener('input',()=>setClock(Number(slider.value)));
 function render(){
  directionButtons.forEach((b,i)=>{const selected=dirs[i][1]===azimuth;styleButton(b,selected);b.setAttribute('aria-pressed',String(selected));});
  if(!dirty)return;
  const fragment=doc.createDocumentFragment();
  for(let i=0;i<120;i++)for(let k=0;k<24;k++){
   const a=i*Math.PI/60,b=(i+1.02)*Math.PI/60,r=5+k*5.2,R=r+5.2;
   const color=sample((i+.5)*12,(k+.5)*90/24,azimuth);
   fragment.append(svg('path',{d:'M'+p(r,a)+' L'+p(R,a)+' A'+R+' '+R+' 0 0 1 '+p(R,b)+' L'+p(r,b)+' A'+r+' '+r+' 0 0 0 '+p(r,a)+'Z',fill:color,stroke:color,'stroke-width':'.35'}));
  }
  cells.replaceChildren(fragment);dirty=false;
 }
 function select(index){
  clock.style.display=index===0?'flex':'none';sky.style.display=index===1?'flex':'none';
  tabButtons.forEach((b,i)=>{styleButton(b,i===index);b.setAttribute('aria-selected',String(i===index));b.tabIndex=i===index?0:-1;});
  if(index===1)render();
 }
 tabButtons.forEach((b,i)=>{b.addEventListener('click',()=>select(i));b.addEventListener('keydown',e=>{if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();select(1-i);tabButtons[1-i].focus();}});});
 select(1);
 return {setMinutes(value){minutes=value;slider.value=String(value);time.textContent=String(Math.floor(value/60)).padStart(2,'0')+':'+String(value%60).padStart(2,'0');const [x2,y2]=point(140,minutes*Math.PI/720);for(const line of [handBack,handFront]){line.setAttribute('x2',x2);line.setAttribute('y2',y2);}}};
}

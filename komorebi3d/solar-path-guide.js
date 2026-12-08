// Temporary development-only sky-direction guide. Remove this module and its
// two frame calls after checking the solar orbit. No GPU resources or game inputs.
import {sunDirection} from './daylight.js?v=solar-transmission-20261208';
const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const unit=a=>{const n=Math.hypot(...a);return n>1e-9?a.map(v=>v/n):null;};
// Include exact horizon crossings by interpolation between 5-minute samples.
const arc=[];
let previous=sunDirection(0);
for(let m=5;m<=1440;m+=5){
 const next=sunDirection(m);
 if((previous[1]>0)!==(next[1]>0)){
  const t=previous[1]/(previous[1]-next[1]);
  arc.push(previous.map((v,i)=>v+(next[i]-v)*t));
 }
 if(next[1]>0)arc.push(next);
 previous=next;
}
export function createSolarPathGuide(doc){
 const guides=new Map(),ns='http://www.w3.org/2000/svg';
 return function update(screen,canvas,camera){
  if(!canvas?.parentElement||!canvas.clientWidth||!canvas.clientHeight)return;
  let entry=guides.get(screen);
  if(!entry){
   const svg=doc.createElementNS(ns,'svg'),path=doc.createElementNS(ns,'path');
   svg.setAttribute('aria-hidden','true');
   svg.style.cssText='position:absolute;pointer-events:none;overflow:hidden;z-index:1;';
   path.setAttribute('fill','none');path.setAttribute('stroke','#fff5d2');
   path.setAttribute('stroke-opacity','.48');path.setAttribute('stroke-width','1.3');
   path.setAttribute('stroke-dasharray','4 5');path.setAttribute('stroke-linecap','round');
   svg.append(path);canvas.parentElement.append(svg);entry={svg,path,key:''};guides.set(screen,entry);
  }
  const w=canvas.clientWidth,h=canvas.clientHeight,x=canvas.offsetLeft,y=canvas.offsetTop;
  const forward=unit(camera.target.map((v,i)=>v-camera.eye[i]));
  if(!forward){entry.path.setAttribute('d','');return;}
  const key=[w,h,x,y,camera.fovDegrees,...forward].map(v=>Math.round(v*100000)/100000).join(',');
  if(entry.key===key)return;entry.key=key;
  Object.assign(entry.svg.style,{left:x+'px',top:y+'px',width:w+'px',height:h+'px'});
  entry.svg.setAttribute('viewBox','0 0 '+w+' '+h);
  const right=unit(cross(forward,[0,1,0]))??[1,0,0],up=cross(right,forward);
  const f=h/(2*Math.tan(camera.fovDegrees*Math.PI/360));
  let path='',drawing=false;
  for(const d of arc){
   const z=dot(d,forward);
   if(z<=.08){drawing=false;continue;}
   const px=w/2+f*dot(d,right)/z,py=h/2-f*dot(d,up)/z;
   path+=(drawing?'L':'M')+px.toFixed(1)+' '+py.toFixed(1)+' ';drawing=true;
  }
  entry.path.setAttribute('d',path);
 };
}

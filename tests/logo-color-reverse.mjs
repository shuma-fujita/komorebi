#!/usr/bin/env node
import assert from 'node:assert/strict';
import {reverseCommonsColors} from '../komorebi3d/maps/logo-color-reverse.js';
import {WIKIDATA_SIGN_OVERRIDES} from '../komorebi3d/objects/buildings/logos/wikidata-sign-config.js';

function sample(width,height,paint){
 const pixels=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++){
  pixels.set(paint(x,y),(y*width+x)*4);
 }
 return {naturalWidth:width,naturalHeight:height,pixels};
}
function apply(process,image){
 const originalDocument=globalThis.document;
 let output=null;
 globalThis.document={createElement:()=>({
  width:0,height:0,getContext(){
   let pixels=null;
   return {
    drawImage(img){pixels=new Uint8ClampedArray(img.pixels||pixels||[]);},
    getImageData(){return {data:new Uint8ClampedArray(pixels)};},
    putImageData(data){output=data.data;},
    fillRect(){}
   };
  }
 })};
 try{return {result:process(image),pixels:output};}
 finally{globalThis.document=originalDocument;}
}
function rgb(pixels,width,x,y){return Array.from(pixels.slice((y*width+x)*4,(y*width+x)*4+3));}
const blue=[0,60,140,255];
const single=sample(20,12,(x,y)=>x>=3&&x<=16&&y>=3&&y<=8?blue:[255,255,255,0]);
const reversed=apply(reverseCommonsColors,single);
assert.equal(reversed.result.background,0x003c8c);
assert.deepEqual(rgb(reversed.pixels,20,0,0),blue.slice(0,3));
assert.deepEqual(rgb(reversed.pixels,20,8,5),[255,255,255]);
const green=[0,136,56,255],yellow=[255,195,0,255];
const accent=sample(24,12,(x,y)=>y>=3&&y<=8&&x>=3&&x<=8?yellow:
 y>=3&&y<=8&&x>=9&&x<=21?green:[255,255,255,0]);
const twoTone=apply(reverseCommonsColors,accent);
assert.equal(twoTone.result.background,0x008838);
assert.deepEqual(rgb(twoTone.pixels,24,14,5),[255,255,255]);
assert.deepEqual(rgb(twoTone.pixels,24,5,5),yellow.slice(0,3));
assert.deepEqual(rgb(twoTone.pixels,24,0,0),green.slice(0,3));
// The P154 per-QID flags and the Registry JSON share a boolean name.
// Do not reintroduce an unrelated `reverse` field by mistake.
for(const options of Object.values(WIKIDATA_SIGN_OVERRIDES)){
 assert.equal(Object.hasOwn(options,'reverse'),false,'legacy P154 reverse key is retired');
 if(Object.hasOwn(options,'reversed'))
  assert.equal(typeof options.reversed,'boolean','P154 reverse flags are booleans');
}
console.log('Shared P154 normal reverse pixel rules: PASS');

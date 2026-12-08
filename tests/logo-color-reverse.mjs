#!/usr/bin/env node
import assert from 'node:assert/strict';
import {reverseCommonsColors,dominantSvgPaintByArea,svgSecondaryContrastReplacement} from '../komorebi3d/maps/logo-color-reverse.js';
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
// Independently specified color exchange and first-seen tie behavior.
// Opaque white corners, two equally frequent distinct foreground bins.
const tied=sample(6,4,(x,y)=>y===1&&x===1?[0,60,140,255]:
 y===1&&x===2?[255,195,0,255]:[255,255,255,255]);
const tie=apply(reverseCommonsColors,tied);
assert.equal(tie.result.background,0x003c8c);
assert.deepEqual(rgb(tie.pixels,6,1,1),[255,255,255]);
assert.deepEqual(rgb(tie.pixels,6,2,1),[255,195,0]);
assert.deepEqual(rgb(tie.pixels,6,0,0),[0,60,140]);
const soft=sample(6,4,(x,y)=>y===1&&x===1?[0,60,140,255]:
 y===1&&x===2?[0,60,140,16]:[255,255,255,0]);
const edge=apply(reverseCommonsColors,soft);
assert.deepEqual(Array.from(edge.pixels.slice(32,36)),[128,158,198,255]);
assert.equal(apply(reverseCommonsColors,sample(3,3,()=>[255,255,255,0])).result,null);
// The P154 per-QID flags and the Registry JSON share a boolean name.
// Do not reintroduce an unrelated `reverse` field by mistake.
for(const options of Object.values(WIKIDATA_SIGN_OVERRIDES)){
 assert.equal(Object.hasOwn(options,'reverse'),false,'legacy P154 reverse key is retired');
 if(Object.hasOwn(options,'reversed'))
  assert.equal(typeof options.reversed,'boolean','P154 reverse flags are booleans');
}
console.log('Shared P154 normal reverse pixel rules: PASS');

// SVG paint coverage: color with most visible pixels wins over path count;
// small/ambiguous differences preserve the existing SVG decision.
function coverageImage(width,height,paint){
 const data=new Uint8ClampedArray(width*height*4);
 for(let y=0;y<height;y++)for(let x=0;x<width;x++)data.set(paint(x,y),(y*width+x)*4);
 return data;
}
const navy=[16,1,105],black=[0,0,0],red=[255,0,1];
const sampleSvg=coverageImage(40,20,(x,y)=>x<24?[...navy,255]:x<35?[...black,255]:[...red,255]);
assert.deepEqual(dominantSvgPaintByArea(sampleSvg,40,20,[black,navy,red]),navy);
const nearlyTied=coverageImage(24,8,(x,y)=>x<13?[...navy,255]:[...black,255]);
assert.equal(dominantSvgPaintByArea(nearlyTied,24,8,[black,navy]),null);
const transparent=coverageImage(30,10,(x,y)=>x<20?[...red,0]:[...navy,255]);
assert.deepEqual(dominantSvgPaintByArea(transparent,30,10,[red,navy]),navy);
assert.equal(dominantSvgPaintByArea(new Uint8ClampedArray(4),1,1,[navy]),null);
console.log('SVG visual paint area scoring: PASS');

// General readability contract: change only dark neutral secondary colors
// that lose contrast against a reversed background. Colored accents stay put.
assert.equal(svgSecondaryContrastReplacement([0,0,0],[16,1,105]),'#ffffff');
assert.equal(svgSecondaryContrastReplacement([80,80,80],[16,1,105]),'#ffffff');
assert.equal(svgSecondaryContrastReplacement([0,0,0],[230,189,53]),null);
assert.equal(svgSecondaryContrastReplacement([0,0,0],[255,255,255]),null);
assert.equal(svgSecondaryContrastReplacement([255,0,1],[16,1,105]),null);
assert.equal(svgSecondaryContrastReplacement([185,185,185],[16,1,105]),null);
assert.equal(svgSecondaryContrastReplacement([0,0,0],[140,140,140]),null);
console.log('SVG secondary contrast safety: PASS');

// Independent source-mask contracts: source alpha, opaque background, ambiguity and immutability.
import {extractEmissionMask} from '../komorebi3d/maps/logo-emission-mask.js';
{
 const input=sample(12,8,(x,y)=>x>2&&x<9&&y>1&&y<6?[20,50,100,255]:[255,255,255,0]);
 const before=input.pixels.slice();const result=extractEmissionMask(input.pixels,12,8);
 assert.equal(result.method,'alpha');assert.equal(result.mask[0],0);assert.equal(result.mask[4*12+5],255);assert.deepEqual(input.pixels,before);
 const opaque=sample(12,8,(x,y)=>x>2&&x<9&&y>1&&y<6?[20,50,100,255]:[255,255,255,255]);
 const mask=extractEmissionMask(opaque.pixels,12,8);assert.equal(mask.method,'background');assert.equal(mask.mask[0],0);assert.equal(mask.mask[4*12+5],255);
 const uniform=sample(12,8,()=>[255,255,255,255]);assert.ok(extractEmissionMask(uniform.pixels,12,8).mask.every(v=>v===0));
 assert.throws(()=>extractEmissionMask(new Uint8Array(3),1,1));
 console.log('Emission source mask alpha, opaque background, safe fallback and immutability: PASS');
}

// Contrasting colored interior and brighter outline are both fully covered.
{
 const pixels=new Uint8Array(12*8*4);
 for(let y=0;y<8;y++)for(let x=0;x<12;x++)pixels.set(x>=3&&x<=8&&y>=2&&y<=5?(x===3?[255,255,255,255]:[15,85,200,255]):[5,20,45,255],(y*12+x)*4);
 const result=extractEmissionMask(pixels,12,8);
 assert.equal(result.method,'background');assert.equal(result.mask[3*12+3],255);assert.equal(result.mask[3*12+5],255);assert.equal(result.mask[0],0);
}

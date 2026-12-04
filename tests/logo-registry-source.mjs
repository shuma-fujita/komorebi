#!/usr/bin/env node
import assert from 'node:assert/strict';
import {loadLogoRegistryCatalog,registryLogoChoice,registryLogoForId,resolveMappedLogoDomain} from '../komorebi3d/maps/logo-registry-source.js?v=logo-metadata-v3-20261204';
import {identifyLogoBrand} from '../komorebi3d/objects/buildings/logos/osm-adapter.js';
import {describeRemoteLogoCandidate} from '../komorebi3d/maps/map-builder.js';
import {advanceRemoteLogoCandidates} from '../komorebi3d/maps/remote-logo-queue.js';

const mappings={version:1,brands:{鳥貴族:'torikizoku.co.jp',別ブランド:'other.example',AVIF確認:'avif.example'},
 names:{'鳥貴族 松戸店':'torikizoku.co.jp'},stores:{'node/99':'other.example'}};
const metadata={
 'torikizoku.co.jp':{id:'torikizoku',domain:'torikizoku.co.jp',logos:{horizontal:{ext:'svg',width:180,height:90}}},
 'other.example':{id:'other',domain:'other.example',folder:'other.example',logos:[
  {type:'horizontal',file:'horizontal.jpeg',width:200,height:100},
  {type:'symbol',file:'symbol.jpg',width:120,height:120}]},
 'avif.example':{id:'avif',domain:'avif.example',logos:{horizontal:{ext:'avif',width:192,height:96},symbol:{ext:'../unsafe.svg',width:1,height:1}}}
};
const brands=Object.entries(metadata).map(([domain,row])=>({id:row.id,brand:domain,domain}))
 .concat([{id:'bad',brand:'bad',domain:'bad.example'}]);
const previousFetch=globalThis.fetch;
let requests=0;
const requested=[];
globalThis.fetch=async url=>{
 requests++;requested.push(String(url));
 const value=String(url).includes('logo-mappings.json')?mappings:
  String(url).includes('index.json')?{version:2,brands}:
  metadata[(/\/logos\/([^/]+)\/metadata\.json/.exec(String(url))||[])[1]];
 return {ok:!!value,status:value?200:404,json:async()=>value};
};
try{
 const catalog=await loadLogoRegistryCatalog();
 assert.ok(catalog);
 assert.equal(requests,5,'mapping, index and three mapped metadata files, no per-store requests');
 assert.equal(requested.filter(url=>url.endsWith('/metadata.json')).length,3);
 assert.equal(resolveMappedLogoDomain({brand:'鳥貴族'}, {type:'node',id:1}),'torikizoku.co.jp');
 assert.equal(resolveMappedLogoDomain({name:'鳥貴族'},{type:'node',id:5789646456}),'torikizoku.co.jp',
  'brand-less east shop inherits brand-common registry mapping');
 assert.equal(resolveMappedLogoDomain({brand:'other',name:'鳥貴族'},{type:'node',id:5789646456}),null,
  'present brand must never fall back to name');
 assert.equal(resolveMappedLogoDomain({brand:'Unknown',name:'鳥貴族 松戸店'}, {type:'node',id:1}),null,'brand wins over name');
 assert.equal(resolveMappedLogoDomain({name:'鳥貴族 松戸店'}, {type:'node',id:1}),'torikizoku.co.jp');
 assert.equal(resolveMappedLogoDomain({brand:'鳥貴族'}, {type:'node',id:99}),'other.example','store override');
 assert.equal(resolveMappedLogoDomain({brand:'鳥貴族 松戸店'}, {type:'node',id:1}),null,'exact matching');
 assert.equal(registryLogoChoice('torikizoku.co.jp',true)?.type,'horizontal','symbol missing falls back to horizontal');
 assert.equal(registryLogoChoice('other.example',true)?.type,'symbol');
 assert.equal(registryLogoChoice('avif.example',false)?.ratio,2,'AVIF image ratio from index');
 assert.ok(registryLogoChoice('avif.example',false)?.url.endsWith('/horizontal.avif'));
 assert.equal(registryLogoChoice('avif.example',true)?.type,'horizontal',
  'unsafe symbol extension is skipped and horizontal remains available');
 assert.ok(registryLogoForId('registry:avif.example:horizontal')?.url.endsWith('/horizontal.avif'));
 assert.ok(registryLogoChoice('other.example',true)?.url.endsWith('/symbol.jpg'));
 assert.ok(registryLogoChoice('other.example',false)?.url.endsWith('/horizontal.jpeg'));
 assert.ok(registryLogoForId('registry:other.example:horizontal')?.url.endsWith('/horizontal.jpeg'));
 assert.equal(registryLogoChoice('other.example',false)?.type,'horizontal');
 assert.equal(registryLogoForId('registry:bad.example:horizontal'),null);
 assert.equal(registryLogoForId('registry:other.example:symbol')?.ratio,1);
 assert.equal(identifyLogoBrand({brand:'鳥貴族'},{type:'node',id:1}).id,'registry:torikizoku.co.jp');
 const linked=identifyLogoBrand({brand:'鳥貴族','brand:wikidata':'Q123'},{type:'node',id:1});
 assert.equal(linked.id,'wikidata:Q123');
 assert.equal(linked.registryDomain,'torikizoku.co.jp');
 const east=identifyLogoBrand({name:'鳥貴族','brand:wikidata':'Q11675129',level:'5'},
  {type:'node',id:5789646456});
 assert.equal(east.registryDomain,'torikizoku.co.jp');
 const eastFloor=describeRemoteLogoCandidate([{brand:east,level:'5',name:'鳥貴族'}],
  {'building:levels':'6'},24,null,'way/72709448',0,0);
 assert.deepEqual(eastFloor.ids,['Q11675129'],'P154 remains primary');
 assert.deepEqual(eastFloor.fallbacks.Q11675129,['registry:torikizoku.co.jp:horizontal'],
  'name-only sixth-floor POI uses the existing logo after P154 failure');
 const qidStore=[{brand:linked,level:'0',name:'鳥貴族'}];
 const ground=describeRemoteLogoCandidate(qidStore,{'building:levels':'3'},12,null,'way/10',0,0);
 assert.deepEqual(ground.ids,['Q123'],'P154 is primary');
 assert.deepEqual(ground.fallbacks.Q123,['registry:torikizoku.co.jp:horizontal']);
 const upper=describeRemoteLogoCandidate([{...qidStore[0],level:'0;1'}],{'building:levels':'3'},12,null,'way/10',0,0);
 assert.deepEqual(upper.fallbacks.Q123,['registry:torikizoku.co.jp:horizontal'],'only horizontal is still usable on upper levels');
 const both=identifyLogoBrand({brand:'別ブランド','brand:wikidata':'Q987'},{type:'node',id:1});
 const symbol=describeRemoteLogoCandidate([{brand:both,level:'0;1',name:'別ブランド'}],
  {'building:levels':'3'},12,null,'way/20',0,0);
 assert.deepEqual(symbol.fallbacks.Q987,['registry:other.example:symbol'],'upper group prefers symbol');
 const registryOnly=describeRemoteLogoCandidate([{brand:identifyLogoBrand({brand:'別ブランド'},{type:'node',id:2}),level:'0'}],
  {'building:levels':'3'},12,null,'way/30',0,0);
 assert.deepEqual(registryOnly.ids,['registry:other.example:horizontal']);
 const missing=describeRemoteLogoCandidate([{brand:linked,level:null}],{'building:levels':'3'},12,null,'way/40',0,0);
 assert.deepEqual(missing.ids,[],'no valid level: no image request');
 assert.deepEqual(advanceRemoteLogoCandidates(['Q123'],[],ground.fallbacks),['Q123']);
 assert.deepEqual(advanceRemoteLogoCandidates(['Q123'],['Q123'],ground.fallbacks),
  ['registry:torikizoku.co.jp:horizontal']);
 assert.deepEqual(advanceRemoteLogoCandidates(['registry:torikizoku.co.jp:horizontal'],
  ['registry:torikizoku.co.jp:horizontal'],ground.fallbacks),[],'no retry loop on missing registry');
 assert.equal(await loadLogoRegistryCatalog(),catalog,'catalog cached across consumers');
 assert.equal(requests,5,'no redundant requests');
 console.log('Optional logo catalog, priority, level variants, fallbacks: PASS');
}finally{globalThis.fetch=previousFetch;}

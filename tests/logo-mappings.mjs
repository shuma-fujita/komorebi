#!/usr/bin/env node
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseLogoMappings,setLogoMapping,getLogoMapping,resolveLogoMapping,
 logoMappingScope,logoMappingKey,validLogoSelection,saveLogoMapping,getLogoEmission,setLogoEmission,saveLogoEmission} from '../komorebi3d/maps/logo-mappings.js';
const legacy=()=>({version:1,brands:{},names:{},stores:{}});
const blank=()=>({version:2,logos:{},stores:{}});
const brand={osmType:'node',osmId:100,tags:{brand:'鳥貴族',name:'鳥貴族 松戸店'}};
const nameOnly={osmType:'node',osmId:200,tags:{name:'鳥貴族'}};
assert.equal(logoMappingScope(brand),'brand');
assert.equal(logoMappingScope(nameOnly),'name');
assert.equal(logoMappingKey(brand,'name'),null,'brand takes precedence');
assert.equal(logoMappingKey(brand,'store'),'node/100');
assert.equal(logoMappingKey(nameOnly,'name'),'鳥貴族');
assert.equal(logoMappingKey({osmType:'node',osmId:101,tags:{brand:'   ',name:'鳥貴族'}},'name'),'鳥貴族');
assert.equal(logoMappingKey({osmType:'node',osmId:102,tags:{brand:'__proto__'}},'brand'),null);
const common=setLogoMapping(blank(),brand,'brand','torikizoku.co.jp');
assert.deepEqual(common.logos['鳥貴族'],{domain:'torikizoku.co.jp',match:['brand','name']});
assert.equal(getLogoMapping(common,brand,'brand'),'torikizoku.co.jp');
assert.equal(getLogoMapping(common,nameOnly,'name'),'torikizoku.co.jp');
assert.equal(resolveLogoMapping(common,nameOnly),'torikizoku.co.jp','brand-less POI inherits the brand logo');
assert.equal(resolveLogoMapping(common,brand),'torikizoku.co.jp');
assert.equal(resolveLogoMapping(common,{osmType:'node',osmId:201,tags:{brand:'other',name:'鳥貴族'}}),'',
 'present brand prevents name fallback');
assert.equal(resolveLogoMapping(common,{osmType:'node',osmId:202,tags:{brand:' ',name:'鳥貴族'}}),'torikizoku.co.jp');
assert.equal(resolveLogoMapping(common,{osmType:'node',osmId:203,tags:{name:'鳥貴族 松戸'}}),'',
 'name fallback must be exact');
assert.throws(()=>setLogoMapping(common,nameOnly,'name','other.example'),/同じ名前/,
 'same key cannot silently overwrite the brand with a separate name logo');
const explicitName=setLogoMapping(common,
 {osmType:'node',osmId:211,tags:{name:'喫茶こもれび'}},'name','other.example');
assert.deepEqual(explicitName.logos['喫茶こもれび'],{domain:'other.example',match:['name']});
assert.equal(resolveLogoMapping(explicitName,{osmType:'node',osmId:211,tags:{name:'喫茶こもれび'}}),'other.example');
assert.equal(resolveLogoMapping(explicitName,{osmType:'node',osmId:211,tags:{brand:'他',name:'喫茶こもれび'}}),'');
const individual=setLogoMapping(common,brand,'store','other.example');
assert.deepEqual(individual.stores['node/100'],{domain:'other.example'});
assert.equal(resolveLogoMapping(individual,brand),'other.example','store mapping wins');
assert.equal(individual.logos['鳥貴族'].domain,'torikizoku.co.jp','store setting does not change common');
assert.equal(setLogoMapping(individual,brand,'store',null).stores['node/100'],undefined);
const noName=setLogoMapping(common,nameOnly,'name',null);
assert.deepEqual(noName.logos['鳥貴族'].match,['brand'],'clearing name keeps explicit brand matching');
assert.equal(resolveLogoMapping(noName,nameOnly),'');
assert.equal(resolveLogoMapping(noName,brand),'torikizoku.co.jp');
assert.equal(setLogoMapping(common,brand,'brand',null).logos['鳥貴族'],undefined,
 'clearing the common brand also removes its implicit name fallback');
const migrated=parseLogoMappings({version:1,brands:{鳥貴族:'torikizoku.co.jp'},
 names:{'喫茶こもれび':'other.example'},stores:{'way/77':'other.example'}});
assert.equal(migrated.version,2);
assert.deepEqual(migrated.logos['鳥貴族'],common.logos['鳥貴族']);
assert.deepEqual(migrated.logos['喫茶こもれび'],{domain:'other.example',match:['name']});
assert.deepEqual(migrated.stores['way/77'],{domain:'other.example'});
assert.equal(resolveLogoMapping(migrated,nameOnly),'torikizoku.co.jp');
assert.throws(()=>parseLogoMappings({version:1,brands:{鳥貴族:'torikizoku.co.jp'},
 names:{鳥貴族:'other.example'},stores:{}}),/同じ名前/,'legacy collision must not lose an override');
assert.deepEqual(parseLogoMappings({version:1,brands:{鳥貴族:'torikizoku.co.jp'},
 names:{鳥貴族:'torikizoku.co.jp'},stores:{}}).logos['鳥貴族'],common.logos['鳥貴族']);
const futureStyle=parseLogoMappings({version:2,logos:{鳥貴族:{
 domain:'torikizoku.co.jp',match:['brand','name'],
 horizontal:{background:'#FFFFFF',reversed:false},symbol:{reversed:true}}},
 stores:{'node/99':{domain:'other.example',horizontal:{background:'auto'}}}});
assert.deepEqual(setLogoMapping(futureStyle,brand,'brand','new.example').logos['鳥貴族'].horizontal,
 {background:'#FFFFFF',reversed:false},'editing a mapping retains future display settings');
assert.equal(setLogoMapping(futureStyle,brand,'store','another.example').stores['node/100'].domain,'another.example');
assert.equal(parseLogoMappings(futureStyle).stores['node/99'].horizontal.background,'auto');
assert.equal(parseLogoMappings(futureStyle).logos['鳥貴族'].symbol.reversed,true);
assert.throws(()=>parseLogoMappings({version:2,logos:{鳥貴族:{
 domain:'torikizoku.co.jp',match:['brand'],symbol:{reverse:'bottom'}}},stores:{}}),
 /ロゴreverse設定が不正です/,'retired Reverse Bottom must fail explicitly, not be silently changed');
// Persisted pre-migration v2 settings are readable but normalize to boolean.
// The new Picker v2 contract must reject legacy string modes and invalid types.
const oldStyle=parseLogoMappings({version:2,logos:{鳥貴族:{
 domain:'torikizoku.co.jp',match:['brand','name'],
 horizontal:{background:'#E6BD35',reverse:'none'},symbol:{reverse:'full'}}},stores:{}});
assert.deepEqual(oldStyle.logos['鳥貴族'].horizontal,{background:'#E6BD35',reversed:false});
assert.deepEqual(oldStyle.logos['鳥貴族'].symbol,{reversed:true});
const pickerV2={type:'logo-selected',version:2,domain:'torikizoku.co.jp',logos:{
 horizontal:{background:'#E6BD35',reversed:false},symbol:{background:'auto',reversed:true}
}};
assert.equal(validLogoSelection(pickerV2),true,'boolean v2 Picker is accepted');
assert.equal(validLogoSelection({...pickerV2,logos:{...pickerV2.logos,
 horizontal:{background:'auto',reversed:'false'}}}),false,'string booleans are rejected');
assert.equal(validLogoSelection({...pickerV2,logos:{...pickerV2.logos,
 horizontal:{background:'auto',reverse:'none'}}}),false,'old Picker v2 reverse string is rejected');
assert.throws(()=>parseLogoMappings({version:2,logos:{鳥貴族:{
 domain:'torikizoku.co.jp',match:['brand'],horizontal:{reversed:1}}},stores:{}}),
 /boolean/,'numeric values cannot silently toggle Reverse');
assert.throws(()=>parseLogoMappings({version:2,logos:{鳥貴族:{
 domain:'torikizoku.co.jp',match:['brand'],horizontal:{reverse:'none',reversed:false}}},stores:{}}),
 /同時/,'ambiguous legacy/new settings must be rejected');
assert.deepEqual(setLogoMapping(oldStyle,brand,'brand','new.example').logos['鳥貴族'].symbol,
 {reversed:true},'domain updates retain canonical boolean settings');

assert.throws(()=>parseLogoMappings({version:2,logos:{鳥貴族:{domain:'torikizoku.co.jp',match:['name','name']}},stores:{}}));
assert.throws(()=>parseLogoMappings({version:2,logos:{鳥貴族:{domain:'torikizoku.co.jp',match:['wildcard']}},stores:{}}));
assert.throws(()=>parseLogoMappings({version:2,logos:{鳥貴族:{domain:'torikizoku.co.jp',match:['brand'],horizontal:{background:'red'}}},stores:{}}));
assert.throws(()=>parseLogoMappings({version:2,logos:{},stores:{'node/0':{domain:'torikizoku.co.jp'}}}));
assert.equal(validLogoSelection({type:'logo-selected',version:1,domain:'torikizoku.co.jp'}),true);
assert.equal(validLogoSelection({type:'logo-selected',version:1,domain:'https://invalid'}),false);
assert.throws(()=>setLogoMapping(common,brand,'brand','https://bad'));
assert.throws(()=>parseLogoMappings({version:2,brands:{},names:{},stores:{}}));
assert.throws(()=>parseLogoMappings({version:1,brands:{鳥貴族:'javascript:evil'},names:{},stores:{}}));
assert.deepEqual(parseLogoMappings(legacy()),blank());
// A committed mapping is already canonical v2; no rendering-time migration is needed.
const published=JSON.parse(readFileSync(new URL('../komorebi3d/maps/logo-mappings.json',import.meta.url),'utf8'));
assert.equal(published.version,2);
assert.deepEqual(parseLogoMappings(published),published);
assert.equal(resolveLogoMapping(published,nameOnly),'torikizoku.co.jp',
 'committed brand mapping also covers the brand-less shop');
// GitHub save must serialize canonical v2 even when the file read from GitHub
// is an older v1 snapshot. Only mock the API; never write to a real repository.
const emission={enabled:true,mode:'logo',color:'#BCEEFF',intensity:1.5};
const withEmission=setLogoEmission(futureStyle,brand,'brand','torikizoku.co.jp',emission);
assert.deepEqual(getLogoEmission(withEmission,brand,'brand'),emission);
assert.deepEqual(parseLogoMappings(withEmission),withEmission);
assert.deepEqual(withEmission.logos['鳥貴族'].horizontal,futureStyle.logos['鳥貴族'].horizontal);
assert.deepEqual(withEmission.stores,futureStyle.stores);
assert.deepEqual(getLogoEmission(setLogoMapping(withEmission,brand,'brand','torikizoku.co.jp',pickerV2.logos),brand,'brand'),emission);
assert.throws(()=>setLogoEmission(withEmission,brand,'brand','wrong.example',emission));
for(const invalid of [{...emission,intensity:Infinity},{...emission,intensity:-1},{...emission,enabled:1},{...emission,color:'red'},{...emission,mode:'wrong'},{...emission,activation:'night'}])
 assert.throws(()=>setLogoEmission(withEmission,brand,'brand','torikizoku.co.jp',invalid));
assert.equal(validLogoSelection({...pickerV2,logos:{...pickerV2.logos,horizontal:{...pickerV2.logos.horizontal,emission}}}),false);
const savedFetch=globalThis.fetch;
let saved=null;
globalThis.fetch=async(_url,options={})=>{
 if(!options.method)return {ok:true,json:async()=>({
  sha:'test-only-sha',content:Buffer.from(JSON.stringify({
   version:1,brands:{鳥貴族:'torikizoku.co.jp'},names:{},stores:{}
  }),'utf8').toString('base64')})};
 if(options.method==='PUT'){
  saved=JSON.parse(options.body);
  return {ok:true,status:200,json:async()=>({})};
 }
 throw Error('Unexpected mock GitHub request');
};
try{
 const name={osmType:'node',osmId:789,tags:{name:'喫茶こもれび'}};
 const updated=await saveLogoMapping('test-only-token',name,'name','example.jp');
 assert.equal(saved.sha,'test-only-sha','safe GitHub sha precondition is maintained');
 assert.equal(saved.branch,'main');
 const payload=JSON.parse(Buffer.from(saved.content,'base64').toString('utf8'));
 assert.deepEqual(payload,updated,'save sends the migrated v2 JSON, never legacy brands/names');
 assert.deepEqual(payload.logos['鳥貴族'],{domain:'torikizoku.co.jp',match:['brand','name']});
 assert.deepEqual(payload.logos['喫茶こもれび'],{domain:'example.jp',match:['name']});
 assert.deepEqual(payload.stores,{});
}finally{globalThis.fetch=savedFetch;}
console.log('Logo mapping v2 migration, GitHub save, data protection and precedence: PASS');

// Optional placement survives both mapping and emission saves.
{
 const source={version:2,logos:{Hotel:{domain:'hotel.example',match:['name'],placement:{anchor:'top',floors:2,walls:'upper'}}},stores:{}};
 const item={tags:{name:'Hotel'}};
 const expected=source.logos.Hotel.placement;
 assert.deepEqual(parseLogoMappings(source).logos.Hotel.placement,expected);
 assert.deepEqual(setLogoMapping(source,item,'name','hotel.example').logos.Hotel.placement,expected);
 assert.throws(()=>parseLogoMappings({...source,logos:{Hotel:{...source.logos.Hotel,placement:{...expected,floors:0}}}}));
}

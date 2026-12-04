#!/usr/bin/env node
import assert from 'node:assert/strict';
import {parseLogoMappings,setLogoMapping,getLogoMapping,resolveLogoMapping,
 logoMappingScope,logoMappingKey,validLogoSelection} from '../komorebi3d/maps/logo-mappings.js';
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
 horizontal:{background:'#FFFFFF',reverse:'none'},symbol:{reverse:'bottom'}}},
 stores:{'node/99':{domain:'other.example',horizontal:{background:'auto'}}}});
assert.deepEqual(setLogoMapping(futureStyle,brand,'brand','new.example').logos['鳥貴族'].horizontal,
 {background:'#FFFFFF',reverse:'none'},'editing a mapping retains future display settings');
assert.equal(setLogoMapping(futureStyle,brand,'store','another.example').stores['node/100'].domain,'another.example');
assert.equal(parseLogoMappings(futureStyle).stores['node/99'].horizontal.background,'auto');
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
console.log('Logo mapping v2 migration, data protection and precedence: PASS');

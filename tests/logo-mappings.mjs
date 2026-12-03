#!/usr/bin/env node
import assert from 'node:assert/strict';
import {parseLogoMappings,setLogoMapping,getLogoMapping,resolveLogoMapping,logoMappingScope,logoMappingKey,validLogoSelection} from '../komorebi3d/maps/logo-mappings.js';
const blank=()=>({version:1,brands:{},names:{},stores:{}});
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
assert.equal(getLogoMapping(common,brand,'brand'),'torikizoku.co.jp');
assert.equal(getLogoMapping(common,nameOnly,'name'),'');
// Brand-common mapping reaches a brand-less POI by its exact name.
assert.equal(resolveLogoMapping(common,nameOnly),'torikizoku.co.jp');
assert.equal(resolveLogoMapping(common,brand),'torikizoku.co.jp');
assert.equal(resolveLogoMapping(common,{osmType:'node',osmId:201,tags:{brand:'other',name:'鳥貴族'}}),'',
 'present brand prevents name fallback');
assert.equal(resolveLogoMapping(common,{osmType:'node',osmId:202,tags:{brand:' ',name:'鳥貴族'}}),'torikizoku.co.jp');
assert.equal(resolveLogoMapping(common,{osmType:'node',osmId:203,tags:{name:'鳥貴族 松戸'}}),'',
 'name fallback must be exact');
const explicitName=setLogoMapping(common,nameOnly,'name','other.example');
assert.equal(resolveLogoMapping(explicitName,nameOnly),'other.example','explicit name overrides inherited brand');
const individual=setLogoMapping(common,brand,'store','other.example');
assert.equal(individual.stores['node/100'],'other.example');
assert.equal(resolveLogoMapping(individual,brand),'other.example','store mapping wins');
assert.equal(individual.brands['鳥貴族'],'torikizoku.co.jp','store setting does not delete common setting');
assert.equal(setLogoMapping(individual,brand,'store',null).stores['node/100'],undefined);
assert.equal(validLogoSelection({type:'logo-selected',version:1,domain:'torikizoku.co.jp'}),true);
assert.equal(validLogoSelection({type:'logo-selected',version:1,domain:'https://invalid'}),false);
assert.throws(()=>setLogoMapping(common,brand,'brand','https://bad'));
assert.throws(()=>parseLogoMappings({version:2,brands:{},names:{},stores:{}}));
assert.throws(()=>parseLogoMappings({version:1,brands:{鳥貴族:'javascript:evil'},names:{},stores:{}}));
assert.equal(parseLogoMappings(blank()).version,1);
console.log('Logo mapping data protection and precedence: PASS');

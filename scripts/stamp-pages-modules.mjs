#!/usr/bin/env node
// Deployment-only: keep checked-in game HTML, fixed Engine and UI sources intact.
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync,readdirSync,realpathSync} from 'node:fs';
import {resolve,relative,dirname,basename,sep} from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';

const hash=text=>createHash('sha256').update(text).digest('hex');
const slash=path=>path.split(sep).join('/');
const versionKey='__komorebiExecutedModules';
const marker=(path,digest)=>'\n;(globalThis.'+versionKey+'??=new Set()).add('+JSON.stringify(path+'@'+digest)+');\n';
function filesIn(dir){
 return readdirSync(dir,{withFileTypes:true}).flatMap(entry=>{
  const path=resolve(dir,entry.name);
  return entry.isDirectory()?filesIn(path):entry.isFile()&&entry.name.endsWith('.js')?[path]:[];
 });
}
export function stampPagesModules(site){
 const root=realpathSync(site);
 if(basename(root)!=='_site'||root===realpathSync(process.cwd()))throw Error('Expected a separate _site artifact directory');
 const app=resolve(root,'komorebi3d');
 const modules=filesIn(app).sort();
 const pages=['dev.html','mock.html'].map(name=>resolve(app,name));
 const original=new Map([...modules,...pages].map(path=>[path,readFileSync(path,'utf8')]));
 const release=hash(hash(readFileSync(fileURLToPath(import.meta.url)))+'\n'+[...original].map(([path,source])=>slash(relative(app,path))+'\0'+hash(source)).join('\n')).slice(0,20);
 const targetSet=new Set(modules);
 function versioned(specifier,owner){
  const path=resolve(dirname(owner),specifier.split(/[?#]/,1)[0]);
  if(!targetSet.has(path))return specifier;
  return specifier.split(/[?#]/,1)[0]+'?v='+release;
 }
 // Static imports, re-exports, side-effect imports and literal dynamic imports.
 // Only relative JS specifiers resolving to app-owned files are changed.
 function rewriteImports(source,owner){
  return source.replace(/(\b(?:from\s*|import\s*(?:\(\s*)?))(['"])(\.{1,2}\/[^'"\r\n]+?\.js(?:[?#][^'"\r\n]*)?)\2/g,
   (whole,prefix,quote,specifier)=>prefix+quote+versioned(specifier,owner)+quote);
 }
 const outputs=new Map();
 for(const path of modules){
  const source=original.get(path);
  if(source.includes(versionKey))throw Error('Already stamped: '+relative(app,path));
  outputs.set(path,rewriteImports(source,path)+marker(slash(relative(app,path)),hash(source).slice(0,12)));
 }
 for(const path of pages){
  const source=original.get(path);
  if(source.includes('globalThis.__komorebiPageRelease='))throw Error('Already stamped page');
  const page=source.replace(/<script\b([^>]*\btype=["']module["'][^>]*)>([\s\S]*?)<\/script>/g,(whole,attrs,body)=>{
   const nextAttrs=attrs.replace(/(\bsrc\s*=\s*)(['"])([^'"]+)\2/g,(all,prefix,quote,specifier)=>
    prefix+quote+versioned(specifier,path)+quote);
   if(/\bsrc\s*=/.test(attrs))return '<script'+nextAttrs+'>'+body+'</script>';
   const prefix='\nglobalThis.__komorebiPageRelease='+JSON.stringify(release)+';'+marker(basename(path),hash(source).slice(0,12));
   const code=prefix+rewriteImports(body,path);
   const check=spawnSync(process.execPath,['--input-type=module','--check'],{input:code,encoding:'utf8'});
   if(check.status!==0)throw Error('Invalid stamped inline module: '+basename(path)+' '+check.stderr);
   return '<script'+nextAttrs+'>'+code+'</script>';
  });
  outputs.set(path,page);
 }
 for(const [path,source] of outputs)writeFileSync(path,source);
 // Expected identities are independently visible for comparing a Safari log.
 const fingerprints=Object.fromEntries([...original].map(([path,source])=>[slash(relative(app,path)),hash(source).slice(0,12)]));
 writeFileSync(resolve(app,'module-versions.json'),JSON.stringify({release,modules:fingerprints},null,2)+'\n');
 return {release,modules:modules.length};
}
if(process.argv[1]&&resolve(process.argv[1])===fileURLToPath(import.meta.url)){
 const result=stampPagesModules(process.argv[2]||'');
 console.log('Pages module release '+result.release+' / '+result.modules+' app JS files');
}

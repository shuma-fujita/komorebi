// Cache only app-side descriptors. The fixed Engine still validates and copies
// every frame. Compare actual geometry identities so in-place edits are visible.
export function createMapDrawObjectCache(){
 const worlds=new WeakMap();
 const origin=Object.freeze([0,0,0]);
 const make=(id,geometry)=>({id,geometry,position:origin,yaw:0,opacity:1,visible:true});
 return function collect(world,source){
  if(!world)return [];
  let cache=worlds.get(world);
  if(!cache||cache.source!==source){
   cache={source,base:[],live:[],objects:[]};
   worlds.set(world,cache);
  }
  const {base,live,objects}=cache;
  const meshes=world.meshes;
  let count=0;
  for(let i=0;i<meshes.length;i++){
   const geometry=meshes[i];
   if(!geometry){base[i]=null;continue;}
   let item=base[i];
   if(!item||item.geometry!==geometry)base[i]=item=make('matsudo:'+source+':'+i,geometry);
   objects[count++]=item;
  }
  base.length=meshes.length;
  let index=0;
  for(const [key,geometry] of world.liveMeshes){
   let entry=live[index];
   if(!entry||entry.key!==key||entry.item.geometry!==geometry)
    live[index]=entry={key,item:make('matsudo:live:'+key,geometry)};
   objects[count++]=entry.item;
   index++;
  }
  live.length=index;
  // Borrowed array: caller may append the current helicopter, then immediately
  // pass it to createMeshRenderSnapshot, which creates its own frozen array.
  objects.length=count;
  return objects;
 };
}

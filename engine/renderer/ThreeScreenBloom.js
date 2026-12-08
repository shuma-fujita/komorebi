import {BLOOM_VERTEX,BLOOM_FRAGMENT,bloomSize} from './ScreenBloom.js';
// FramebufferTexture copies the displayed LDR colors; no color-space conversion
// is requested in these ShaderMaterials, matching the raw GL backend.
export function createThreeBloom(T,renderer){
 const geometry=new T.PlaneGeometry(2,2),scene=new T.Scene(),camera=new T.Camera();
 const uniforms={uImage:{value:null},uStep:{value:new T.Vector2()},uMode:{value:0}};
 const material=new T.ShaderMaterial({uniforms,vertexShader:BLOOM_VERTEX,fragmentShader:BLOOM_FRAGMENT,depthTest:false,depthWrite:false,toneMapped:false,blending:T.NoBlending});
 const mesh=new T.Mesh(geometry,material);mesh.frustumCulled=false;scene.add(mesh);
 let source=null,a=null,b=null,width=0,height=0;
 function release(){source?.dispose();a?.dispose();b?.dispose();source=a=b=null;}
 function draw(input,target,mode,x,y){
  renderer.setRenderTarget(target);uniforms.uImage.value=input;uniforms.uMode.value=mode;uniforms.uStep.value.set(x,y);
  material.blending=mode===2?T.AdditiveBlending:T.NoBlending;material.transparent=mode===2;
  renderer.render(scene,camera);
 }
 return {
  render(){
   const size=renderer.getDrawingBufferSize(new T.Vector2()),w=size.x,h=size.y,[bw,bh]=bloomSize(w,h);
   const auto=renderer.autoClear,target=renderer.getRenderTarget();
   try{
    if(w!==width||h!==height||!source){
     release();source=new T.FramebufferTexture(w,h);source.minFilter=source.magFilter=T.LinearFilter;
     const options={depthBuffer:false,stencilBuffer:false,minFilter:T.LinearFilter,magFilter:T.LinearFilter};
     a=new T.WebGLRenderTarget(bw,bh,options);b=new T.WebGLRenderTarget(bw,bh,options);width=w;height=h;
    }
    renderer.setRenderTarget(null);renderer.copyFramebufferToTexture(new T.Vector2(0,0),source);
    renderer.autoClear=false;
    draw(source,a,0,1/w,1/h);draw(a.texture,b,1,1/bw,0);draw(b.texture,a,1,0,1/bh);draw(a.texture,null,2,0,0);
   }finally{renderer.autoClear=auto;renderer.setRenderTarget(target);}
  },
  dispose(){release();geometry.dispose();material.dispose();}
 };
}

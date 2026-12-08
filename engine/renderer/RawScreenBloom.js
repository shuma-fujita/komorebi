import {BLOOM_VERTEX,BLOOM_FRAGMENT,bloomSize} from './ScreenBloom.js';
// Copy the finished default framebuffer before presentation, then downsample,
// blur in two directions, and blend back. No second world render.
export function createRawBloom(gl,makeProgram){
 const program=makeProgram(gl,'attribute vec3 position;\n'+BLOOM_VERTEX,BLOOM_FRAGMENT);
 const buffer=gl.createBuffer();
 gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
 gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,0,1,-1,0,-1,1,0,1,1,0]),gl.STATIC_DRAW);
 const loc={position:gl.getAttribLocation(program,'position'),image:gl.getUniformLocation(program,'uImage'),step:gl.getUniformLocation(program,'uStep'),mode:gl.getUniformLocation(program,'uMode')};
 let source=null,a=null,b=null,width=0,height=0;
 function texture(w,h,target){
  const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  const result={texture:t,framebuffer:null};
  if(target){result.framebuffer=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,result.framebuffer);
   gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0);
   if(gl.checkFramebufferStatus(gl.FRAMEBUFFER)!==gl.FRAMEBUFFER_COMPLETE){release(result);throw Error('Bloom framebuffer incomplete');}
  }
  return result;
 }
 function release(t){if(t){gl.deleteTexture(t.texture);if(t.framebuffer)gl.deleteFramebuffer(t.framebuffer);}}
 function draw(input,target,w,h,mode,x,y){
  gl.bindFramebuffer(gl.FRAMEBUFFER,target?.framebuffer??null);gl.viewport(0,0,w,h);
  gl.bindTexture(gl.TEXTURE_2D,input.texture);gl.uniform1f(loc.mode,mode);gl.uniform2f(loc.step,x,y);
  gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
 }
 return {
  render(){
   const w=gl.drawingBufferWidth,h=gl.drawingBufferHeight,[bw,bh]=bloomSize(w,h);
   gl.activeTexture(gl.TEXTURE0);
   try{
    if(w!==width||h!==height||!source||!a||!b){
     release(source);release(a);release(b);source=a=b=null;
     source=texture(w,h,false);a=texture(bw,bh,true);b=texture(bw,bh,true);width=w;height=h;
    }
    gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.bindTexture(gl.TEXTURE_2D,source.texture);
    gl.copyTexSubImage2D(gl.TEXTURE_2D,0,0,0,0,0,w,h);
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);gl.disable(gl.BLEND);
    gl.useProgram(program);gl.uniform1i(loc.image,0);
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.enableVertexAttribArray(loc.position);gl.vertexAttribPointer(loc.position,3,gl.FLOAT,false,0,0);
    draw(source,a,bw,bh,0,1/w,1/h);draw(a,b,bw,bh,1,1/bw,0);draw(b,a,bw,bh,1,0,1/bh);
    gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
    draw(a,null,w,h,2,0,0);
   }finally{
    gl.disableVertexAttribArray(loc.position);gl.bindFramebuffer(gl.FRAMEBUFFER,null);gl.viewport(0,0,w,h);
    gl.enable(gl.DEPTH_TEST);gl.depthMask(true);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
   }
  },
  dispose(){release(source);release(a);release(b);gl.deleteBuffer(buffer);gl.deleteProgram(program);}
 };
}

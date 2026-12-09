/**
 * Renderer A / mesh profile. Independent raw WebGL1 backend.
 * Input, Camera, Core and game-specific entities are NOT imported here.
 * Uses the shared MeshRenderSnapshot contract also consumed by Renderer B.
 */
import { createRenderSettings } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/RenderSettings.js";
import { castsDirectionalShadow } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/ShadowCasters.js";
import { createShadowProjection, normalizedShadowBias } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/ShadowProjection.js";
import { createLighting, DEFAULT_LIGHTING } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/LightingSettings.js";
import { LIGHTING_GLSL, lightingLocations, bindLighting } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/LightingBackend.js";
import { sunDiscBelowHorizon, projectSun, SUN_FRAGMENT, skyRgb, SUN_HALO } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/SunDisplay.js";
import { createSurface, surfaceItem, frameObjects } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/SurfaceGeometry.js";
import { EMISSION_GLSL, GLOW_GLSL } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/SurfaceEmission.js";
import { createMoon, projectMoon, MOON_FRAGMENT } from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/MoonDisplay.js";
import {skyCamera,SKY_FRAGMENT,atmosphereLocations,bindAtmosphere} from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/Atmosphere.js";
import {SKY_GUIDE_FRAGMENT,createSkyGuideProjector} from "https://cdn.jsdelivr.net/gh/shuma-fujita/komorebi@d65e59c5ab96180502aee62b62b3a393874dbcc8/engine/renderer/SkyPathGuide.js";

export class ExperimentalVolumeRenderer {
  constructor({ maxPixelRatio = 2, settings = null, volumeBias = 0.025 } = {}) {
    this.volumeBias = [0.025,0.1,0.15,0.2,0.25,0.5].includes(volumeBias) ? volumeBias : 0.025;
    this.maxPixelRatio = maxPixelRatio;
    this.renderSettings = settings === null ? null : createRenderSettings(settings);
    this.shadowProjection=createShadowProjection(this.renderSettings);
    this.shadowBias=normalizedShadowBias(this.shadowProjection.radius);
    this.shadowMapSize=0;
    this.lighting = DEFAULT_LIGHTING;
    this.nightEmissionEnabled=false;
    this.canvas = null;
    this.gl = null;
    this.program = null;
    this.sun = null;
    this.moon = null;
    this.moonState = null;
    this.atmosphereEnabled=false;
    this.atmosphereState=null;
    this.sky=null;
    this.skyGuide=null;
    this.whiteTexture = null;
    this.shadows=null; this.volumeCache=new Map();
    this.buffers = new Map();
    this.lastFrameId = -1;
  }

  setLighting(input) { this.lighting=createLighting(input); this.nightEmissionEnabled=sunDiscBelowHorizon(this.lighting.directional.direction); }
  getLighting() { return this.lighting; }
  setMoon(input) { this.moonState=createMoon(input); }
  setAtmosphereEnabled(enabled){this.atmosphereEnabled=Boolean(enabled);}
  get lightingGLSL() { return LIGHTING_GLSL; }
  createSurface(positions,uvs){return createSurface(positions,uvs);}
  surfaceItem(geometry,color,texture,emission=null){return surfaceItem(geometry,color,texture,emission);}
  createSurfaceTexture(){const gl=this.gl,t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([255,255,255,255]));this.surfaceTextureParameters();return t;}
  surfaceTextureParameters(){const gl=this.gl;gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);}
  uploadSurfaceTexture(t,source){const gl=this.gl;gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);try{gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);}finally{gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);}this.surfaceTextureParameters();}
  releaseSurfaceTexture(t){this.gl?.deleteTexture(t);}
  lightingLocations(program) { return lightingLocations(this.gl,program); }
  bindLighting(locations) { bindLighting(this.gl,locations,this.lighting); }

  initialize({ canvas } = {}) {
    if (!canvas?.getContext) throw new TypeError("Renderer A needs a canvas");
    const gl=canvas.getContext("webgl",{antialias:true,alpha:false,depth:true,stencil:true});
    if (!gl) throw new Error("Renderer A: WebGL unavailable");
    this.canvas=canvas; this.gl=gl;
    if(gl.getParameter(gl.STENCIL_BITS)<8)throw new Error("Shadow volume requires 8 stencil bits");
    const vs=`
      attribute vec3 aPosition, aNormal, aColor;
      attribute vec2 aUV;
      varying vec2 vUV;
      varying vec3 vNormal;
      varying vec4 vShadowSun,vShadowMoon;
      uniform mat4 uShadowSunMatrix,uShadowMoonMatrix;
      uniform mat4 uViewProjection;
      uniform mat4 uView;
      uniform vec3 uOffset;
      uniform float uYaw;
      varying vec3 vColor;
      varying float vHaze;
      varying float vFogDepth;
      void main() {
        float co=cos(uYaw), si=sin(uYaw);
        vec3 world=vec3(co*aPosition.x+si*aPosition.z,aPosition.y,
                        -si*aPosition.x+co*aPosition.z)+uOffset;
        gl_Position=uViewProjection*vec4(world,1.);
        vShadowSun=uShadowSunMatrix*vec4(world,1.);
        vShadowMoon=uShadowMoonMatrix*vec4(world,1.);
        vec3 normal=vec3(co*aNormal.x+si*aNormal.z,aNormal.y,-si*aNormal.x+co*aNormal.z);
        vColor=aColor;
        vNormal=normal;
        vUV=aUV;
        vHaze=clamp((length(world.xz)-8.)/38.,0.,.24);
        vFogDepth=-(uView*vec4(world,1.)).z;
      }`;
    const fs=`
      precision highp float;
      ${this.lightingGLSL}
      varying vec4 vShadowSun,vShadowMoon;
      uniform sampler2D uShadowSun,uShadowMoon;
      uniform vec2 uShadowEnabled;
      uniform float uShadowDepthBias;
      uniform float uShadowMapSize;
      float shadowCompare(sampler2D atlas,vec2 uv,float depth){
        vec2 stored=texture2D(atlas,uv).rg;
        return step(depth-uShadowDepthBias,stored.r+stored.g/255.0);
      }
      float shadowVisibility(sampler2D atlas,vec4 projected,float enabled){
        if(enabled<.5||projected.w<=0.)return 1.;
        vec3 p=projected.xyz/projected.w*.5+.5;
        if(p.x<=0.||p.x>=1.||p.y<=0.||p.y>=1.||p.z<=0.||p.z>=1.)return 1.;
        // Bilinear percentage-closer filtering: an edge crossing a shadow-map
        // texel fades over its footprint instead of flipping whole pixels.
        // Nearest depth textures still hold the original scene geometry.
        vec2 grid=p.xy*uShadowMapSize-0.5;
        vec2 base=(floor(grid)+0.5)/uShadowMapSize;
        vec2 f=fract(grid),texel=vec2(1.0/uShadowMapSize);
        float a=shadowCompare(atlas,base,p.z);
        float b=shadowCompare(atlas,base+vec2(texel.x,0.0),p.z);
        float c=shadowCompare(atlas,base+vec2(0.0,texel.y),p.z);
        float d=shadowCompare(atlas,base+texel,p.z);
        return mix(mix(a,b,f.x),mix(c,d,f.x),f.y);
      }
      varying vec2 vUV;
      varying vec3 vNormal;
      uniform sampler2D uImage;
      uniform bool uUseImage;
      uniform sampler2D uEmissionMask;
      uniform float uEmissionStrength,uEmissionFull;
      uniform vec3 uEmissionTint;
      uniform bool uGlow;
      uniform vec3 uGlowTint;
      uniform float uGlowStrength;
      ${GLOW_GLSL}
      ${EMISSION_GLSL}
      varying vec3 vColor;
      varying float vHaze;
      varying float vFogDepth;
      uniform float uOpacity;
      uniform float uSharedFogMode;
      uniform float uFogStart;
      uniform float uFogEnd;
      uniform float uFogDensity;
      uniform vec3 uFogColor;
      void main() {
        if(uGlow){
          vec4 glow=surfaceGlow(texture2D(uImage,vUV),uGlowTint,uGlowStrength);
          float fade=1.0;
          if(uSharedFogMode<0.5)fade=1.0-vHaze;
          else if(uSharedFogMode<1.5)fade=1.0-clamp((vFogDepth-uFogStart)/max(.0001,uFogEnd-uFogStart),0.0,1.0);
          else if(uSharedFogMode<2.5)fade=exp(-pow(uFogDensity*vFogDepth,2.0));
          gl_FragColor=vec4(glow.rgb,glow.a*fade);return;
        }
        vec3 base=vColor;
        if(uUseImage){vec4 texel=texture2D(uImage,vUV);base=mix(base,texel.rgb,texel.a);}
        float sun=1.0-uShadowEnabled.x;
        float moon=1.0-uShadowEnabled.y;
        vec3 lit=base*illumination(vNormal*(gl_FrontFacing?1.0:-1.0),vec2(sun,moon));
        if(uEmissionStrength>0.0){
          float coverage=uEmissionFull>0.5?1.0:texture2D(uEmissionMask,vUV).r;
          if(coverage>0.0)lit=emissionLinearToSrgb(addSurfaceEmission(emissionSrgbToLinear(clamp(lit,0.0,1.0)),emissionSrgbToLinear(base),uEmissionTint,uEmissionStrength,coverage));
        }
        vec3 color;
        if(uSharedFogMode<0.5) color=mix(lit,vec3(.76,.84,.73),vHaze);
        else {
          float factor=0.;
          if(uSharedFogMode<1.5) factor=clamp((vFogDepth-uFogStart)/max(.0001,uFogEnd-uFogStart),0.,1.);
          else if(uSharedFogMode<2.5) factor=1.-exp(-pow(uFogDensity*vFogDepth,2.));
          color=mix(lit,uFogColor,clamp(factor,0.,1.));
        }
        gl_FragColor=vec4(color,uOpacity);
      }`;
    this.program=makeProgram(gl,vs,fs);
    this.initializeSun();
    this.initializeMoon();
    this.initializeSky();
    this.whiteTexture=this.createSurfaceTexture();
    this.initializeShadows();
    const p=this.program;
    this.location={
      position:gl.getAttribLocation(p,"aPosition"),
      normal:gl.getAttribLocation(p,"aNormal"),
      ...this.lightingLocations(p),
      color:gl.getAttribLocation(p,"aColor"),
      uv:gl.getAttribLocation(p,"aUV"),image:gl.getUniformLocation(p,"uImage"),useImage:gl.getUniformLocation(p,"uUseImage"),
      emissionMask:gl.getUniformLocation(p,"uEmissionMask"),emissionStrength:gl.getUniformLocation(p,"uEmissionStrength"),emissionFull:gl.getUniformLocation(p,"uEmissionFull"),emissionTint:gl.getUniformLocation(p,"uEmissionTint"),
      glow:gl.getUniformLocation(p,"uGlow"),glowTint:gl.getUniformLocation(p,"uGlowTint"),glowStrength:gl.getUniformLocation(p,"uGlowStrength"),
      matrix:gl.getUniformLocation(p,"uViewProjection"),
      view:gl.getUniformLocation(p,"uView"),
      shadowSunMatrix:gl.getUniformLocation(p,"uShadowSunMatrix"),
      shadowMoonMatrix:gl.getUniformLocation(p,"uShadowMoonMatrix"),
      shadowSun:gl.getUniformLocation(p,"uShadowSun"),
      shadowMoon:gl.getUniformLocation(p,"uShadowMoon"),
      shadowEnabled:gl.getUniformLocation(p,"uShadowEnabled"),
      shadowDepthBias:gl.getUniformLocation(p,"uShadowDepthBias"),
      shadowMapSize:gl.getUniformLocation(p,"uShadowMapSize"),
      sharedFogMode:gl.getUniformLocation(p,"uSharedFogMode"),
      fogStart:gl.getUniformLocation(p,"uFogStart"),
      fogEnd:gl.getUniformLocation(p,"uFogEnd"),
      fogDensity:gl.getUniformLocation(p,"uFogDensity"),
      fogColor:gl.getUniformLocation(p,"uFogColor"),
      offset:gl.getUniformLocation(p,"uOffset"),
      yaw:gl.getUniformLocation(p,"uYaw"),
      opacity:gl.getUniformLocation(p,"uOpacity")
    };
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
    gl.enable(gl.DEPTH_TEST);
    gl.clearColor(.75,.84,.77,1);
    if(this.renderSettings?.background?.color){
      const rgb=hexRgb(this.renderSettings.background.color);
      gl.clearColor(...rgb,1);
    }
    this.resize();
    return this;
  }

  initializeSun(){
    const gl=this.gl;
    const program=makeProgram(gl,`
      attribute vec2 aCorner;
      uniform vec2 uCenter,uSize;
      varying vec2 vCorner;
      void main(){vCorner=aCorner;gl_Position=vec4(uCenter+aCorner*uSize,0.0,1.0);}
    `,SUN_FRAGMENT);
    const buffer=gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
    gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
    this.sun={program,buffer,atmosphere:atmosphereLocations(gl,program),corner:gl.getAttribLocation(program,"aCorner"),
      center:gl.getUniformLocation(program,"uCenter"),size:gl.getUniformLocation(program,"uSize"),
      horizon:gl.getUniformLocation(program,"uHorizon"),visible:gl.getUniformLocation(program,"uVisible"),
       halo:gl.getUniformLocation(program,"uHalo"),sky:gl.getUniformLocation(program,"uSky")};
  }
  drawSun(camera,aspect){
    const p=this.lighting===DEFAULT_LIGHTING?null:projectSun(camera,aspect,this.lighting.directional,SUN_HALO);
    if(!p||!this.sun)return;
    const gl=this.gl,s=this.sun;
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.useProgram(s.program);
    bindAtmosphere(gl,s.atmosphere,this.atmosphereState);
    gl.uniform2fv(s.center,p.center);gl.uniform2fv(s.size,p.size);
     gl.uniform3fv(s.horizon,p.horizon);gl.uniform1f(s.visible,p.visible);
    gl.uniform1f(s.halo,SUN_HALO);gl.uniform3fv(s.sky,skyRgb(this.renderSettings?.background?.color));
    gl.bindBuffer(gl.ARRAY_BUFFER,s.buffer);gl.enableVertexAttribArray(s.corner);
    gl.vertexAttribPointer(s.corner,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disableVertexAttribArray(s.corner);
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
  }

  initializeMoon(){
    const gl=this.gl;
    const program=makeProgram(gl,`
      attribute vec2 aCorner;
      uniform vec2 uCenter,uSize;
      varying vec2 vCorner;
      void main(){vCorner=aCorner;gl_Position=vec4(uCenter+aCorner*uSize,0.0,1.0);}
    `,MOON_FRAGMENT);
    this.moon={program,atmosphere:atmosphereLocations(gl,program),corner:gl.getAttribLocation(program,"aCorner"),
      center:gl.getUniformLocation(program,"uCenter"),size:gl.getUniformLocation(program,"uSize"),
      horizon:gl.getUniformLocation(program,"uHorizon"),sun:gl.getUniformLocation(program,"uSun"),
      sky:gl.getUniformLocation(program,"uSky")};
  }
  drawMoon(camera,aspect){
    const p=projectMoon(camera,aspect,this.moonState);
    if(!p||!this.moon||!this.sun)return;
    const gl=this.gl,m=this.moon;
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.useProgram(m.program);
    bindAtmosphere(gl,m.atmosphere,this.atmosphereState);
    gl.uniform2fv(m.center,p.center);gl.uniform2fv(m.size,p.size);
    gl.uniform3fv(m.horizon,p.horizon);gl.uniform3fv(m.sun,p.sun);
    gl.uniform3fv(m.sky,skyRgb(this.renderSettings?.background?.color));
    gl.bindBuffer(gl.ARRAY_BUFFER,this.sun.buffer);gl.enableVertexAttribArray(m.corner);
    gl.vertexAttribPointer(m.corner,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
    gl.disableVertexAttribArray(m.corner);
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
  }

  initializeSky(){
    const gl=this.gl,program=makeProgram(gl,`
      attribute vec2 aCorner;
      void main(){gl_Position=vec4(aCorner,1.0,1.0);}
    `,SKY_FRAGMENT);
    this.sky={program,corner:gl.getAttribLocation(program,"aCorner"),atmosphere:atmosphereLocations(gl,program)};
  }
  drawSky(camera,aspect){
    const gl=this.gl,s=this.sky,basis=this.atmosphereEnabled?skyCamera(camera,aspect):null;
    this.atmosphereState=basis?{...basis,sun:this.lighting.directional.direction,viewport:[gl.drawingBufferWidth,gl.drawingBufferHeight]}:null;
    if(!this.atmosphereState||!s||!this.sun)return;
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.useProgram(s.program);bindAtmosphere(gl,s.atmosphere,this.atmosphereState);
    gl.bindBuffer(gl.ARRAY_BUFFER,this.sun.buffer);gl.enableVertexAttribArray(s.corner);
    gl.vertexAttribPointer(s.corner,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(s.corner);
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
  }

  setSkyGuideTracks(tracks){
    if(!this.gl)throw new Error("Renderer A: initialize before sky guides");
    const gl=this.gl;
    this.releaseSkyGuide();
    const program=makeProgram(gl,`
      attribute vec3 aPosition;
      void main(){gl_Position=vec4(aPosition.xy,1.0,1.0);}
    `,SKY_GUIDE_FRAGMENT);
    this.skyGuide={
      project:createSkyGuideProjector(tracks),
      program,
      position:gl.getAttribLocation(program,"aPosition"),
      color:gl.getUniformLocation(program,"uGuideColor"),
      atmosphere:atmosphereLocations(gl,program),
      colors:tracks.map(t=>t.color),
      buffers:tracks.map(()=>gl.createBuffer()),
      counts:tracks.map(()=>0)
    };
  }
  releaseSkyGuide(){
    if(!this.skyGuide||!this.gl)return;
    for(const buffer of this.skyGuide.buffers)this.gl.deleteBuffer(buffer);
    this.gl.deleteProgram(this.skyGuide.program);
    this.skyGuide=null;
  }
  drawSkyGuide(camera){
    const s=this.skyGuide;if(!s)return;
    const gl=this.gl;
    const projected=s.project(camera,this.canvas.clientWidth,this.canvas.clientHeight);
    if(projected)for(let i=0;i<projected.length;i++){
      gl.bindBuffer(gl.ARRAY_BUFFER,s.buffers[i]);
      gl.bufferData(gl.ARRAY_BUFFER,projected[i].vertices,gl.DYNAMIC_DRAW);
      s.counts[i]=projected[i].vertices.length/3;
    }
    if(!s.counts.some(Boolean))return;
    gl.disable(gl.DEPTH_TEST);gl.depthMask(false);
    gl.useProgram(s.program);
    bindAtmosphere(gl,s.atmosphere,this.atmosphereState);
    gl.enableVertexAttribArray(s.position);
    for(let i=0;i<s.buffers.length;i++){
      if(!s.counts[i])continue;
      gl.uniform3fv(s.color,s.colors[i]);
      gl.bindBuffer(gl.ARRAY_BUFFER,s.buffers[i]);
      gl.vertexAttribPointer(s.position,3,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLES,0,s.counts[i]);
    }
    gl.disableVertexAttribArray(s.position);
    gl.depthMask(true);gl.enable(gl.DEPTH_TEST);
  }

  resize(width,height) {
    if(!this.gl)return;
    const dpr=Math.max(1,Math.min(this.maxPixelRatio,window.devicePixelRatio||1));
    const w=Math.max(1,Math.round((width??this.canvas.clientWidth)*dpr));
    const h=Math.max(1,Math.round((height??this.canvas.clientHeight)*dpr));
    if(this.canvas.width!==w||this.canvas.height!==h){
      this.canvas.width=w;this.canvas.height=h;
    }
    this.gl.viewport(0,0,w,h);
    return w/h;
  }

  prepare(geometry) {
    if(this.buffers.has(geometry))return this.buffers.get(geometry);
    const gl=this.gl,buffers={};
    for(const [key,values] of [
      ["position",geometry.positions],["normal",geometry.normals],["color",geometry.colors],["uv",geometry.uvs]
    ]){
      if(!values)continue;
      const buffer=gl.createBuffer();
      if(!buffer)throw new Error("Renderer A: buffer allocation failed");
      gl.bindBuffer(gl.ARRAY_BUFFER,buffer);
      gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(values),gl.STATIC_DRAW);
      buffers[key]=buffer;
    }
    const entry={buffers,count:geometry.vertexCount};
    this.buffers.set(geometry,entry);
    return entry;
  }


  // Experimental z-fail stencil volumes. No light-space framebuffer or texture.
  initializeShadows(){
    const gl=this.gl;
    const program=makeProgram(gl,`
      attribute vec4 aVolume;
      uniform mat4 uMatrix;
      uniform vec3 uOffset,uDirection;
      uniform float uYaw,uVolumeBias;
      void main(){
        float c=cos(uYaw),s=sin(uYaw);
        vec3 p=vec3(c*aVolume.x+s*aVolume.z,aVolume.y,-s*aVolume.x+c*aVolume.z)+uOffset;
        p-=uDirection*(uVolumeBias+100000.0*aVolume.w);
        gl_Position=uMatrix*vec4(p,1.0);
      }`,`precision mediump float;void main(){gl_FragColor=vec4(0.0);}`);
    const mark=makeProgram(gl,`attribute vec2 aCorner;void main(){gl_Position=vec4(aCorner,0.0,1.0);}`,
      `precision mediump float;void main(){gl_FragColor=vec4(0.0);}`);
    this.shadows={program,mark,position:gl.getAttribLocation(program,"aVolume"),
      matrix:gl.getUniformLocation(program,"uMatrix"),offset:gl.getUniformLocation(program,"uOffset"),
      direction:gl.getUniformLocation(program,"uDirection"),bias:gl.getUniformLocation(program,"uVolumeBias"),yaw:gl.getUniformLocation(program,"uYaw"),
      corner:gl.getAttribLocation(mark,"aCorner")};
  }

  volumeFor(obj,dir,k){
    const gl=this.gl,g=obj.geometry,yaw=obj.yaw||0,c=Math.cos(yaw),s=Math.sin(yaw);
    const local=[c*dir[0]-s*dir[2],dir[1],s*dir[0]+c*dir[2]];
    let pair=this.volumeCache.get(g);
    if(!pair){pair=[];this.volumeCache.set(g,pair);}
    let entry=pair[k];
    const key=local.join(",");
    if(entry?.key===key)return entry;
    if(!entry){entry={buffer:gl.createBuffer()};pair[k]=entry;}
    const verts=buildVolume(g.positions,local);
    gl.bindBuffer(gl.ARRAY_BUFFER,entry.buffer);
    gl.bufferData(gl.ARRAY_BUFFER,verts,gl.DYNAMIC_DRAW);
    entry.key=key;entry.count=verts.length/4;
    return entry;
  }

  markVolumes(objects,matrix,source,k){
    const gl=this.gl,sh=this.shadows,dir=source?.direction,bit=64<<k;
    if(!source?.intensity||!dir||dir[1]<=0)return;
    // Lower six bits hold a wrapping winding count; upper two bits retain
    // independent sun/moon masks. Overlap of 64 volumes can alias to zero.
    gl.enable(gl.STENCIL_TEST);gl.stencilMask(63);gl.clearStencil(0);gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.colorMask(false,false,false,false);gl.depthMask(false);gl.disable(gl.BLEND);
    gl.disable(gl.CULL_FACE);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LESS);
    gl.stencilFunc(gl.ALWAYS,0,63);
    gl.stencilOpSeparate(gl.FRONT,gl.KEEP,gl.DECR_WRAP,gl.KEEP);
    gl.stencilOpSeparate(gl.BACK,gl.KEEP,gl.INCR_WRAP,gl.KEEP);
    gl.useProgram(sh.program);
    gl.uniformMatrix4fv(sh.matrix,false,matrix);gl.uniform3fv(sh.direction,dir);gl.uniform1f(sh.bias,this.volumeBias);
    for(let i=0;i<gl.getParameter(gl.MAX_VERTEX_ATTRIBS);i++)gl.disableVertexAttribArray(i);
    gl.enableVertexAttribArray(sh.position);
    for(const obj of objects){
      if(!castsDirectionalShadow(obj)||obj.surface)continue;
      const e=this.volumeFor(obj,dir,k);if(!e.count)continue;
      gl.uniform3fv(sh.offset,obj.position);gl.uniform1f(sh.yaw,obj.yaw||0);
      gl.bindBuffer(gl.ARRAY_BUFFER,e.buffer);gl.vertexAttribPointer(sh.position,4,gl.FLOAT,false,0,0);
      gl.drawArrays(gl.TRIANGLES,0,e.count);
    }
    gl.disableVertexAttribArray(sh.position);
    gl.disable(gl.DEPTH_TEST);gl.stencilMask(bit);
    gl.stencilFunc(gl.NOTEQUAL,bit,63);gl.stencilOp(gl.KEEP,gl.KEEP,gl.REPLACE);
    gl.useProgram(sh.mark);gl.bindBuffer(gl.ARRAY_BUFFER,this.sun.buffer);
    gl.enableVertexAttribArray(sh.corner);gl.vertexAttribPointer(sh.corner,2,gl.FLOAT,false,0,0);
    gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.disableVertexAttribArray(sh.corner);
    gl.stencilMask(63);gl.clear(gl.STENCIL_BUFFER_BIT);
    gl.stencilMask(0);gl.stencilOp(gl.KEEP,gl.KEEP,gl.KEEP);
    gl.colorMask(true,true,true,true);gl.enable(gl.DEPTH_TEST);gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);
  }

  draw(object) {
    const gl=this.gl,l=this.location,entry=this.prepare(object.geometry);
    gl.uniform3fv(l.offset,object.position);
    gl.uniform1f(l.yaw,object.yaw||0);
    gl.uniform1f(l.opacity,object.opacity);
    const surface=object.surface,glow=surface?.glow;
    gl.uniform1i(l.glow,glow?1:0);
    if(glow){gl.uniform3fv(l.glowTint,glow.tint);gl.uniform1f(l.glowStrength,glow.strength);}
    gl.uniform1i(l.useImage,surface?.texture?1:0);
    gl.bindTexture(gl.TEXTURE_2D,surface?.texture||this.whiteTexture);
    const emission=this.nightEmissionEnabled?surface?.emission:null;
    gl.uniform1f(l.emissionStrength,emission?.strength??0);
    if(emission?.strength>0){
      gl.uniform1f(l.emissionFull,emission.full?1:0);gl.uniform3fv(l.emissionTint,emission.tint);
      gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,emission.mask||this.whiteTexture);gl.activeTexture(gl.TEXTURE0);
    }
    for(const key of ["position","normal","color","uv"]){
      const attrib=l[key];
      if(!entry.buffers[key]){gl.disableVertexAttribArray(attrib);if(key==="color"){const c=surface?.color??0xffffff;gl.vertexAttrib3f(attrib,(c>>16&255)/255,(c>>8&255)/255,(c&255)/255);}else gl.vertexAttrib2f(attrib,0,0);continue;}
      gl.bindBuffer(gl.ARRAY_BUFFER,entry.buffers[key]);
      gl.enableVertexAttribArray(attrib);
      gl.vertexAttribPointer(attrib,key==="uv"?2:3,gl.FLOAT,false,0,0);
    }
    gl.drawArrays(gl.TRIANGLES,0,entry.count);
  }

  render(snapshot,surfaces=[]) {
    if(!this.gl)throw new Error("Renderer A not initialized");
    if(!Number.isSafeInteger(snapshot?.frameId)||!Array.isArray(snapshot?.objects)||
       !Array.isArray(snapshot?.camera?.eye)||!Array.isArray(snapshot?.camera?.target)){
      throw new TypeError("Renderer A expects a MeshRenderSnapshot");
    }
    const gl=this.gl,aspect=this.resize(),cam=snapshot.camera;
    const view=look(cam.eye,cam.target);
    const matrix=multiply(
      infinitePerspective(cam.fovDegrees*Math.PI/180,aspect,cam.near),view
    );
    const objects=frameObjects(snapshot,surfaces);
    gl.stencilMask(255);gl.clearStencil(0);gl.disable(gl.STENCIL_TEST);
    gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT|gl.STENCIL_BUFFER_BIT);
    this.drawSky(cam,aspect);
    this.drawSkyGuide(cam);
    this.drawSun(cam,aspect);
    this.drawMoon(cam,aspect);
    gl.useProgram(this.program);
    gl.uniformMatrix4fv(this.location.matrix,false,matrix);
    gl.uniformMatrix4fv(this.location.view,false,view);
    this.bindLighting(this.location);
    gl.uniform2f(this.location.shadowEnabled,0,0);
    gl.activeTexture(gl.TEXTURE0);gl.uniform1i(this.location.image,0);gl.uniform1i(this.location.emissionMask,1);
    const fog=this.renderSettings?.fog;
    const mode=!fog?0:fog.enabled===false?3:fog.mode==='exp2'?2:1;
    gl.uniform1f(this.location.sharedFogMode,mode);
    gl.uniform1f(this.location.fogStart,fog?.start??1000);
    gl.uniform1f(this.location.fogEnd,fog?.end??2200);
    gl.uniform1f(this.location.fogDensity,fog?.density??.008);
    gl.uniform3fv(this.location.fogColor,hexRgb(fog?.color??'#c0d6c5'));
    // Transparent surfaces are blended after opaque objects and do not write depth.
    gl.depthMask(true);
    for(const obj of objects) {
      if(obj.shape!=="mesh")throw new TypeError("Renderer A supports mesh profile only");
      if(obj.visible && obj.opacity>=.999&&!obj.surface?.glow)this.draw(obj);
    }
    // First opaque pass establishes camera depth. Re-shade only masked pixels
    // using the original material/fog/emission equation, not a dark overlay.
    const sources=[this.lighting.directional,this.lighting.reflected];
    let activeBits=0;
    for(let k=0;k<2;k++){
      const source=sources[k];
      if(source?.intensity&&source.direction?.[1]>0){
        this.markVolumes(objects,matrix,source,k);activeBits|=64<<k;
      }
    }
    if(activeBits){
      gl.useProgram(this.program);gl.depthFunc(gl.EQUAL);gl.depthMask(false);
      gl.enable(gl.STENCIL_TEST);gl.stencilMask(0);
      for(const mask of [64,128,192]){
        if((mask&activeBits)!==mask)continue;
        gl.stencilFunc(gl.EQUAL,mask,192);
        gl.uniform2f(this.location.shadowEnabled,mask&64?1:0,mask&128?1:0);
        for(const obj of objects)if(obj.visible&&obj.opacity>=.999&&!obj.surface?.glow)this.draw(obj);
      }
      gl.disable(gl.STENCIL_TEST);gl.stencilMask(255);gl.depthFunc(gl.LESS);gl.depthMask(true);
      gl.uniform2f(this.location.shadowEnabled,0,0);
    }
    const alpha=objects.filter(o=>o.visible&&o.opacity>.005&&o.opacity<.999&&!o.surface?.glow);
    alpha.sort((a,b)=>distanceSquared(cam.eye,b.position)-distanceSquared(cam.eye,a.position));
    gl.depthMask(false);
    for(const obj of alpha)this.draw(obj);
    if(this.nightEmissionEnabled){
      const glows=surfaces.filter(o=>o.visible&&o.surface?.glow);
      if(glows.length){gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.blendFunc(gl.SRC_ALPHA,gl.ONE);
       try{for(const obj of glows)this.draw(obj);}finally{gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);gl.disable(gl.CULL_FACE);}
      }
    }
    gl.depthMask(true);
    this.lastFrameId=snapshot.frameId;
  }

  // Release a retired descriptor only. Caller owns scene lifetime and must not
  // request eviction of a temporarily hidden object. No per-frame cache sweep.
  releaseGeometry(geometry) {
    if(!this.gl)return false;
    const entry=this.buffers.get(geometry);
    const volume=this.volumeCache.get(geometry);
    if(volume){for(const e of volume)if(e)this.gl.deleteBuffer(e.buffer);this.volumeCache.delete(geometry);}
    if(!entry)return false;
    for(const buffer of Object.values(entry.buffers))this.gl.deleteBuffer(buffer);
    this.buffers.delete(geometry);
    return true;
  }

  dispose() {
    if(!this.gl)return;
    for(const item of this.buffers.values()){
      for(const buffer of Object.values(item.buffers))this.gl.deleteBuffer(buffer);
    }
    this.buffers.clear();
    if(this.shadows){
      for(const pair of this.volumeCache.values())for(const e of pair)if(e)this.gl.deleteBuffer(e.buffer);
      this.volumeCache.clear();this.gl.deleteProgram(this.shadows.mark);
      this.gl.deleteProgram(this.shadows.program);this.shadows=null;
    }
    if(this.sun){this.gl.deleteBuffer(this.sun.buffer);this.gl.deleteProgram(this.sun.program);this.sun=null;}
    if(this.moon){this.gl.deleteProgram(this.moon.program);this.moon=null;}
    if(this.sky){this.gl.deleteProgram(this.sky.program);this.sky=null;}
    this.releaseSkyGuide();
    if(this.whiteTexture)this.gl.deleteTexture(this.whiteTexture);
    this.whiteTexture=null;
    if(this.program)this.gl.deleteProgram(this.program);
    this.canvas=null;this.gl=null;this.program=null;
    this.lastFrameId=-1;
  }
}
function distanceSquared(a,b){return (a[0]-b[0])**2+(a[1]-b[1])**2+(a[2]-b[2])**2}
function compile(gl,type,text){
  const shader=gl.createShader(type);
  gl.shaderSource(shader,text);gl.compileShader(shader);
  if(!gl.getShaderParameter(shader,gl.COMPILE_STATUS)){
    const error=gl.getShaderInfoLog(shader);
    gl.deleteShader(shader);
    throw new Error("Renderer A shader: "+error);
  }
  return shader;
}
function makeProgram(gl,vs,fs){
  const p=gl.createProgram(),v=compile(gl,gl.VERTEX_SHADER,vs),f=compile(gl,gl.FRAGMENT_SHADER,fs);
  gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);
  gl.deleteShader(v);gl.deleteShader(f);
  if(!gl.getProgramParameter(p,gl.LINK_STATUS)){
    const err=gl.getProgramInfoLog(p);gl.deleteProgram(p);
    throw new Error("Renderer A link: "+err);
  }
  return p;
}
function orthographic(left,right,bottom,top,near,far){
  return new Float32Array([2/(right-left),0,0,0,0,2/(top-bottom),0,0,0,0,-2/(far-near),0,
    -(right+left)/(right-left),-(top+bottom)/(top-bottom),-(far+near)/(far-near),1]);
}
function perspective(fov,aspect,near,far){
  const f=1/Math.tan(fov/2);
  return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,(far+near)/(near-far),-1,0,0,2*far*near/(near-far),0]);
}
function look(eye,target){
  const normalize=a=>{const m=Math.hypot(...a)||1;return a.map(x=>x/m)};
  const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
  const z=normalize(eye.map((v,i)=>v-target[i]));
  const x=normalize(cross(Math.abs(z[1])>.99?[0,0,1]:[0,1,0],z)),y=cross(z,x);
  return new Float32Array([x[0],y[0],z[0],0,x[1],y[1],z[1],0,x[2],y[2],z[2],0,
    -x.reduce((s,v,i)=>s+v*eye[i],0),-y.reduce((s,v,i)=>s+v*eye[i],0),-z.reduce((s,v,i)=>s+v*eye[i],0),1]);
}
function multiply(a,b){
  const o=new Float32Array(16);
  for(let j=0;j<4;j++)for(let i=0;i<4;i++)for(let k=0;k<4;k++)o[j*4+i]+=a[k*4+i]*b[j*4+k];
  return o;
}

function hexRgb(hex){
  const n=parseInt(hex.slice(1),16);
  return [(n>>16&255)/255,(n>>8&255)/255,(n&255)/255];
}

function infinitePerspective(fov,aspect,near){
  const f=1/Math.tan(fov/2);
  return new Float32Array([f/aspect,0,0,0,0,f,0,0,0,0,-1,-1,0,0,-2*near,0]);
}
// Union of extruded light-facing triangles. Cancel shared directed edges so
// internal sides disappear. Closed consistently wound meshes work best;
// open/reversed faces and transparent casters are experimental limitations.
export function buildVolume(p,d){
  const out=[],edges=new Map();
  const v=(i)=>[p[i],p[i+1],p[i+2]];
  const push=(a,w)=>out.push(a[0],a[1],a[2],w);
  const tri=(a,b,c,wa,wb,wc)=>{push(a,wa);push(b,wb);push(c,wc);};
  const edge=(a,b)=>{
    const ka=a.join(","),kb=b.join(","),key=ka+"|"+kb,reverse=kb+"|"+ka;
    const opposite=edges.get(reverse);
    if(opposite?.count){if(--opposite.count===0)edges.delete(reverse);return;}
    const old=edges.get(key);if(old)old.count++;else edges.set(key,{a,b,count:1});
  };
  for(let i=0;i+8<p.length;i+=9){
    const a=v(i),b=v(i+3),c=v(i+6);
    const u=b.map((x,j)=>x-a[j]),w=c.map((x,j)=>x-a[j]);
    const n=[u[1]*w[2]-u[2]*w[1],u[2]*w[0]-u[0]*w[2],u[0]*w[1]-u[1]*w[0]];
    if(n[0]*d[0]+n[1]*d[1]+n[2]*d[2]<=0)continue;
    tri(a,b,c,0,0,0);tri(c,b,a,1,1,1);
    edge(a,b);edge(b,c);edge(c,a);
  }
  for(const {a,b,count} of edges.values())for(let i=0;i<count;i++){
    tri(b,a,a,0,0,1);tri(b,a,b,0,1,1);
  }
  return new Float32Array(out);
}

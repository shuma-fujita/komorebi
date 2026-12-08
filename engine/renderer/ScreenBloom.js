// Experimental full-screen LDR bloom. Both backends use the same kernels.
// Only active at night when the application supplies an emitting surface.
// This is deliberately NOT selective bloom: bright scene pixels participate.
export const BLOOM_SCALE=4;
export const BLOOM_VERTEX=`
 varying vec2 vBloomUv;
 void main(){vBloomUv=position.xy*.5+.5;gl_Position=vec4(position.xy,0.0,1.0);}
`;
export const BLOOM_FRAGMENT=`
 precision mediump float;
 varying vec2 vBloomUv;
 uniform sampler2D uImage;
 uniform vec2 uStep;
 uniform float uMode;
 vec3 bright(vec3 c){
  float peak=max(c.r,max(c.g,c.b));
  return c*smoothstep(.64,.94,peak);
 }
 void main(){
  vec2 p=vBloomUv;
  vec3 c;
  if(uMode<.5){
   c=(bright(texture2D(uImage,p+uStep*vec2(-1.,-1.)).rgb)+
      bright(texture2D(uImage,p+uStep*vec2(1.,-1.)).rgb)+
      bright(texture2D(uImage,p+uStep*vec2(-1.,1.)).rgb)+
      bright(texture2D(uImage,p+uStep*vec2(1.,1.)).rgb))*.25;
  }else if(uMode<1.5){
   c=texture2D(uImage,p).rgb*.22;
   c+=(texture2D(uImage,p+uStep*1.5).rgb+texture2D(uImage,p-uStep*1.5).rgb)*.20;
   c+=(texture2D(uImage,p+uStep*3.5).rgb+texture2D(uImage,p-uStep*3.5).rgb)*.13;
   c+=(texture2D(uImage,p+uStep*7.5).rgb+texture2D(uImage,p-uStep*7.5).rgb)*.06;
  }else{
   c=texture2D(uImage,p).rgb*1.35;
  }
  gl_FragColor=vec4(c,1.0);
 }
`;
export function bloomSize(w,h){return [Math.max(1,Math.ceil(w/BLOOM_SCALE)),Math.max(1,Math.ceil(h/BLOOM_SCALE))];}
export function wantsBloom(night,surfaces){return night&&surfaces.some(o=>o.visible&&o.surface?.emission?.strength>0);}

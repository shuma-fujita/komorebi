// Up to 4096px for directional shadows; fall back on smaller GPUs.
export const SHADOW_MAP_TARGET_SIZE=4096;
export function selectShadowMapSize(gl,target=SHADOW_MAP_TARGET_SIZE){
  const viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),viewport[0],viewport[1]);
  for(const size of [4096,2048,1024])if(size<=target&&size<=limit)return size;
  throw new Error("Shadow map requires render target size of at least 1024");
}

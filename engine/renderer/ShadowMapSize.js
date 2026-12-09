// Target 8192 shadow maps for quality comparison, bounded by GPU limits.
export const SHADOW_MAP_TARGET_SIZE=8192;
export function selectShadowMapSize(gl,target=SHADOW_MAP_TARGET_SIZE){
  const viewport=gl.getParameter(gl.MAX_VIEWPORT_DIMS);
  const limit=Math.min(gl.getParameter(gl.MAX_TEXTURE_SIZE),gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),viewport[0],viewport[1]);
  for(const size of [8192,4096,2048,1024])if(size<=target&&size<=limit)return size;
  throw new Error("Shadow map requires render target size of at least 1024");
}

/** Stable world-space coverage for sunlight/moonlight shadow maps.
 * Unlike caster membership, shadow projection never follows camera culling.
 * World coordinates are centered at the map origin; Renderer clients provide
 * the world's fixed extent once. No frame-dependent fitting or rescaling.
 */
export function createShadowProjection(renderSettings){
  const config=renderSettings?.shadow;
  return Object.freeze({
    center:Object.freeze([...(config?.center??[0,0,0])]),
    radius:config?.radius??220
  });
}

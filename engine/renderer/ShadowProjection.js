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

// Shadow-map z is normalized across near=.1m and far=4*radius.
// A fixed .0005 bias at radius 1600m incorrectly suppresses ~3.2m of depth.
// Keep the bias in world metres so it has the same physical meaning for
// different worlds and never changes when the sun changes direction.
export const SHADOW_BIAS_METERS=0.2;
export function normalizedShadowBias(radius){
  if(!Number.isFinite(radius)||radius<=.025)throw new RangeError("Invalid shadow radius");
  return SHADOW_BIAS_METERS/(4*radius-.1);
}

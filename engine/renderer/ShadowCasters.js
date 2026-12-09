// Shadow caster policy shared by WebGL and Three.js.
// Read only the objects in this frame's draw list. Near-ground flat terrain
// and road sheets receive light/shadows but cannot self-occlude through their
// triangulation; walls, buildings and elevated planes remain shadow casters.
const verticalRanges=new WeakMap();
export function castsDirectionalShadow(item){
  if(!item?.visible || (item.opacity??1)<.999 || item.surface?.glow)return false;
  let range=verticalRanges.get(item.geometry);
  if(!range){
    let low=Infinity,high=-Infinity;
    const positions=item.geometry.positions;
    for(let i=1;i<positions.length;i+=3){
      low=Math.min(low,positions[i]);
      high=Math.max(high,positions[i]);
    }
    range={low,high};
    verticalRanges.set(item.geometry,range);
  }
  const worldTop=range.high+item.position[1];
  return !(range.high-range.low<.25 && worldTop<.5);
}

// One WebGL lighting formula and uniform binding for solid and textured meshes.
export const LIGHTING_GLSL=`
 uniform vec3 uAmbientLight,uDirectionalLight,uLightDirection;
 vec3 illumination(vec3 normal){
  return uAmbientLight+uDirectionalLight*max(dot(normalize(normal),uLightDirection),0.0);
 }`;
export function lightingLocations(gl,program){
 return {ambientLight:gl.getUniformLocation(program,"uAmbientLight"),
 directionalLight:gl.getUniformLocation(program,"uDirectionalLight"),
 lightDirection:gl.getUniformLocation(program,"uLightDirection")};
}
function rgb(light){
 const n=parseInt(light.color.slice(1),16),k=light.intensity/255;
 return [(n>>16&255)*k,(n>>8&255)*k,(n&255)*k];
}
export function bindLighting(gl,locations,lighting){
 gl.uniform3fv(locations.ambientLight,rgb(lighting.ambient));
 gl.uniform3fv(locations.directionalLight,rgb(lighting.directional));
 gl.uniform3fv(locations.lightDirection,lighting.directional.direction);
}
// Each scene owns native lights, but their construction and synchronization
// are identical. The immutable renderer settings are the sole authority.
export function createSceneLights(THREE,scene){
 const ambient=new THREE.AmbientLight(),directional=new THREE.DirectionalLight();
 scene.add(ambient);scene.add(directional);
 return {ambient,directional,settings:null};
}
export function syncSceneLights(lights,settings){
 if(!lights||lights.settings===settings)return;
 const {ambient,directional}=settings;
 lights.ambient.color.set(ambient.color);
 lights.ambient.intensity=ambient.intensity*Math.PI;
 lights.directional.color.set(directional.color);
 lights.directional.intensity=directional.intensity*Math.PI;
 lights.directional.position.set(...directional.direction);
 lights.settings=settings;
}
export function litMaterial(THREE,options){
 return new THREE.MeshLambertMaterial(options);
}

import {MeshStandardNodeMaterial, type MeshStandardMaterial} from 'three/webgpu';
import {float,materialEmissive,normalView,reflectView,vec3,vertexColor} from 'three/tsl';

/** Low-cost studio reflections. The upper window and the ground are in
 * view space, so they follow the surface normals as a wheel or a facet
 * turns. No cube cameras, off-screen buffers or network textures. */
export function polishedSurface(m:MeshStandardMaterial){
 const gilt=m.name==='gilt'||m.name==='BrushedBrass';
 const polished=new MeshStandardNodeMaterial({
   name:m.name,vertexColors:m.vertexColors,map:m.map,roughnessMap:m.roughnessMap,
   emissiveMap:m.emissiveMap,side:m.side,color:m.color,roughness:gilt?.425:.295,
   metalness:m.metalness,emissive:m.emissive,emissiveIntensity:m.emissiveIntensity,
 });
 const r=reflectView;
 const edge=float(1).sub(normalView.z.abs().clamp(0,1)).pow(3);
 const upper=r.y.mul(.68).add(.44).clamp(0,1);
 const band=r.y.add(r.x.mul(.16)).sub(.32).abs();
 const window=float(1).sub(band.smoothstep(.023,.21)).mul(r.z.add(.31).clamp(0,1));
 const rim=r.dot(vec3(-.78,.413,.474)).max(0).pow(13);
 const colour=m.vertexColors?vertexColor().rgb:vec3(1);
 const bounce=gilt
   ?colour.mul(upper.mul(.39).add(.17).add(window.mul(.91)).add(rim.mul(1.1)))
     .add(vec3(.45,.31,.15).mul(edge))
   :vec3(.26,.75,1).mul(rim.mul(.31).add(upper.mul(.069)).add(window.mul(.21)).add(edge.mul(.29)));
 polished.emissiveNode=materialEmissive.add(bounce);
 return polished;
}

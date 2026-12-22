import {
  BufferAttribute, Color, DataTexture, DoubleSide, FrontSide, Group, LinearFilter,
  LinearMipmapLinearFilter, InstancedMesh, Mesh, MeshStandardMaterial, RepeatWrapping,
  type Object3D, type Material, type BufferGeometry, type Texture,
} from 'three/webgpu';
import {polishedSurface} from './polish';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {modelFor,type Model} from './direction';

/** Deterministic, seam-free fine grain on the relief. Separate from gameplay RNG. */
function patina(){
  const size=128, pixels=new Uint8Array(size*size*4);
  let s=1482;
  const noise=Float32Array.from({length:size*size},()=>((s=(Math.imul(s,1664525)+1013904223)>>>0)/4294967296));
  function sample(x:number,y:number,period:number) {
    const i=x/period,j=y/period,fx=i%1,fy=j%1;
    const read=(a:number,b:number)=>noise[((Math.floor(j)+b)%(size/period))*size+(Math.floor(i)+a)%(size/period)];
    return (read(0,0)*(1-fx)+read(1,0)*fx)*(1-fy)+(read(0,1)*(1-fx)+read(1,1)*fx)*fy;
  }
  for(let y=0;y<size;y++)for(let x=0;x<size;x++){
    const n=4*(x+y*size);
    const grain=sample(x,y,1)*.36+sample(x,y,4)*.23+sample(x,y,8)*.21+sample(x,y,32)*.20;
    const light=Math.min(255,Math.round(114+grain*216));
    pixels[n]=pixels[n+1]=pixels[n+2]=light;
    pixels[n+3]=255;
  }
  const map=new DataTexture(pixels,size,size);
  map.generateMipmaps=true;
  map.wrapS=map.wrapT=RepeatWrapping;
  map.magFilter=LinearFilter;
  map.minFilter=LinearMipmapLinearFilter;
  map.needsUpdate=true;
  return map;
}

function project(geometry:BufferGeometry,water:boolean) {
  const p=geometry.getAttribute('position'), n=geometry.getAttribute('normal');
  const uv=new Float32Array(2*p.count);
  for(let i=0;i<p.count;i++){
    const x=Math.abs(n.getX(i)),y=Math.abs(n.getY(i)),z=Math.abs(n.getZ(i));
    uv[2*i]=(x>y&&x>z?p.getZ(i):p.getX(i))*2.8;
    uv[2*i+1]=(!water&&y>z&&y>x?p.getZ(i):p.getY(i))*2.8;
  }
  geometry.setAttribute('uv',new BufferAttribute(uv,2));
}

export function releaseGraph(root:Object3D){
  const surfaces=new Set<Material>();
  const buffers=new Set<BufferGeometry>();
  root.traverse(child=>{
    if(!(child instanceof Mesh))return;
    if(child instanceof InstancedMesh)child.dispose();
    buffers.add(child.geometry);
    if(Array.isArray(child.material))child.material.forEach(m=>surfaces.add(m));
    else surfaces.add(child.material);
  });
  const portraits=new Set<Texture>();
  surfaces.forEach(m=>{
    if(m instanceof MeshStandardMaterial&&m.name==='OriginalPaint'&&m.map)portraits.add(m.map);
    m.dispose();
  });
  portraits.forEach(map=>{
    map.dispose();
    if(typeof ImageBitmap!=='undefined'&&map.image instanceof ImageBitmap)map.image.close();
  });
  buffers.forEach(g=>g.dispose());
  root.removeFromParent();
}

export async function loadSculpture(model:Model,signal:AbortSignal) {
  const url=modelFor(model);
  if(!url)throw Error('No model for '+model);
  const response=await fetch(url,{signal});
  if(!response.ok)throw Error('Could not load '+model);
  const binary=await response.arrayBuffer();
  if(signal.aborted)return;
  // Only packaged, self-contained Blender binaries. Never follow an external URI.
  const {scene:root}=await new GLTFLoader().parseAsync(binary,'');
  if(signal.aborted){releaseGraph(root);return;}
  const cast=['barratt','bran','mochi','vex','warden'].includes(model);
  const grain=patina();
  let water:DataTexture|undefined;
  const box=new Group();
  box.add(root);
  const parts=new Map<string,Object3D>(), lamps=new Set<MeshStandardMaterial>();
  const shaded=new Set<BufferGeometry>();
  const metal=new Map<MeshStandardMaterial,ReturnType<typeof polishedSurface>>();
  const tint=new Color();
  root.traverse(obj=>{
    parts.set(obj.name,obj);
    if(!(obj instanceof Mesh))return;
    const mat=obj.material as MeshStandardMaterial;
    // The characters retain their painted eyes, fur and expression. Reprojecting
    // the original UVs or tinting their colours here would distort their faces.
    if(mat.name==='OriginalPaint'&&mat.map){
      mat.map.anisotropy=4;
      mat.map.minFilter=LinearFilter;
      mat.map.needsUpdate=true;
      mat.roughness=.97;
      mat.metalness=0;
      mat.color.setScalar(.45);
      mat.emissiveMap=mat.map;
      mat.emissive.setScalar(.61);
      mat.emissiveIntensity=1;
      return;
    }
    const cascade=mat.name==='fall';
    if(!shaded.has(obj.geometry)){
      shaded.add(obj.geometry);
      project(obj.geometry,cascade);
      // Preserve Blender's baked shadows and dial up the local pigment.
      // Distant roofs and gem faces need separation at map scale.
      const vertex=obj.geometry.getAttribute('color');
      if(vertex)for(let i=0;i<vertex.count;i++){
        tint.fromBufferAttribute(vertex,i);
        const y=.24*tint.r+.69*tint.g+.07*tint.b;
        const vivid=(v:number)=>Math.min(1,Math.max(v*.73,y+(v-y)*1.28));
        vertex.setXYZ(i,vivid(tint.r),vivid(tint.g),vivid(tint.b));
      }
    }
    if(cascade){
      // glTF coalesces coincident back faces. Draw both sides of the stream
      // ribbons and carry their grain along gravity without rebuilding a mesh.
      if(!water){
        water=grain.clone();
        water.repeat.set(1.7,.15);
        water.needsUpdate=true;
      }
      mat.map=mat.emissiveMap=water;
      mat.roughnessMap=water;
    }else mat.map=grain;
    if(!cast)mat.side=cascade||mat.name==='leaf'||model==='galleon'||model==='codex'?DoubleSide:FrontSide;
    // No external IBL, normal or colour atlas. The glTF carries baked occlusion and colour.
    if(mat.name==='gilt'||mat.name==='lacquer'){
      mat.metalness=mat.name==='gilt'?.53:.25;
      mat.roughness=mat.name==='gilt'?.42:.413;
      mat.roughnessMap=grain;
    }
    if(mat.name==='light'){
      mat.emissive=new Color('#ff982e');
      mat.emissiveIntensity=.68;
      lamps.add(mat);
    }
    if(mat.name==='glass'||mat.name==='fall'){
      mat.emissive=new Color(model==='lily'?'#48c8ae':'#1674a5');
      mat.emissiveIntensity=cascade?.8:model==='lily'?.34:.23;
      mat.roughness=.21;
    }
    if(['gilt','glass','BrushedBrass','fall'].includes(mat.name)){
      let skin=metal.get(mat);
      if(!skin){skin=polishedSurface(mat);metal.set(mat,skin);}
      obj.material=skin;
    }
  });
  for(const mat of metal.keys())mat.dispose();
  const spin=(name:string,axis:'x'|'y'|'z',value:number)=>{
    const p=parts.get(name);
    if(p)p.rotation[axis]=value;
  };
  function animate(t:number,energy:number){
    if(water)water.offset.y=(t*.55)%1;
    spin('Wheel','z',-t*.37);
    spin('Minute','z',-t*.105);
    spin('Propeller','x',t*10);
    spin('Prism','y',t*.61);
    spin('Axis','z',t*.073);
    spin('Orbit','z',-t*.131);
    if(model==='core'){spin('Axis','y',t*.4);spin('Orbit','x',t*.36)}
    for(const m of lamps)m.emissiveIntensity=.61+.11*Math.sin(4.17*t)+.045*Math.sin(7.7*t)+energy*.58;
  }
  return {box,parts,animate,dispose(){grain.dispose();water?.dispose();releaseGraph(box);}};
}
export type Sculpture=NonNullable<Awaited<ReturnType<typeof loadSculpture>>>;

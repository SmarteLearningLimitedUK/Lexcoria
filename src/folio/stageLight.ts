import { AdditiveBlending, Color, DataTexture, InstancedMesh, LinearFilter, Mesh, MeshBasicMaterial, Object3D, PlaneGeometry, Scene } from 'three/webgpu';
import type {Model} from './direction';
import type {Action} from './mechanisms';
import {unit} from './mechanisms';

/** Shared contact shadows and light in a slot, all in the camera's point units. */
export function stageLight(scene:Scene,cool:boolean,model:Model) {
  const n=64,buf=new Uint8Array(n*n*4);
  for(let i=0;i<n*n;i++){
    const r=Math.hypot((i%n-31.5)/32,(Math.floor(i/n)-31.5)/32);
    buf.set([255,255,255,Math.round(255*unit(1-r*r)**3)],i*4);
  }
  const falloff=new DataTexture(buf,n,n);
  falloff.magFilter=falloff.minFilter=LinearFilter;
  falloff.needsUpdate=true;
  const shape=new PlaneGeometry(1,1);
  const contact=new MeshBasicMaterial({transparent:true,map:falloff,color:0x170d19,opacity:.86,depthWrite:false});
  const foot=new Mesh(shape,contact),seat=new Mesh(shape,contact),rival=new Mesh(shape,contact);
  rival.visible=false;
  const wash=new Mesh(shape,new MeshBasicMaterial({map:falloff,color:cool?0x64eaff:0xffbe54,blending:AdditiveBlending,transparent:true,opacity:.28,depthWrite:false}));
  function shadow(mesh:Mesh,x:number,y:number,width:number){
    mesh.visible=width>0;mesh.position.set(x,y,-650);mesh.scale.set(width,width*.178,1);
  }
  const sparkMaterial=new MeshBasicMaterial({map:falloff,transparent:true,depthWrite:false,blending:AdditiveBlending});
  const motes=new InstancedMesh(shape,sparkMaterial,96);
  motes.frustumCulled=false;
  const pen=new Object3D();
  const colour=new Color();
  scene.add(foot,seat,rival,wash,motes);
  function place(i:number,x:number,y:number,size:number,color:number,depth:number){
    pen.position.set(x,y,depth);pen.scale.set(size,size,1);pen.updateMatrix();
    motes.setMatrixAt(i,pen.matrix);motes.setColorAt(i,colour.setHex(color));
  }
  function glow(a:Action,w:number,h:number,handX:number,handY:number,objectX:number,objectY:number){
    const {win,tap,age,t,miss,load,state}=a;
    const duel=model==='sigil'||model==='tower';
    const charge=state.charged && win>0;
    const danger=state.peril;
    const primed=state.primed&&!win&&!miss;
    // Feather the aura before the camera edge, especially behind a tall
    // character. Additive light that reaches an edge leaves a visible seam.
    wash.position.set(objectX,objectY,-701);
    const width=Math.max(0,Math.min(h*1.21,objectX*2,(w-objectX)*2));
    const height=Math.max(0,Math.min(h*1.29,objectY*2,(h-objectY)*2));
    wash.scale.set(width,height,1);
    wash.material.opacity=.26+win*.32+tap*.12+Math.sin(t*2.2)*.04;
    const hot=charge||primed?0x98fcff:cool?0x69fff9:0xffcd58;
    const cold=0xc364ff;
    const d=Math.min(h,w*.6);
    let j=0;
    for(;j<17;j++){
      const fall=(t*(.056+.00171*j)+j*.381)%1;
      const x=(j*.3189%1)*w+Math.sin(j+t*.9)*.032*w;
      place(j,x,h*fall,(1.9+.029*d)*Math.sin(fall*Math.PI)*(j%3?.7:1),j%3?hot:0xfff4ae,-510);
    }
    // Selection establishes a visible path to the mechanism, before a
    // verdict exists. An error sends the energy back along the same path.
    if(!miss && !win && (tap || load || danger || primed)) {
      const pull=state.tension??0;
      const ratio = unit(load + tap*.55);
      if (duel || model==='orrery'||model==='power'||model==='lock'||model==='arch') {
        for(let i=0;i<8;i++) {
          const f=(i/8+t*.75)%1;
          const a=t*(3+ratio*1.6)+i*2.4;
          const radius=d*(.025+.049*f);
          place(j++,handX+Math.cos(a)*radius,handY+Math.sin(a)*radius,
            d*(.038+.055*tap+.104*pull)*ratio*(1-f),hot,608);
        }
      }
      if(primed) {
        // A pair of blue charges comes together at the hero's hand as the
        // player winds up the next move. It says nothing about their answer.
        for(let side=0;side<2;side++) {
          for(let i=0;i<9;i++) {
            const angle=t*(3+pull*.75)+side*Math.PI-i*.16;
            const reach=.093*d*(1-.69*pull);
            place(j++,handX+Math.sin(angle)*reach,handY+Math.cos(angle)*.74*reach,
              d*(.071-i*.008),i===0?0xfffff6:0x2ed9ff,612);
          }
        }
      }
      if(danger){
        for(let i=0;i<8;i++) {
          const f=(i/8+t*.54)%1;
          place(j++,objectX+.12*d*Math.cos(i*3+t*5),objectY+f*.25*d,.049*d*(1-f),0xff6239,605);
        }
      }
      if(tap || pull) for(let i=0;i<8;i++) {
        const f=(i+.3)/8, bend=Math.sin(f*Math.PI);
        place(j++,handX*(1-f)+objectX*f,handY*(1-f)+objectY*f+.09*d*bend,.048*d*Math.max(tap,pull)*bend,hot,606);
      }
    }
    if(model==='galleon'||model==='span'||model==='power') {
      for(let i=0;i<12;i++){
        const f=(t*(model==='power'?1.6:.83)+i/12)%1;
        const pump=model==='power';
        const start=pump ? objectX-.11*d : model==='galleon' ? objectX-.2*d : w*(i%2?.31:.72);
        const x=start+d*f*(pump?.21:(i%2===0&&model==='span'?.19:-.34));
        const y=(pump?objectY-.24*d:.04*h)+d*Math.sin(Math.PI*f)*(.046+.014*(i%4)+.074*win);
        place(j++,x,y,(pump?load:.65)*d*.062*Math.sin(Math.PI*f),0x6ffffa,658);
      }
    }
    if(win>0||miss>0){
      const impact=miss?0xff7572:hot;
      const sx=miss?objectX:handX, sy=miss?objectY:handY;
      const tx=miss?handX:objectX, ty=miss?handY:objectY;
      const flights=charge?3:1;
      const duration=miss?.217:duel?.347:.31;
      for(let flight=0;flight<flights;flight++)for(let i=0;i<14;i++) {
        const q=unit((age-i*.007-flight*.039)/duration);
        const arc=flight===1?-.075:flight===2?.235:.13;
        const x=sx+(tx-sx)*q,y=sy+(ty-sy)*q+arc*d*Math.sin(q*Math.PI);
        const extent=(charge||duel?.149:.105)-.0068*i;
        place(j++,x,y,d*extent*Math.sin(q*Math.PI),i<3?0xffffd6:miss?cold:hot,660);
      }
      for(let i=0;i<22;i++){
        const q=unit((age-duration+.045)/(miss?.36:.54));
        const radius=q*d*(.23+(i%4)*.067)*(charge?1.4:1);
        const a=i*2.391;
        place(j++,tx+radius*Math.cos(a),ty+radius*Math.sin(a)-d*q*q*.223,
          (charge?.109:.078)*d*Math.sin(Math.PI*q),i%3?impact:0xfff5c0,659);
      }
    }
    motes.count=j;motes.instanceMatrix.needsUpdate=true;
    if(motes.instanceColor)motes.instanceColor.needsUpdate=true;
  }
  return {foot,seat,rival,shadow,glow,dispose(){
    motes.dispose();contact.dispose();shape.dispose();wash.material.dispose();sparkMaterial.dispose();falloff.dispose();
    scene.remove(foot,seat,rival,wash,motes);
  }};
}

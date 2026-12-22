import {Group, LinearMipmapLinearFilter, Mesh, MeshBasicNodeMaterial, MeshStandardMaterial, type Object3D} from 'three/webgpu';
import {float, texture} from 'three/tsl';
import {loadSculpture} from './sculpture';
import type {Champion} from './direction';

const clamp=(x:number)=>Math.max(0,Math.min(1,x));
const ease=(x:number)=>{const t=clamp(x);return t*t*(3-2*t);};
const pulse=(t:number)=>Math.sin(Math.PI*clamp(t));
const smooth=(speed:number,dt:number)=>1-Math.exp(-speed*dt);
type Pose='look'|'watch'|'brace'|'signal'|'dance'|'lift';

/** Pivots are in joint space, so moving the neck also carries the gaze, ears,
 * and brow. Body coordinates are in Blender metres, the pivot at the feet. */
export async function performer(id:Champion|'warden',signal:AbortSignal){
 const actor=await loadSculpture(id,signal);
 if(!actor||signal.aborted){actor?.dispose();return;}
 const skeleton=new Map<string,Object3D>();
 actor.box.traverse(node=>skeleton.set(node.name,node));
 const joint=(key:string)=>skeleton.get(key);
 const body=joint('Body'),chest=joint('Chest'),head=joint('Head');
 if(!body||!head||!chest){actor.dispose();return;}
 const left=joint('ArmL'),right=joint('ArmR'),tail=joint('Tail');
 const cape=joint('Cape'),needle=joint('Needle'),key=joint('Key');
 const ears=[joint('EarL'),joint('EarR')],eyes=[joint('EyeL'),joint('EyeR')];
 const wings=[joint('WingL'),joint('WingR')];
 const root=new Group();
 root.add(actor.box);
 const rest=body.position.y,torso=chest.position.y;
 const elbowL=joint('ForearmL'),elbowR=joint('ForearmR');
 const blinkScale=eyes.map(lid=>lid?.scale.y??1);
 const owl=id==='warden';
 let turn=0,tilt=0,breath=0,call=0,frown=0,flutter=0,age=0,turnTime=0;
 let prior:Pose='look';
 // Match the fist and open palm in each original victory illustration.
 const fistLeft=id==='barratt'||id==='bran';
 const ribbon=joint('Ribbon');
 let gather=0,beam=0,launch=0,cheer=0,retry=0;
 const faceMaterials=new Set<MeshStandardMaterial>();
 if(!owl){
   // Match the original painted facial lighting at every thumbnail size.
   let paint:MeshBasicNodeMaterial|undefined;
   head.traverse(mesh=>{
     if(!(mesh instanceof Mesh && mesh.material instanceof MeshStandardMaterial))return;
     const material=mesh.material;
     if(material.name!=='OriginalPaint'||!material.map)return;
     faceMaterials.add(material);
     if(!paint){
       material.map.minFilter=LinearMipmapLinearFilter;
       paint=new MeshBasicNodeMaterial({side:material.side,toneMapped:false});
       paint.colorNode=texture(material.map).bias(float(-1.21)).rgb;
     }
     mesh.material=paint;
   });
   // Preserve the fitted face proportions. Bran's jaw sits just over his
   // collar, with a little more width to balance the swept horns.
   head.scale.multiplyScalar(id==='bran'?1.117:1.085);
   if(id==='bran')head.position.y-=.068;
   for(const side of ['L','R']){
     const leg=joint('Leg'+side);
     const shin=joint('Shin'+side);
     const s=side==='L'?-1:1;
     if(leg)leg.rotation.set(0,s<0?-.27:.142,s*.137);
     if(shin)shin.rotation.z=-s*.137;
   }
 }
 function act(t:number,dt:number,action:Pose,dx=0,dy=0,fill=0){
   if(action!==prior){prior=action;age=0;}
   age+=dt;
   turnTime+=dt;
   const wind=Math.sin(t*1.91),cycle=t%6.91;
   const breathe=Math.sin(t*2.61-.5)*.026+Math.sin(t*5.22)*.004;
   const blink=(1-pulse((cycle-2.11)/.214)**2)*(1-pulse((cycle-5.82)/.192)**2);
   const nod=pulse((t%5.4-3.8)/.95);
   const twitch=pulse((t%3.3-1.15)/.25);
   const emphasis=action==='signal'||action==='dance';
   turn+=(dx*(owl?.29:.105)+(owl?.074:.04)*Math.sin(t*1.119)-turn)*smooth(5.4,dt);
   tilt+=(dy*.165+.081*nod-tilt)*smooth(7.24,dt);
   if(!owl){
     // The guide looks between the pupil and the mechanism. Keep the
     // baked three-quarter perspective in view when the head turns.
     const scan=pulse(((t+.83)%7.87-.31)/2.65)**2;
     const greet=pulse((turnTime-.14)/1.43)**2;
     const roll=id==='mochi' ? .152 : id==='barratt' ? -.187 : -.154;
     const answer=action==='dance';
     const win=answer?ease(age/.177)*(1-ease((age-.49)/.31)):0;
     const hop=answer?pulse((age-.069)/.427):0;
     gather+=((action==='watch'?1:0)-gather)*smooth(14,dt);
     beam+=((action==='signal'?1:0)-beam)*smooth(14,dt);
     launch+=((action==='lift'?1:0)-launch)*smooth(5,dt);
     cheer+=(win-cheer)*smooth(18,dt);
     retry+=((action==='brace'?1:0)-retry)*smooth(7.2,dt);
     const glance=clamp(.82*scan+gather+beam+.58*launch);
     const tip=action==='brace'?pulse((age-.05)/.71):0;
     const reach=clamp(beam+.79*launch);
     const raised=clamp(cheer+.61*greet);
     const clock=turnTime*2.5;
     const flick=Math.sin(clock*3.64-.32);
     // Transfer weight on a breath, anticipate the beam, then extend the
     // hand. Only the little hop on a correct answer lifts the feet.
     body!.position.y=rest-.014+.101*hop;
     body!.rotation.y=.035*wind+.041*glance;
     chest!.position.x=.018*wind+.042*beam-.048*gather;
     chest!.position.y=torso+breathe*.67-.042*gather-.028*tip+.02*cheer;
     chest!.rotation.set(.006+.088*gather+.055*tip-.054*reach,.047+.089*glance,
       -.043-.026*wind+.061*gather-.055*beam+(fistLeft?-.074:.073)*cheer);
     head!.rotation.set(.042+tilt*.59+(.105-.232*fill)*glance-.198*launch+.128*tip-.055*cheer,
       -.134+turn+.056*glance-.05*raised,roll+.045*wind+.071*nod+.048*tip+.04*cheer);
     for(let i=0;i<2;i++){
       const side=i?1:-1,lid=eyes[i],ear=ears[i],wing=wings[i];
       if(lid)lid.scale.y=blinkScale[i]*(.001+.999*blink);
       if(ear)ear.rotation.z=side*(.037*wind-.152*twitch-.085*cheer+.084*tip+.056*hop);
       if(wing)wing.rotation.x=(.124+.23*cheer+.146*launch)*Math.sin(5.03*t+side*.12);
     }
     // The fist at the belt rises beside the cheek for a short cheer.
     // The other hand opens toward the pupil as in the original pose.
     const leftUp=fistLeft?raised:0,rightUp=fistLeft?0:raised;
     const present=.17*glance+.12*scan-.12*retry;
     left?.rotation.set(-.178-.09*gather+.323*leftUp,.038+.112*leftUp,
       -.256-.097*rightUp-1.029*leftUp-.045*wind);
     elbowL?.rotation.set((fistLeft ? .251 : -.153)-.63*gather-.377*leftUp,.048-.33*leftUp,
       (fistLeft?1.323:.34)-.34*rightUp-2.508*leftUp+.087*leftUp*flick+.135*gather);
     right?.rotation.set(-.242-.19*gather+.089*rightUp,-.086-.17*gather,
       -.133+.04*wind+present-.266*gather+.612*reach+1.188*rightUp+.058*leftUp);
     elbowR?.rotation.set(-.479-.48*gather+.39*rightUp,-.284-.116*glance,
       .813+.104*wind+.42*gather-.056*reach+.477*rightUp-.27*leftUp+.056*rightUp*flick);
     if(tail)tail.rotation.y=.18*Math.sin(2.17*t-.6)+.095*glance-.13*hop;
     if(ribbon)ribbon.rotation.x=.06*Math.cos(clock-.71)+.14*hop;
     if(cape)cape.rotation.x=.072+.054*Math.sin(t*1.78)+.192*hop+.24*launch;
     actor.animate(t,Math.max(0,breathe)+.12*hop);
     return;
   }
   call+=((emphasis?1:0)-call)*smooth(12,dt);
   frown+=((action==='brace'?1:0)-frown)*smooth(9.31,dt);
   flutter+=((action==='dance'?1:0)-flutter)*smooth(4.72,dt);
   // Keep the talons seated in the snowy lip. A breath moves the chest,
   // while the reaction to a hit or miss can lift the whole bird.
   const bounce=.159*call*pulse(age/.423);
   breath=breathe+bounce;
   chest!.position.y=torso+breathe;
   body!.position.y=rest-.029+(action==='watch'?0:bounce+flutter*Math.abs(Math.sin(t*9.68))*.119);
   body!.rotation.y=turn*.54;
   chest!.rotation.z=wind*.029+frown*.092+flutter*Math.sin(10*t)*.146;
   chest!.rotation.x=-.023+breath*.24+frown*.27;
   head!.rotation.set(tilt-breathe*.9-.067*call,turn+.11*nod,.064*wind-.17*nod-.16*call);
   for(let i=0;i<2;i++){
     const side=i?1:-1;
     const lid=eyes[i],ear=ears[i],wing=wings[i];
     if(lid)lid.scale.y=blinkScale[i]*(.001+.999*blink)*(1-.132*frown);
     if(ear)ear.rotation.z=side*(.043*wind-.22*twitch-.087*call);
     if(wing)wing.rotation.x=(.127+.22*call)*Math.sin(5.03*t+side*.12);
   }
   if(left)left.rotation.z=-.058-.115*nod-.036*wind-.84*frown-.84*flutter;
   if(right){
     right.rotation.z=.073-.041*wind+1.12*call+.79*frown+flutter*Math.sin(11*t)*.27;
     right.rotation.x=-.221*call;
   }
   if(tail)tail.rotation.y=.175*Math.sin(t*2.17-.6)+turn*.45;
   if(cape)cape.rotation.x=.051+.069*Math.sin(t*1.78)+.164*flutter;
   if(needle)needle.rotation.z=turn*.829+.173*Math.sin(t*3)+2.79*frown;
   if(key)key.rotation.z=-Math.floor(turnTime*1.2)*.628-.628*ease((turnTime*1.2%1-.79)*5);
   actor.animate(t,call);
 }
 return {root,act,dispose(){
   root.removeFromParent();
   // The TSL face replaces the imported surface, so release the detached
   // material and its only bitmap along with the rest of the actor.
   actor.dispose();
   for(const material of faceMaterials){
     material.map?.dispose();
     const image=material.map?.image;
     if(typeof ImageBitmap!=='undefined'&&image instanceof ImageBitmap)image.close();
     material.dispose();
   }
   faceMaterials.clear();
 }};
}

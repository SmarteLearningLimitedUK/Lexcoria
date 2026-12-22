import type { Object3D } from 'three/webgpu';
import type { Model, Signals } from './direction';
import type { Sculpture } from './sculpture';

export const unit=(n:number)=>Math.max(0,Math.min(1,n));
export function smooth(value:number){const t=unit(value);return t*t*(3-2*t)}
export const bell=(value:number)=>Math.sin(Math.PI*unit(value));
export type Action={state:Signals;t:number;dt:number;age:number;load:number;progress:number;win:number;miss:number;tap:number};

/** Only set the transforms of authored pivots. Store rest poses so a retry,
 * a second attempt or a disappearing slot cannot drift across rounds. */
export function linkage(model:Model, art:Sculpture){
  const pivots=new Map<string,{part:Object3D;x:number;y:number;z:number}>();
  art.parts.forEach((part,key)=>{const {x,y,z}=part.position;pivots.set(key,{part,x,y,z})});
  const rotate=(name:string,axis:'x'|'y'|'z',value:number)=>{
    const node=pivots.get(name); if(node)node.part.rotation[axis]=value;
  };
  const shift=(name:string,axis:'x'|'y'|'z',value:number)=>{
    const node=pivots.get(name); if(node)node.part.position[axis]=node[axis]+value;
  };
  const show=(name:string,flag:boolean)=>{const node=pivots.get(name);if(node)node.part.visible=flag};
  const grow=(name:string,value:number)=>{const node=pivots.get(name);if(node)node.part.scale.y=Math.max(.012,value)};
  let turn=0,place=0,weight=0;
  return function move({state:s,t,dt,age,load,progress,win,miss,tap}:Action){
    const reward=s.tone==='reward',f=1-Math.exp(-dt*9);
    const pull=smooth(s.tension??0);
    const kick=reward?bell((age-.09)/.61)**1.8:0;
    turn+=dt*(.19+load*.58+win*5+tap*.43+pull*3.6);
    place+=(s.choice-place)*f;
    weight+=((reward?1:0)-weight)*f;
    art.animate(t,win+.21*load+tap*.32);
    switch(model){
      case 'power':
        grow('Coolant',.91-.68*load+.017*Math.sin(3*t));
        grow('Charge',.15+.68*load+.017*Math.cos(3*t)+.1*kick);
        for(let i=0;i<3;i++)show('Pipe'+i,load*3>i+.45);
        rotate('Rotor','z',-turn-Math.max(0,place)*Math.PI*2+miss*.25*Math.sin(age*24));
        break;
      case 'lock':
        rotate('Dial','z',-load*2.62-Math.max(weight,pull)*1.57+miss*.11*Math.sin(age*25));
        rotate('Key','z',-Math.max(weight,pull)*1.57);
        for(let i=0;i<3;i++){
          const a=(i+.25)*Math.PI*2/3, slide=.21*smooth(load*3-i)+.162*Math.max(weight,pull*.84);
          shift('Bolt'+i,'x',-Math.cos(a)*slide);shift('Bolt'+i,'y',-Math.sin(a)*slide);
        }
        break;
      case 'press':
        rotate('Crank','z',-turn*.57-load*1.23-Math.max(kick,pull)*1.35);
        rotate('Screw','y',turn*1.1+Math.max(kick,pull)*4.2);
        shift('Sheet','z',-.29*(1-load)+.25*weight);
        shift('Stamp','y',-.526*Math.max(kick,pull*.82)-.079*load+.022*Math.sin(t*2.1));
        break;
      case 'tower':
        rotate('Cannon','z',.033*Math.sin(t*1.975)+.19*load-.121*kick+.21*pull);
        shift('Cannon','x',-.2*kick-.21*pull);
        rotate('Power','z',turn);
        break;
      case 'coffer':
        rotate('Lid','x',-(.083+.033*Math.sin(t*1.6)+.41*load+.875*weight+.38*pull));
        shift('Letter','y',-.832+.464*load+1.207*weight+.32*pull);
        rotate('Letter','z',weight*.087*Math.sin(t*3));
        break;
      case 'balance': {
        const roll=(s.choice<0?.054*Math.sin(t*1.93):.184*(1+pull*.53)*Math.cos(place*Math.PI*.5))*(1-weight);
        rotate('Beam','z',roll);
        for(const [i,name] of ['Port','Starboard'].entries()){
          const sign=i?1:-1;shift(name,'y',sign*1.34*Math.sin(roll));shift(name,'x',sign*1.34*(Math.cos(roll)-1));
          rotate(name,'z',.047*Math.sin(t*3.145)+.167*tap*Math.cos(age*13));
        }
        break;
      }
      case 'scriptor': {
        const carriage=Math.sin(t*1.44)*.068+(load-.5)*.781*(1-weight);
        for(const arm of ['Carriage','Nib'])shift(arm,'x',carriage);
        shift('Nib','y',.293*(1-load)-.108*(tap+kick)-.19*pull);
        rotate('Nib','z',.088*Math.sin(t*1.88)+.264*miss);
        shift('FolioLeft','x',-.215*(1-load));
        shift('FolioRight','x',.215*(1-load));
        break;
      }
      case 'reliquary':
        for(let i=0;i<3;i++){
          const open=smooth(load*3-i);
          const part=pivots.get('Bloom'+i)?.part;
          if(part){
            part.scale.setScalar(.085+.915*open+.14*open*win);
            part.rotation.z=t*.219+i*2.09+open*1.567;
          }
        }
        break;
      case 'arch':
        rotate('Wreath','z',turn*.221+load*1.57);
        for(const [i,name] of ['West','East'].entries())rotate(name,'y',(i?-1:1)*(.018+load*.205+weight*1.122+pull*.51));
        break;
      case 'battlement':
        rotate('Fanion','y',.17*Math.sin(t*2.362));
        show('Mallet',load>.82 || reward);
        rotate('Mallet','z',-.081*Math.cos(t*1.76)+.621*tap+.205*load+1.18*kick+.62*pull);
        break;
      case 'steps':
        rotate('Beacon','y',turn*2);
        for(let i=0;i<6;i++)grow('Stone'+i,i<=Math.round(progress*5)?1:.001);
        break;
      case 'span':
        for(let i=0;i<9;i++){
          const done=progress*9-i;
          const underConstruction=load>0&&done>-.96&&done<=.003;
          const name='Span'+i;
          show(name,done>.003||underConstruction);
          shift(name,'y',underConstruction?.148*(1-pull)+.055*Math.sin(t*3.3):-.572*(1-smooth(done*1.73)));
          rotate(name,'x',underConstruction?-.2:0);
        }
        break;
      case 'orrery':
        rotate('Timewheel','z',-turn-pull*1.57);
        rotate('Hand','z',s.choice<0?.392*Math.sin(t*.654):place*2.0944-pull*1.57+miss*.105*Math.sin(age*23));
        for(let i=0;i<3;i++)shift('Era'+i,'z',s.choice===i?.077+.042*Math.sin(t*3):0);
        break;
      case 'forge':
        rotate('Hammer','z',.176+.16*load-.455*kick-.39*pull+.036*Math.sin(t*2.103));
        shift('Blank','y',.145*win*(1-kick));
        show('Blank',load>.01||reward);
        break;
      case 'spyglass':
        rotate('Loupe','z',.125*Math.sin(t*1.14)+.234*load+.33*pull);
        shift('Loupe','x',.19*Math.sin(t*1.43)+.133*tap);
        break;
      case 'evidence':
        for(let i=0;i<3;i++)shift('Record'+i,'z',smooth(load*3-i)*.383);
        shift('Warrant','y',-.623*(1-load)+.14*win-.2*pull);
        break;
      case 'keep':
        for(let i=0;i<3;i++)grow('Wing'+i,.49+.51*smooth(load*3-i)-.08*pull*(i===2?1:0));
        break;
      case 'codex':
        rotate('Quill','z',-.112*Math.sin(t*1.98)+.123*tap+.278*win);
        shift('Quill','x',.259*Math.sin(t*2.3)-load*.623);
        shift('Quill','y',.079*Math.abs(Math.sin(t*4))+.284*win);
        rotate('Bookmark','x',-.11*Math.sin(t*2));
        break;
      case 'galleon':
        for(const sail of ['SailA','SailB'])rotate(sail,'y',.12*Math.sin(t*1.71)+.33*weight+.28*pull);
        for(let k=0;k<4;k++){
          const q=unit(load*4-k);show('Crate'+k,q>.01);
          shift('Crate'+k,'y',.475*(1-q));rotate('Crate'+k,'z',.4*(1-q));
        }
        shift('Wake','x',.11*Math.sin(t*2.352));
        break;
      case 'sigil':rotate('Spell','y',turn+pull*1.2);break;
      case 'lily':rotate('Crown','y',turn*.38);break;
      case 'lantern':rotate('Bail','x',.121*Math.sin(t));break;
      case 'pathstar':rotate('SkyRing','z',turn*.3);break;
      case 'drifting':for(const [k,part] of ['Lime','Amber','Bay'].entries())shift(part,'y',.042*Math.sin(t*1.483+k));break;
    }
  };
}

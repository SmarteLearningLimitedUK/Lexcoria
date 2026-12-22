import { useContext, useEffect, useLayoutEffect, useMemo, useRef, useSyncExternalStore, type CSSProperties } from 'react';
import { useIsPresent } from 'motion/react';
import { useNativeAppBackgrounded } from '../platform/nativeApp';
import { GameExperienceContext } from '../components/game-ui/GameExperienceContext';
import { VisionSceneContext } from '../../variants/matharia-shell/src/ScenePerformance';
import { ORIGINAL_HEROES, originalHeroId } from '../../variants/matharia-shell/src/originalHeroes';
import StageControl, { type StageAction } from './StageControl';
import { runLength } from '../app/heroRun';
import { portrait, roleFor, sentinel, groundInset } from './cast';
import { stillFor, viewFor, type Signals } from './direction';


const motion = '(prefers-reduced-motion: reduce)';
function subscribe(notify:()=>void) {
  const query=matchMedia(motion);
  query.addEventListener('change',notify);
  return ()=>query.removeEventListener('change',notify);
}
const reduced=()=>matchMedia(motion).matches;
const clamp=(n:number)=>Math.max(0,Math.min(1,Number.isFinite(n)?n:0));
type Props={
  scene?:string;
  action?: StageAction | false;
  hero?:string;
  progress?:number;
  load?:number;
  choice?:number;
  outcome?:boolean|null;
  sequence?:number;
  paused?:boolean;
  className?:string;
  /** Preserve fitted, interactive artwork under the GPU layer. */
  transparent?:boolean;
};
function poseFor(model:string,{load,progress}:Signals) {
  switch(model){
    case 'span':return 'span-'+Math.ceil(progress*9);
    case 'keep':case 'power':case 'reliquary':return model+'-'+Math.round(load*3);
    case 'galleon':return 'galleon-'+Math.round(load*4);
    case 'pathstar':case 'streamer':return 'haven-'+model;
    default:return model;
  }
}

export default function Folio({scene,action,hero,progress=0,load=0,choice=-1,outcome,sequence,paused,className='',transparent=false}:Props){
  const experience=useContext(GameExperienceContext);
  const performance=useContext(VisionSceneContext);
  const node=useRef<HTMLDivElement>(null);
  const active=useRef<ReturnType<typeof import('./renderer').mount>|undefined>(undefined);
  const present=useIsPresent();
  const background=useNativeAppBackgrounded();
  const still=useSyncExternalStore(subscribe,reduced,()=>true);
  const id=originalHeroId(hero??experience.avatarId);
  const key=scene??experience.blueprint??'';
  const view=useMemo(()=>viewFor(key,id),[key,id]);
  const tone=outcome===undefined?performance.cue:outcome===null?'idle':outcome?'reward':'error';
  const values:Signals={pause:background||!present||performance.paused||Boolean(paused),tone,
    charged: Boolean(experience.streak && experience.streak%runLength===0 && tone==='reward'),
    primed:(experience.streak ?? 0)%runLength===runLength-1,
    peril: experience.peril,
    count:sequence??performance.sequence,progress:clamp(progress),load:clamp(load),choice};
  const signals=useRef(values);
  const draw=useRef(0);
  useLayoutEffect(()=>{
    if (!action || values.pause) draw.current=0;
    signals.current={...values, tension:draw.current};
    active.current?.sync();
  });
  useEffect(()=>{
    const target=node.current;
    if(!view||!target||still||!present)return;
    let disposed=false,started=false,retried=false,timer=0,request=0;
    // Long questions can temporarily take the whole stage. Don't leave a
    // paused canvas waiting for a first frame in a zero-height slot.
    const fits=()=>target.clientWidth>=44 && target.clientHeight>=42;
    const resize=()=>{
      if(disposed)return;
      if(!fits()){
        if(started){
          ++request;
          started=false;
          clearTimeout(timer);
          active.current?.release();
          active.current=undefined;
        }
        target.dataset.backend='poster';
        return;
      }
      if(started)return;
      started=true;
      const ticket=++request;
      void import('./renderer').then(({mount})=>{
        if(disposed||ticket!==request||!target.isConnected)return;
        if(!fits()){resize();return;}
        active.current=mount(target,view,signals,()=>{
          if(disposed||ticket!==request)return;
          if(retried){target.dataset.backend='offline';return;}
          retried=true;
          timer=window.setTimeout(()=>{
            if(disposed||ticket!==request)return;
            started=false;
            resize();
          },650);
        });
      }).catch(()=>{
        if(!disposed && ticket===request)target.dataset.backend='offline';
      });
    };
    // A changing paper can temporarily reveal an empty stage. Start only
    // after layout settles so loading a canvas cannot re-enter this observer.
    let pending=0;
    const observer=new ResizeObserver(()=>{
      if(pending||disposed||started===fits())return;
      pending=requestAnimationFrame(()=>{pending=0;resize()});
    });
    observer.observe(target);
    resize();
    return ()=>{disposed=true;clearTimeout(timer);cancelAnimationFrame(pending);observer.disconnect();active.current?.release();active.current=undefined;};
  },[view,still,present]);
  if(!view)return null;
  const playing=view.kind==='game' || key==='reading';
  const role=roleFor(key);
  const finished=playing && values.progress>=1 && tone==='reward';
  const playerSource=playing ? portrait(id,finished?'victory':role) :
    key==='victory' ? portrait(id,'victory') : ORIGINAL_HEROES[id];
  const poster=stillFor(poseFor(view.model,values)) ?? stillFor(view.model);
  const solo=view.kind!=='game'||['span','steps','battlement','galleon'].includes(view.model);
  return <div ref={node} className={'folio '+className} aria-hidden={action?undefined:true} data-folio={key} data-model={view.model} data-setting={view.kind}
    data-folio-actor={id} data-cue={tone} data-still={still} data-load={values.load} data-progress={values.progress}
    style={{'--folio-load':values.load,'--folio-progress':values.progress} as CSSProperties}>
    {transparent?null:<div className="folio-poster" data-solo={solo}>
      {(view.kind==='game'||view.kind==='greeting')&&<img src={playerSource} style={playing?{transform:'translateY('+100*groundInset(id,finished?'victory':role)+'%)'}:undefined} className="folio-guide" alt="" draggable={false}/>}
      {key==='word_class_wars'&&<img src={sentinel} className="folio-opponent" alt="" draggable={false}/>}
      {poster&&view.kind!=='greeting'&&<img src={poster} className="folio-relief" alt="" draggable={false}/>}
    </div>}
    {playing&&!still&&<>
      <div className="folio-star">
        <img src={portrait(id,role)} alt="" draggable={false}/>
        {role==='mining_ready'&&<img className="folio-contact" src={portrait(id,'mining_contact')} alt="" draggable={false}/>}
        {finished&&<img className="folio-triumph" src={playerSource} alt="" draggable={false}/>}
      </div>
      {key==='word_class_wars'&&<div className="folio-rival"><img src={sentinel} alt="" draggable={false}/></div>}
    </>}
    {action && !values.pause && <StageControl action={action} onDraw={amount=>{draw.current=amount; signals.current={...signals.current,tension:amount};}}/>}
  </div>;
}

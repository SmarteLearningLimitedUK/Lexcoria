import { useContext } from 'react';
import SceneActor from './SceneActor';
import { VisionSceneContext } from './ScenePerformance';
import goblin from '../assets/enemies/goblin-v2.png';
import rhino from '../assets/enemies/rhino-v2.png';
import zombie from '../assets/enemies/zombie-v2.png';
import sentinel from '../assets/enemies/sentinel-v2.png';
import jelly from '../assets/enemies/jelly-v2.png';
import slime from '../assets/enemies/slime-v2.png';
const enemies={goblin,rhino,zombie,sentinel,jelly,slime};
export default function SceneEnemy({identity='sentinel',className='',hit=false,source}: {
  identity?: keyof typeof enemies; className?:string; hit?:boolean; source?:string;
}) {
  const scene=useContext(VisionSceneContext);
  return <div className={`grounded-artwork native-scene-enemy ${className}`} aria-hidden="true">
    <SceneActor source={source??enemies[identity]} identity={identity} decorative activity="load" style={{translate:'0 5%'}}
      reaction={hit||scene.cue==='reward'?'hit':scene.cue==='error'?'taunt':'idle'} reactionKey={scene.sequence}/>
  </div>;
}

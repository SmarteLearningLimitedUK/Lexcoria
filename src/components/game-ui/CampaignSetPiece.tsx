import { useContext, useEffect, type CSSProperties } from 'react';
import { VisionSceneContext } from '../../../variants/matharia-shell/src/ScenePerformance';
import { asset } from '../../../variants/matharia-shell/src/assets';
import type { CampaignEncounter } from '../../games/english/englishCampaign';
import GroundedArtwork from './GroundedArtwork';
import gate from '../../assets/action/royal-scenes/forest-gate.webp';
import vault from '../../assets/action/voice-vault.webp';
import lectern from '../../assets/action/manuscript-lectern.webp';
import book from '../../assets/action/royal-scenes/writers-open-book.webp';
import verdictBalance from '../../assets/action/royal-scenes/verdict-balance.webp';
import outbox from '../../assets/english/royal-outbox.webp';
import press from '../../assets/action/sentence-surgery/royal-stitch-press.webp';
import tower from '../../assets/action/quill-tower.webp';
import { playGameContact } from '../../audio/gameAudio';
import { setGameplayTimeout, clearGameplayTimeout } from '../../platform/gameplayTimeout';
import type { SoundMaterial } from '../../../variants/matharia-shell/src/materialContact';

const sources: Partial<Record<CampaignEncounter['effect'], string>> = {
  spell: asset('props','percent_reactor_v3'), clockwork: asset('props','chrono_clock_v4'),
  press, liquid: asset('props','prop_mix_tank'), engrave: asset('props','forge_anvil_v3'),
  reveal: gate, evidence: lectern, gate, climb: asset('props','sprint_gate_v4'), book, capture: outbox,
  bridge: asset('props','ninja_bridge_v4'), barrage:tower, forge:asset('props','forge_anvil_v3'),
  build:press, vault, courier:outbox, expedition:lectern, relay:asset('props','mean_engine_v4'),
  sort:verdictBalance, balance:asset('props','ninja_bridge_v4'),
};

/** The prop performs a consequence of the English action. Real raster props
 * remain independent from the words, controls and answer controller. */
export default function CampaignSetPiece({effect,progress=0,selection}: {
  effect:CampaignEncounter['effect']; progress?:number; selection?:string;
}) {
  const performance=useContext(VisionSceneContext);
  const material:SoundMaterial=effect==='liquid'?'water':effect==='press'||effect==='clockwork'||effect==='relay'?'engine':effect==='forge'||effect==='engrave'||effect==='vault'||effect==='sort'?'metal':effect==='bridge'||effect==='balance'?'stone':effect==='courier'||effect==='evidence'||effect==='capture'||effect==='book'?'paper':'arcane';
  useEffect(()=>{
    if(performance.cue!=='reward'||performance.paused)return;
    const reduced=window.matchMedia('(prefers-reduced-motion:reduce)').matches;
    const delay=effect==='forge'||effect==='engrave'?350:130;
    const timer=setGameplayTimeout(()=>playGameContact(material),reduced?0:delay);
    return()=>clearGameplayTimeout(timer);
  },[performance.cue,performance.sequence,performance.paused,effect,material]);
  const source=sources[effect];
  if(!source)return null;
  return <div className="campaign-setpiece" data-effect={effect} data-cue={performance.cue} data-contact-material={material} data-sequence={performance.sequence} style={{'--campaign-progress':Math.max(0,Math.min(1,progress))} as CSSProperties} aria-hidden="true">
    <GroundedArtwork source={source} className="campaign-setpiece-body"/>
    {(effect==='forge'||effect==='engrave')&&<img className="campaign-working-hammer" src={asset('props','forge_hammer_v3')} alt=""/>}
    {effect==='liquid'&&<><span className="campaign-tank-fill"/><span className="campaign-liquid-stream"/></>}
    {(effect==='vault'||effect==='gate'||effect==='reveal')&&<span className="campaign-door-light"/>}
    {selection&&<span className="campaign-prop-inscription">{selection}</span>}
    {performance.cue==='reward'&&<span key={performance.sequence} className="campaign-contact-burst"/>}
  </div>;
}

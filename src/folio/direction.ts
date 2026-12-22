import type { OriginalHeroId } from '../../variants/matharia-shell/src/originalHeroes';

export type Champion=OriginalHeroId;
export const lands=['acropolis','forest','outpost','core','mountain'] as const;
export const works={
  grammar_gauntlet:'battlement',tense_trials:'orrery',punctuation_panic:'sigil',
  cohesion_connector:'power',punctuation_mastery:'press',
  inference_island:'arch',evidence_hunter:'evidence',word_meaning_woods:'reliquary',
  summit_summariser:'steps',author_intent_arena:'codex',
  clause_crusher:'span',word_class_wars:'tower',spellbound_forge:'forge',
  noun_phrase_builder:'keep',voice_switch_vault:'lock',formal_fixer:'coffer',
  trial_of_reading:'codex',trial_of_gps:'orrery',story_sequencer:'galleon',
  fact_or_fiction_forge:'balance',compare_contrast_canyon:'span',
  sentence_surgery:'scriptor',text_detective:'spyglass',
} as const;
export const grove=['lily','lantern','pond','streamer','drifting','pathstar'] as const;
export type Game=keyof typeof works;
export type Model=typeof works[Game] | typeof lands[number] | typeof grove[number] | Champion | 'warden'|'causeway';
export interface View {
  kind:'game'|'island'|'greeting'|'grove';
  scene:string;
  model:Model;
  hero:Champion;
}
export interface Signals {
  pause:boolean;
  tone:'idle'|'reward'|'error';
  count:number;
  /** Measured only from judged moves in this adventure. */
  charged?:boolean;
  primed?:boolean;
  /** Pointer travel transmitted to the authored joint, never to scoring. */
  tension?: number;
  peril?:boolean;
  /** Visual states are public actions and previously earned progress, never the key. */
  progress:number;
  load:number;
  choice:number;
}

const models=import.meta.glob<string>('./models/{acropolis,forest,outpost,core,mountain,barratt,bran,mochi,vex,warden,lily,lantern,pond,streamer,drifting,pathstar,causeway,arch,balance,battlement,codex,coffer,evidence,forge,galleon,keep,lock,orrery,power,press,reliquary,scriptor,sigil,span,spyglass,steps,tower}.glb',{eager:true,query:'?url',import:'default'});
const stills=import.meta.glob<string>('./stills/*.webp',{eager:true,query:'?url',import:'default'});
export const modelFor=(name:Model)=>models['./models/'+name+'.glb'];
export const stillFor=(name?:string)=>name&&stills['./stills/'+name+'.webp'];
export function viewFor(scene:string,hero:Champion):View|undefined{
  if (Object.hasOwn(works,scene))return {kind:'game',scene,hero,model:works[scene as Game]};
  if (scene==='greeting'||scene==='victory'||scene==='reading')return {kind:'greeting',scene,model:hero,hero};
  const land=lands.find(v=>v===scene);
  if(land)return {kind:'island',scene,model:land,hero};
  const calm=grove.find(v=>v===scene);
  if(calm)return {kind:'grove',scene,model:calm,hero};
}

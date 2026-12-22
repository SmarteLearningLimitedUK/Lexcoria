import type { VisionCharacterProps } from '../../../variants/matharia-shell/src/SceneTypes';

export type CampaignEncounter = {
  chapter: 'The Broken Dispatch' | 'The Lost Chronicle' | 'The Wordcraft Expedition' | 'The Archive Trials';
  mechanic: string; goal: string; story: string; success: string; failure: string;
  activity: NonNullable<VisionCharacterProps['activity']>;
  effect: 'masonry' | 'spell' | 'clockwork' | 'press' | 'liquid' | 'engrave' | 'reveal' | 'evidence' | 'gate' | 'climb' | 'book' | 'capture' | 'bridge' | 'barrage' | 'forge' | 'build' | 'vault' | 'courier' | 'expedition' | 'relay' | 'sort' | 'balance';
};
type Encounter = Omit<CampaignEncounter, 'chapter' | 'failure'>;
const gps = 'The Broken Dispatch', reading = 'The Lost Chronicle', craft = 'The Wordcraft Expedition', trials = 'The Archive Trials';
const chapter = (name: CampaignEncounter['chapter'], entries: Record<string, Encounter>): Record<string, CampaignEncounter> =>
  Object.fromEntries(Object.entries(entries).map(([key,value]) => [key,{...value,chapter:name,failure:'The mechanism holds. Change your plan and try again.'}]));

/** One connected adventure. Question wording and answer judgement stay in the
 * existing English controllers; the story describes what the player changes. */
export const ENGLISH_CAMPAIGN: Readonly<Record<string, CampaignEncounter>> = {
  ...chapter(gps, {
    grammar_gauntlet: { mechanic:'Hammer, remove and fit word bricks',goal:'Repair the courtyard wall.',story:'The Monster Minds have scrambled the courtyard wall. Repair its word bricks so the dispatch team can reach the archive.',success:'The wall is sound. The dispatch team can pass.',activity:'forge',effect:'masonry' },
    punctuation_panic: { mechanic:'Inscribe a spell and break phantom shields',goal:'Break the phantom’s punctuation shields.',story:'A punctuation phantom blocks the dispatch route. Restore the sentence marks to charge your spell and break its shields.',success:'The restored spell breaks another phantom shield.',activity:'cast',effect:'spell' },
    tense_trials: { mechanic:'Route verb gears through past, present and future',goal:'Restart the clockwork relay.',story:'The clockwork relay is sending events to the wrong time. Fit each verb gear to the right time line and power the route.',success:'Another time line locks into place. The relay turns.',activity:'load',effect:'clockwork' },
    sentence_surgery: { mechanic:'Diagnose, reconstruct and operate the manuscript press',goal:'Repair the manuscript press.',story:'The royal press is printing broken sentences. Find each fault, reconstruct the sentence and run the repaired press.',success:'The press releases a restored dispatch.',activity:'forge',effect:'press' },
    cohesion_connector: { mechanic:'Connect meaning ports and route liquid power',goal:'Reconnect the archive’s power supply.',story:'The archive pumps have lost their connections. Link each sentence to its meaning so power can flow between the machines.',success:'The matched channels carry power to the next machine.',activity:'load',effect:'liquid' },
    punctuation_mastery: { mechanic:'Engrave punctuation into the royal seals',goal:'Restore the dispatch seals.',story:'The dispatches need their punctuation seals restored. Fit each mark and strike the engraving bench to seal the message.',success:'The seal is engraved. Another dispatch is ready.',activity:'forge',effect:'engrave' },
  }),
  ...chapter(reading, {
    inference_island: { mechanic:'Discover a deduction and pin supporting evidence',goal:'Reveal the hidden route.',story:'The dispatch leads to a missing chronicle. Read its clues, make a deduction and support it with evidence to reveal the route.',success:'Your evidence reveals the next part of the route.',activity:'load',effect:'reveal' },
    evidence_hunter: { mechanic:'Pin source lines and seal the evidence',goal:'Recover the chronicle’s evidence seals.',story:'The chronicle has lost its evidence seals. Pin the lines in the passage that support each clue to recover its seal.',success:'The supporting evidence restores a chronicle seal.',activity:'load',effect:'evidence' },
    word_meaning_woods: { mechanic:'Pair contextual meanings to unlock a woodland gate',goal:'Open the woodland word gate.',story:'The woodland gate responds to meaning. Use the passage to match each word to its meaning and light the gate’s runes.',success:'A meaning rune lights. The woodland gate begins to open.',activity:'cast',effect:'gate' },
    summit_summariser: { mechanic:'Pack essential ideas, then climb to the next camp',goal:'Carry the chronicle to the summit.',story:'Only the essential ideas will fit in your expedition pack. Choose the main points and climb towards the summit beacon.',success:'The essential ideas carry your expedition to the next ledge.',activity:'run',effect:'climb' },
    author_intent_arena: { mechanic:'Compare wording on facing pages and support your explanation',goal:'Explain the writer’s choices.',story:'Open the chronicle in the writer’s study. Try a different word or compare sections, then use the original passage to explain the writer’s choice.',success:'Your evidence explains the writer’s choice.',activity:'load',effect:'book' },
    text_detective: { mechanic:'Retrieve details and assemble an evidence case',goal:'Solve the missing chronicle case.',story:'The archive’s witness statements contain the missing details. Search the text, retrieve the clues and complete the evidence case.',success:'Another verified detail is secured in your evidence case.',activity:'load',effect:'capture' },
  }),
  ...chapter(craft, {
    clause_crusher: { mechanic:'Select clause stones and build a crossing',goal:'Rebuild the expedition’s bridge.',story:'The route to Wordcraft Stronghold is broken. Select the requested clauses to build real bridge spans and lead your hero across.',success:'Another span is restored. Your hero advances.',activity:'load',effect:'bridge' },
    word_class_wars: { mechanic:'Load all word-class towers and fire a barrage',goal:'Defend the stronghold’s word towers.',story:'Sentinels are advancing on the stronghold. Load the words into their correct towers and fire a coordinated barrage.',success:'The loaded towers repel another sentinel wave.',activity:'cast',effect:'barrage' },
    spellbound_forge: { mechanic:'Hear a dispatch, produce the word and strike the anvil',goal:'Forge the stronghold’s missing words.',story:'The stronghold’s word plates are missing. Listen to each dispatch, produce the spelling and forge a new plate on the anvil.',success:'A correctly spelled word plate is forged.',activity:'forge',effect:'forge' },
    noun_phrase_builder: { mechanic:'Assemble descriptive components into a working blueprint',goal:'Complete the expedition blueprints.',story:'The expedition blueprints have lost their precise descriptions. Build noun phrases that identify each part clearly.',success:'The completed description restores another blueprint.',activity:'load',effect:'build' },
    voice_switch_vault: { mechanic:'Rearrange sentence mechanisms and turn the vault',goal:'Unlock the stronghold vault.',story:'The chronicle’s final pages are locked inside the voice vault. Rebuild each sentence without changing its meaning or tense to turn the locks.',success:'The sentence mechanism turns another vault lock.',activity:'load',effect:'vault' },
    formal_fixer: { mechanic:'Replace a phrase, seal a letter and dispatch the courier',goal:'Send the recovered chronicle home.',story:'The recovered chronicle needs a royal dispatch. Replace informal phrases, seal each letter and send the courier to the archive.',success:'The courier carries a restored letter towards the archive.',activity:'load',effect:'courier' },
  }),
  ...chapter(trials, {
    trial_of_reading: { mechanic:'Explore passages and secure the archive’s reading seals',goal:'Complete the archive’s reading trial.',story:'The chronicle is home. Explore the archive passages and use their evidence to secure the reading seals.',success:'The reading trial is complete. Your expedition is recorded.',activity:'load',effect:'expedition' },
    trial_of_gps: { mechanic:'Restore language and spelling seals in a final expedition',goal:'Complete the archive’s language trial.',story:'The archive’s final language seals test the skills you used on the journey. Restore the grammar, punctuation and spelling dispatches.',success:'The language seals are restored. The archive is secure.',activity:'forge',effect:'expedition' },
    story_sequencer: { mechanic:'Move event cargo into order and launch the relay',goal:'Restore the chronicle’s event relay.',story:'The chronicle’s events have arrived out of order. Load them into the correct sequence to launch the story relay.',success:'The ordered events send the story relay forward.',activity:'load',effect:'relay' },
    fact_or_fiction_forge: { mechanic:'Sort claims and verify the archive’s records',goal:'Verify the archive records.',story:'False certainty has crept into the archive records. Separate fact from opinion and verify which claims the passage supports.',success:'A verified record is stamped into the archive.',activity:'forge',effect:'sort' },
    compare_contrast_canyon: { mechanic:'Link evidence across two sides of a canyon',goal:'Reconnect the two chronicle routes.',story:'Two accounts describe different sides of the expedition. Compare their evidence to reconnect the routes across the canyon.',success:'The evidence connects another part of the two routes.',activity:'load',effect:'balance' },
  }),
};
export const campaignFor = (key?: string) => key ? ENGLISH_CAMPAIGN[key] : undefined;

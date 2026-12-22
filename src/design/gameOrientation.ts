export type GameOrientation = 'portrait' | 'landscape' | 'adaptive';
export const GAME_ORIENTATIONS: Record<string, { preferred: GameOrientation; reason: string }> = {
  grammar_gauntlet: { preferred: 'portrait', reason: 'Manuscript, word repair and four choices form a vertical workbench.' },
  tense_trials: { preferred: 'landscape', reason: 'Two matching columns need horizontal separation.' },
  punctuation_panic: { preferred: 'adaptive', reason: 'Short punctuation slots support either orientation.' },
  sentence_surgery: { preferred: 'portrait', reason: 'Sentence clues and the software keyboard need a tall writing surface.' },
  cohesion_connector: { preferred: 'landscape', reason: 'Referents, story gaps and connecting runes benefit from width.' },
  punctuation_mastery: { preferred: 'adaptive', reason: 'A sentence and punctuation chip bank can reflow without changing the task.' },
  inference_island: { preferred: 'portrait', reason: 'Reading and evidence explanations benefit from a tall text surface.' },
  evidence_hunter: { preferred: 'portrait', reason: 'Selectable passage evidence uses paginated reading.' },
  word_meaning_woods: { preferred: 'adaptive', reason: 'Six matching runes support a two- or three-column board.' },
  summit_summariser: { preferred: 'portrait', reason: 'A reading passage, essential facts and climbing progression form a vertical sequence.' },
  author_intent_arena: { preferred: 'portrait', reason: 'Language effects and supporting reading need readable text width.' },
  text_detective: { preferred: 'portrait', reason: 'Passage retrieval and four options fit a vertical reading desk.' },
  clause_crusher: { preferred: 'landscape', reason: 'Bridge spans and clause stones need a wide construction area.' },
  word_class_wars: { preferred: 'landscape', reason: 'Sorting lanes and token classes need width.' },
  spellbound_forge: { preferred: 'portrait', reason: 'Dictation and the software keyboard need a tall writing area.' },
  noun_phrase_builder: { preferred: 'landscape', reason: 'Modifier order is clearest as a horizontal phrase.' },
  voice_switch_vault: { preferred: 'landscape', reason: 'Source and transformed phrases need a wide ordered track.' },
  formal_fixer: { preferred: 'portrait', reason: 'Letter repair reads naturally as a tall document.' },
  trial_of_reading: { preferred: 'portrait', reason: 'Reading and written evidence responses need a tall paper surface.' },
  trial_of_gps: { preferred: 'portrait', reason: 'Written responses and dictated spelling need keyboard clearance.' },
  story_sequencer: { preferred: 'landscape', reason: 'A four-event timeline benefits from horizontal ordering.' },
  fact_or_fiction_forge: { preferred: 'landscape', reason: 'Statement text and two judgement columns need width.' },
  compare_contrast_canyon: { preferred: 'portrait', reason: 'Reading and comparison explanations need a clear text surface.' },
};

export const getGameOrientation = (blueprint?: string) => GAME_ORIENTATIONS[blueprint ?? ''] ?? { preferred: 'adaptive' as const, reason: 'Layout adapts to the available space.' };

import type { VarietyMode } from './varietyMissions';

export const VARIETY_INSTRUCTIONS: Record<VarietyMode, { title: string; summary: string; bullets: string[] }> = {
  surgery: { title: 'Sentence Surgery', summary: 'Write the repair; restore the royal archive.', bullets: [
    'Read the instruction and use all four scrambled clues to write the complete sentence.',
    'Check capitals, spaces and punctuation, then press Repair sentence. Green is correct; the model repair appears after a mistake.',
    'Revision opens the full curriculum practice. Adventure returns to this writing game.',
  ] },
  circuit: { title: 'Cohesion Connector', summary: 'Complete the story links, then turn the power crank.', bullets: [
    'Put one linking rune in each gap. Read the opening sentence to check what each pronoun refers to.',
    'Rotate the blue wheel clockwise to send power. Clicking alone does not turn it. Keyboard: press Right Arrow eight times.',
    'In landscape, each placement opens the next gap. Use Next story gap to revisit a link before powering the circuit.',
  ] },
  runes: { title: 'Word Meaning Woods', summary: 'Rub away enchanted fog and recover contextual meaning pairs.', bullets: [
    'Open the story whenever you need it. Rub across several parts of a rune to uncover it; one click does not reveal it.',
    'Match a word rune with its meaning in that story. A mismatch costs a heart. Recover all three pairs, then Claim runes.',
    'Keyboard: focus a covered rune and press Space or Enter four times. Discovered runes can be selected with Enter.',
  ] },
  summit: { title: 'Summit Summariser', summary: 'Pack the main events and climb to the next camp.', bullets: [
    'Read the story and pack exactly two main events. Minor details do not belong in the summary.',
    'Swipe upward on the climbing control to attempt the ascent. Keyboard: focus it and press Up Arrow. Clicking alone does not climb.',
    'Green facts show the model summary; a mistake costs a heart. Remove a packed fact to change your selection before climbing.',
  ] },
};

export const VARIETY_BLUEPRINT_MODES: Record<string, VarietyMode> = {
  sentence_surgery: 'surgery', cohesion_connector: 'circuit', word_meaning_woods: 'runes', summit_summariser: 'summit',
};

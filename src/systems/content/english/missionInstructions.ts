import type { VarietyMode } from './varietyMissions';

export const VARIETY_INSTRUCTIONS: Record<VarietyMode, { title: string; summary: string; bullets: string[] }> = {
  surgery: { title: 'Sentence Surgery', summary: 'Repair the sentence and run the manuscript press.', bullets: [
    'Choose what the sentence needs, then select Confirm diagnosis.',
    'Drag the four tiles into order, or tap a tile and then its slot. Check the capital letter and punctuation.',
    'Select Run press to check your repair. Apply the same rule to a new sentence later in the run.',
  ] },
  circuit: { title: 'Cohesion Connector', summary: 'Complete the story links, then turn the power crank.', bullets: [
    'Put one linking rune in each gap. Read the opening sentence to check what each pronoun refers to.',
    'Rotate the blue wheel clockwise to send power. Clicking alone does not turn it. Keyboard: press Right Arrow eight times.',
    'In landscape, each placement opens the next gap. Use Next story gap to revisit a link before powering the circuit.',
  ] },
  runes: { title: 'Word Meaning Woods', summary: 'Rub away enchanted fog and recover contextual meaning pairs.', bullets: [
    'Open the story whenever you need it. Rub across a rune to uncover its text. Uncover as many as you need.',
    'Tap a word and its meaning to check the pair. A mismatch costs a heart. Recover all three pairs, then select Claim runes.',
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

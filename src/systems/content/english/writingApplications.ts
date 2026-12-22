type Application = { purpose: string; model: string };
export const WORD_APPLICATIONS: Record<string, Application> = {
  because: { purpose: 'Write a message to your team explaining why the bridge is closed. Use “because” to give a reason.', model: 'The bridge is closed because the storm damaged it.' },
  dangerous: { purpose: 'Write a warning for visitors about the broken path. Use “dangerous” and explain the risk.', model: 'The path is dangerous because the stones are loose.' },
  permission: { purpose: 'Write a polite request to your teacher about visiting the archive. Use “permission”.', model: 'Please may I have permission to visit the archive?' },
  decision: { purpose: 'Write a short report telling your team which route you chose. Use “decision” and give a reason.', model: 'We made the decision to use the lower path because the upper path was flooded.' },
  disappear: { purpose: 'Write a sentence for a story about boats in fog. Use “disappear” so its meaning is clear.', model: 'We watched the boats disappear into the thick fog.' },
  separate: { purpose: 'Write an instruction for sorting damaged maps and dry maps. Use “separate”.', model: 'Keep the damaged maps in a separate box.' },
};

export function wordApplication(word: string, model: string): Application {
  return WORD_APPLICATIONS[word.toLowerCase()] ?? {
    purpose: `Write a short message or story sentence using “${word}”. Give enough detail to make the word’s meaning clear.`,
    model: model.startsWith('The word to practise is ') ? '' : model,
  };
}

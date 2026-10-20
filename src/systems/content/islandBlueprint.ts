import type { GameRuleSet } from '../../gameMeta';
import { VARIETY_BLUEPRINT_MODES, VARIETY_INSTRUCTIONS } from './english/missionInstructions';

export const getBlueprintRuleSet = (blueprintKey?: string | null): GameRuleSet | null => {
  const mode = VARIETY_BLUEPRINT_MODES[blueprintKey ?? ''];
  return mode ? { ...VARIETY_INSTRUCTIONS[mode], literalInstructions: true } : null;
};


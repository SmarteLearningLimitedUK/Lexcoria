import { shuffle } from '../../../utils/questionShuffle';
import type { AssessmentQuestion } from './assessment';

export function selectRepairQuestions(original: AssessmentQuestion[], pool: AssessmentQuestion[], breakdown: Record<string, { earned: number; total: number }>, count = 3): AssessmentQuestion[] {
  const seen = new Set(original.map(question => question.id));
  const seenText = new Set(original.map(question => question.question.trim().toLowerCase().replace(/\s+/g, ' ')));
  const domains = Object.entries(breakdown).filter(([, value]) => value.total > 0 && value.earned < value.total)
    .sort((first, second) => first[1].earned / first[1].total - second[1].earned / second[1].total)
    .map(([domain]) => domain);
  const candidates = shuffle(pool.filter(question => question.type === 'mcq' && !seen.has(question.id) && !seenText.has(question.question.trim().toLowerCase().replace(/\s+/g, ' ')) && domains.includes(question.domain)));
  const selected: AssessmentQuestion[] = [];
  for (const domain of domains) {
    const question = candidates.find(candidate => candidate.domain === domain);
    if (question) selected.push(question);
    if (selected.length >= count) return selected;
  }
  return [...selected, ...candidates.filter(question => !selected.some(item => item.id === question.id))].slice(0, count);
}

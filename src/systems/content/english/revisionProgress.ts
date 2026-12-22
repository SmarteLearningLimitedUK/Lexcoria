type TopicProgress = { attempts: number; correct: number };
const STORAGE_KEY = 'lexcoria-english-revision-v1';
export function readRevisionProgress(): Record<string, TopicProgress> {
  try {
    const parsed = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};
    return Object.fromEntries(Object.entries(parsed).filter(([, value]) => {
      const entry = value as TopicProgress;
      return entry && Number.isFinite(entry.attempts) && Number.isFinite(entry.correct)
        && entry.attempts >= entry.correct && entry.correct >= 0;
    })) as Record<string, TopicProgress>;
  } catch { return {}; }
}
export function recordRevisionAttempt(domain: string, correct: boolean) {
  const progress = readRevisionProgress();
  const previous = progress[domain] ?? { attempts: 0, correct: 0 };
  progress[domain] = { attempts: previous.attempts + 1, correct: previous.correct + Number(correct) };
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(progress)); } catch {}
}

type SentenceSegmenter = {
  segment: (text: string) => Iterable<{ segment: string }>;
};

export function splitPassageSentences(text: string): string[] {
  if (!text.trim()) return [];
  const Segmenter = (Intl as typeof Intl & {
    Segmenter?: new (locale: string, options: { granularity: 'sentence' }) => SentenceSegmenter;
  }).Segmenter;
  if (!Segmenter) return [text.trim()];
  return Array.from(new Segmenter('en-GB', { granularity: 'sentence' }).segment(text), item => item.segment.trim()).filter(Boolean);
}

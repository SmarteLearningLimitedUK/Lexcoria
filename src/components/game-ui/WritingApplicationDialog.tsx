import { useState } from 'react';
import AnswerReviewDialog from './AnswerReviewDialog';
import { containsPassageQuote } from '../../utils/exactPassageQuote';

type Props = { title: string; purpose: string; model: string; targetWord: string; onClose: () => void };
const CRITERIA = [
  'I used the spelling word in my sentence.',
  'The words make sense for the reader.',
  'The sentences are complete and their tenses fit together.',
  'I checked capital letters, punctuation and spelling.',
];

export default function WritingApplicationDialog({ title, purpose, model, targetWord, onClose }: Props) {
  const [draft, setDraft] = useState('');
  const [showModel, setShowModel] = useState(false);
  return <AnswerReviewDialog title={title} onClose={onClose}>
    <p>{purpose}</p>
    <p>This is ungraded practice. Your game score and first marks stay unchanged. This draft is not saved when you close it.</p>
    <label className="revision-answer-label">Your writing
      <textarea aria-label="Your application writing" className="revision-written-input" rows={4} maxLength={600} autoCorrect="off" spellCheck={false}
        value={draft} onChange={event => setDraft(event.target.value)} />
    </label>
    {draft.trim() ? <p role="status">{containsPassageQuote(draft, targetWord)
      ? 'The target word is present. This does not tell us whether you used it correctly.'
      : 'Check that you included the target word. This is not a mark.'}</p> : null}
    <button type="button" className="sats-answer-btn" disabled={!draft.trim()} onClick={() => setShowModel(value => !value)}>
      {showModel ? 'Hide review' : model ? 'Compare with an example' : 'Review your writing'}
    </button>
    {showModel ? <div>{model ? <p>One possible answer: {model}</p> : <p>There is no model sentence for this word. Use the checklist with an adult or teacher.</p>}<p>Your writing can be different and still be valid. Ask an adult or teacher to check meaning and suitability.</p></div> : null}
    <fieldset><legend>Review with an adult or teacher</legend>{CRITERIA.map(criterion => <label key={criterion} style={{ display: 'flex', gap: 8, alignItems: 'center', minHeight: 48 }}>
      <input type="checkbox" />{criterion}
    </label>)}</fieldset>
  </AnswerReviewDialog>;
}

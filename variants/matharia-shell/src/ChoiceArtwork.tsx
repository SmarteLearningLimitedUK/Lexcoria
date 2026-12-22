import ArtworkFrame from './ArtworkFrame';
/** The original iOS sapphire key. Answer controllers own selection/feedback. */
export default function ChoiceArtwork({ fit = 'height' }: { fit?: 'height' | 'contain' }) {
  return <span className="native-choice-art" aria-hidden="true"><ArtworkFrame name="buttons/scale_key_v4" corner={.105} fit={fit}/></span>;
}

import Folio from '../folio/Folio';
import { ArrowRight } from 'lucide-react';
import crest from '../assets/production/lexcoria-crest.webp';
import welcomeScene from '../assets/production/royal-archive-landscape.webp';
import welcomePortrait from '../assets/production/royal-archive-portrait.webp';
import ArtworkFrame from '../../variants/matharia-shell/src/ArtworkFrame';
import './welcome-screen.css';

type WelcomeScreenProps = { playerName: string; avatarId?: string; onStart: () => void };

export default function WelcomeScreen({ playerName, avatarId, onStart }: WelcomeScreenProps) {
  const name = playerName.trim();
  return <section className="lexcoria-welcome" aria-labelledby="lexcoria-welcome-title">
    <picture className="lexcoria-welcome-scene" aria-hidden="true">
      <source media="(min-width: 700px), (min-width: 560px) and (orientation: landscape)" srcSet={welcomeScene} />
      <img src={welcomePortrait} alt="" fetchPriority="high" draggable={false} />
    </picture>
    <div className="lexcoria-welcome-content">
      <h1 id="lexcoria-welcome-title"><img className="lexcoria-welcome-badge" src={crest} alt="SATs Legends Lexcoria" width={1753} height={897} /></h1>
      <div className="lexcoria-welcome-character" aria-hidden="true"><Folio scene="greeting" hero={avatarId} /></div>
      <p className="lexcoria-welcome-copy">{name ? `Welcome back, ${name}. Your next challenge awaits.` : <><span className="lexcoria-welcome-wide-copy">Explore reading, grammar, punctuation and spelling. Become an English legend.</span><span className="lexcoria-welcome-phone-copy">Your English adventure begins.</span></>}</p>
      <button type="button" aria-label="Start" onClick={onStart} className="matharia-artwork-control ui-button-primary lexcoria-welcome-cta"><ArtworkFrame name="buttons/paper_gold_v3" corner={.1} fit="height" />{name ? 'Continue adventure' : 'Start adventure'}<ArrowRight aria-hidden="true" /></button>
    </div>
  </section>;
}

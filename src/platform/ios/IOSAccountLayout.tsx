import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import IOSAccountBadge from './IOSAccountBadge';

export default function IOSAccountLayout({ title, children, variant = 'account', showParentResources = false, canReturnToAdventure = false }: {
  title: string;
  children: ReactNode;
  variant?: 'account' | 'learners';
  showParentResources?: boolean;
  canReturnToAdventure?: boolean;
}) {
  return <main className="ios-account" data-account-variant={variant}>
    <header className="ios-account-brand"><Link className="ios-account-logo" to="/account" aria-label="Lexcoria parent account"><IOSAccountBadge /></Link><p>Lexcoria · English adventure</p>{canReturnToAdventure && <Link className="ios-account-return" to="/map">Back to adventure</Link>}</header>
    <section className="ios-account-content" aria-labelledby="ios-account-title">
      <h1 id="ios-account-title">{title}</h1>
      {children}
      {showParentResources && <nav className="ios-account-links" aria-label="Parent resources">
        <a href="https://satslegends.com/privacy" target="_blank" rel="noopener noreferrer">Privacy policy</a>
        <a href="https://satslegends.com/support" target="_blank" rel="noopener noreferrer">Family support</a>
      </nav>}
    </section>
  </main>;
}

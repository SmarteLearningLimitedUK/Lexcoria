import React from 'react';
import './wellbeing-layout.css';
import './grove.css';

interface WellbeingShellProps {
  title: string;
  subtitle?: string;
  type?: string;
  progress?: number;
  onExit: () => void;
  children: React.ReactNode;
}

const WellbeingShell: React.FC<WellbeingShellProps> = ({ children, title, subtitle, type, progress }) => (
  <div className="wellbeing-shell" data-calm-game={title}>
    <div className="wellbeing-panel" data-gameplay-content-viewport="true">
      <header className="wellbeing-heading"><h1>{title}</h1>{subtitle ? <p role="status">{subtitle}</p> : null}{progress !== undefined ? <progress aria-label={`${title} progress`} max={100} value={Math.min(100, Math.max(0, progress))} /> : null}<span className="sr-only">{type}</span></header>
      <div className="wellbeing-scene">
        {children}
      </div>
    </div>
  </div>
);

export default WellbeingShell;

import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, HashRouter } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import App from './App.tsx';
import EnglishAccessGate from './app/EnglishAccessGate.tsx';
import '@fontsource-variable/fredoka';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import './index.css';
import './english-theme.css';
import './legends-gameplay.css';
import './adventure-gameplay.css';
import './design/legend-theme.css';
import './design/lexcoria-shell.css';
import './design/manuscript-adventure.css';
import './design/action-adventures.css';
import './design/scene-composition.css';
import './design/matharia-typography.css';
import './design/variety-missions.css';
import './design/matharia-inspired.css';

const Router = import.meta.env.VITE_SITE_EMBED === 'true' ? HashRouter : BrowserRouter;

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Router><MotionConfig reducedMotion="user"><EnglishAccessGate><App /></EnglishAccessGate></MotionConfig></Router>
  </StrictMode>,
);

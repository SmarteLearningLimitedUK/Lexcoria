import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import App from './App.tsx';
import IOSAppRoot from './platform/ios/IOSAppRoot';
import { initializeNativeApp } from './platform/nativeApp';
import { initializeSafeViewport } from './platform/useSafeViewport';
import '@fontsource-variable/fredoka';
import '@fontsource/baloo-2/latin-600.css';
import '@fontsource/baloo-2/latin-700.css';
import '@fontsource/baloo-2/latin-800.css';
import './index.css';
import './english-theme.css';
import './legends-gameplay.css';
import './adventure-gameplay.css';
import './design/production-tokens.css';
import './design/english-game-layout.css';
import './design/manuscript-adventure.css';
import './design/action-adventures.css';
import './design/scene-composition.css';
import './design/matharia-typography.css';
import './design/variety-missions.css';
import './design/production-surfaces.css';
import './design/compact-layout.css';
import './design/reading-missions.css';
import './design/live-setpieces.css';
import './design/royal-scene-art.css';
import './design/playfield-motion.css';
import './design/campaign-performance.css';
import './platform/native-app.css';
import '../variants/matharia-shell/src/presentation';
import './folio/folio.css';
import './folio/panels.css';
import './folio/legibility.css';

initializeSafeViewport();
void initializeNativeApp().catch(error => console.error('Lexcoria native initialization failed', error));

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter><MotionConfig reducedMotion="user"><IOSAppRoot><App /></IOSAppRoot></MotionConfig></BrowserRouter>
  </StrictMode>,
);

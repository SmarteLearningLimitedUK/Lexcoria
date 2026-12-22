import { Component, Suspense, lazy, type ReactNode } from 'react';
import { Route, Routes } from 'react-router-dom';
import EnglishAccessGate from '../../app/EnglishAccessGate';
import IOSAccountLayout from './IOSAccountLayout';

const IOSParentAccount = lazy(() => import('./IOSParentAccount'));

class IOSAppBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  declare props: Readonly<{ children: ReactNode }>;
  state = { failed: false };
  static getDerivedStateFromError() { return { failed: true }; }
  render() {
    if (!this.state.failed) return this.props.children;
    return <IOSAccountLayout title="Let’s reopen your adventure"><p>Lexcoria had trouble opening this screen.</p><button type="button" onClick={() => window.location.assign('/')}>Return to start</button></IOSAccountLayout>;
  }
}

export default function IOSAppRoot({ children }: { children: ReactNode }) {
  return <IOSAppBoundary><Suspense fallback={<IOSAccountLayout title="Opening Lexcoria…"><p role="status">Please wait.</p></IOSAccountLayout>}>
    <Routes>
      <Route path="/account/*" element={<IOSParentAccount />} />
      <Route path="*" element={<EnglishAccessGate>{children}</EnglishAccessGate>} />
    </Routes>
  </Suspense></IOSAppBoundary>;
}

import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '../../app/accountClient';
import { isNativeAppBackgrounded, NATIVE_ACCOUNT_REFRESH_EVENT, NATIVE_APP_STATE_EVENT } from '../nativeApp';
import IOSAccountLayout from './IOSAccountLayout';
import { CHARACTER_AVATARS, DEFAULT_AVATAR_ID } from '../../assets/characters';
import { ARTWORK_FRAMES } from '../../assets/characters/artworkFrames';
import { accountReturnUrl } from './nativeAuthReturn';

type Learner = { id: string; nickname: string };
type Account = { loading: boolean; session: Session | null; learners: Learner[]; access: boolean; error: string };
const emptyAccount: Account = { loading: false, session: null, learners: [], access: false, error: '' };
const learnerHero = CHARACTER_AVATARS.find(avatar => avatar.id === DEFAULT_AVATAR_ID) ?? CHARACTER_AVATARS[0];
const learnerHeroFrame = ARTWORK_FRAMES[learnerHero.id as keyof typeof ARTWORK_FRAMES];

export default function IOSParentAccount() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const mode = pathname === '/account/signup' ? 'signup' : pathname === '/account/forgot-password' ? 'forgot' : pathname === '/account/login' ? 'login' : 'family';
  const [account, setAccount] = useState<Account>({ ...emptyAccount, loading: Boolean(supabase) });
  const [reload, setReload] = useState(0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const [parentSettingsOpen, setParentSettingsOpen] = useState(false);
  const [verifiedParentId, setVerifiedParentId] = useState<string | null>(null);
  const [confirmDeletion, setConfirmDeletion] = useState(false);
  const actionInFlight = useRef(false);
  const verificationAttempt = useRef(0);

  const lockParentSettings = useCallback(() => {
    verificationAttempt.current++;
    setParentSettingsOpen(false);
    setVerifiedParentId(null);
    setConfirmDeletion(false);
  }, []);

  useEffect(() => { setError(''); setMessage(''); lockParentSettings(); }, [pathname, lockParentSettings]);

  useEffect(() => {
    const lockWhenInactive = () => {
      if (isNativeAppBackgrounded()) lockParentSettings();
    };
    window.addEventListener(NATIVE_APP_STATE_EVENT, lockWhenInactive);
    return () => window.removeEventListener(NATIVE_APP_STATE_EVENT, lockWhenInactive);
  }, [lockParentSettings]);

  useEffect(() => {
    if (!supabase) return;
    let alive = true;
    setAccount(previous => ({ ...previous, loading: true, error: '' }));
    const load = async () => {
      try {
        const result = await supabase.auth.getSession();
        if (result.error) throw result.error;
        const session = result.data.session;
        if (!session) { if (alive) setAccount(emptyAccount); return; }
        const [profiles, access] = await Promise.all([
          supabase.from('child_profiles').select('id,nickname').order('created_at'),
          supabase.rpc('has_game_access', { product: 'english' }),
        ]);
        if (profiles.error || access.error) throw new Error('Unable to load your family account. Please try again.');
        if (alive) setAccount({ loading: false, session, learners: profiles.data, access: access.data === true, error: '' });
      } catch {
        if (alive) setAccount(previous => ({ ...previous, loading: false, error: 'Unable to load your family account. Please try again.' }));
      }
    };
    void load();
    const refresh = () => setReload(previous => previous + 1);
    const { data: { subscription } } = supabase.auth.onAuthStateChange(event => {
      if (event === 'SIGNED_OUT') lockParentSettings();
      if (event === 'SIGNED_IN' || event === 'SIGNED_OUT') refresh();
    });
    window.addEventListener(NATIVE_ACCOUNT_REFRESH_EVENT, refresh);
    return () => { alive = false; subscription.unsubscribe(); window.removeEventListener(NATIVE_ACCOUNT_REFRESH_EVENT, refresh); };
  }, [reload, lockParentSettings]);

  async function action(task: () => Promise<void>) {
    if (actionInFlight.current) return;
    actionInFlight.current = true;
    setBusy(true); setError(''); setMessage('');
    try { await task(); }
    catch (caught) { setError(caught instanceof Error ? caught.message : 'Please try again.'); }
    finally { actionInFlight.current = false; setBusy(false); }
  }

  async function sendParentResetEmail(email: string) {
    if (!supabase) return;
    const result = await supabase.auth.resetPasswordForEmail(email, { redirectTo: accountReturnUrl('/reset-password') });
    if (result.error) throw new Error('Unable to send the reset email. Please try again.');
    setMessage('If an account exists for this email, a reset link is on its way. Set your password on the website, then return here to sign in.');
  }

  async function verifyParent(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const client = supabase;
    const parent = account.session?.user;
    if (!client || !parent?.email || isNativeAppBackgrounded()) return;
    const { id, email } = parent;
    const form = event.currentTarget;
    const password = String(new FormData(form).get('password') || '');
    const attempt = verificationAttempt.current;
    form.reset();
    await action(async () => {
      const result = await client.auth.signInWithPassword({ email, password });
      if (attempt !== verificationAttempt.current || isNativeAppBackgrounded()) return;
      if (result.error || result.data.user?.id !== id) throw new Error('Unable to verify the parent password. Try again or request a reset.');
      setVerifiedParentId(id);
    });
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!supabase) return;
    const form = event.currentTarget;
    const values = new FormData(form);
    const email = String(values.get('email') || '').trim();
    const password = String(values.get('password') || '');
    await action(async () => {
      if (mode === 'forgot') {
        await sendParentResetEmail(email);
        form.reset();
      } else if (mode === 'signup') {
        const result = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: accountReturnUrl('/auth/callback') } });
        if (result.error) throw new Error('Unable to create your parent account. Please try again.');
        form.reset();
        if (result.data.session) navigate('/account', { replace: true });
        else setMessage('Check your email to confirm your parent account, then return here to sign in.');
      } else {
        const result = await supabase.auth.signInWithPassword({ email, password });
        if (result.error) throw new Error('Unable to sign in. Check your email and password and confirm your email address if you have just signed up.');
        form.reset();
        navigate('/account', { replace: true });
      }
    });
  }

  if (!supabase) return <IOSAccountLayout title="Parent accounts are being connected" showParentResources><p>Your family account is not available in this build yet.</p><nav className="ios-account-links"><Link to="/">Back to Lexcoria</Link></nav></IOSAccountLayout>;
  if (account.loading) return <IOSAccountLayout title="Opening your account…"><p role="status">Loading your learners and English progress.</p></IOSAccountLayout>;
  if (account.error) return <IOSAccountLayout title="Let’s reconnect"><p role="alert">{account.error}</p><button type="button" onClick={() => setReload(previous => previous + 1)}>Try again</button></IOSAccountLayout>;

  if (!account.session) return <IOSAccountLayout title={mode === 'signup' ? 'Create a parent account' : mode === 'forgot' ? 'Reset your password' : 'Welcome back'} showParentResources>
    <p>Use your SATs Legends parent account. Lexcoria uses your English access and learner profiles.</p>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <form key={mode} onSubmit={submit}>
      <label>Parent email address<input name="email" type="email" autoComplete="email" required maxLength={254} disabled={busy} /></label>
      {mode !== 'forgot' && <label>Password<input name="password" type="password" autoComplete={mode === 'signup' ? 'new-password' : 'current-password'} required minLength={mode === 'signup' ? 10 : 1} maxLength={128} disabled={busy} /></label>}
      {mode === 'signup' && <label className="ios-parent-confirmation"><input type="checkbox" required disabled={busy} />I am the child’s parent or guardian and I am creating my own account.</label>}
      <button type="submit" disabled={busy}>{busy ? 'Please wait…' : mode === 'forgot' ? 'Send reset email' : mode === 'signup' ? 'Create account' : 'Sign in'}</button>
    </form>
    <nav className="ios-account-links" aria-label="Parent account">
      {(mode === 'signup' || mode === 'forgot') && <Link to="/account/login">Sign in</Link>}
      {mode !== 'signup' && <Link to="/account/signup">Create parent account</Link>}
      {mode !== 'forgot' && <Link to="/account/forgot-password">Forgot password?</Link>}
    </nav>
  </IOSAccountLayout>;

  const parent = account.session.user;
  const parentEmail = parent.email;
  const canManageParent = parentSettingsOpen && parent.id === verifiedParentId;
  const selectedLearner = sessionStorage.getItem(`legends-child:${parent.id}`);
  const canReturnToAdventure = account.access && account.learners.some(learner => learner.id === selectedLearner);
  return <IOSAccountLayout canReturnToAdventure={canReturnToAdventure} title="Who’s playing?" variant="learners" showParentResources={canManageParent}>
    <p>Your learners and saved English progress are shared with your SATs Legends account.</p>
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    {account.access ?
      <div className="ios-learner-list">{account.learners.map(learner => <button key={learner.id} type="button" disabled={busy} onClick={() => {
        sessionStorage.setItem(`legends-child:${parent.id}`, learner.id);
        navigate('/', { replace: true });
      }}><span className="ios-learner-hero" aria-hidden="true"><svg viewBox={`${learnerHeroFrame.left} ${learnerHeroFrame.top} ${learnerHeroFrame.width} ${learnerHeroFrame.height}`} focusable="false"><image href={learnerHero.image} width={learnerHeroFrame.sourceWidth} height={learnerHeroFrame.sourceHeight} /></svg></span><span className="ios-learner-name"><small>English adventure</small><strong>{learner.nickname}</strong><span>Continue →</span></span></button>)}</div>
    : <><p>English access is needed to begin. An existing English or combined subscription works with Lexcoria.</p><button type="button" disabled={busy} onClick={() => setReload(previous => previous + 1)}>Check access again</button></>}
    {!parentSettingsOpen && <div className="ios-account-links"><button type="button" disabled={busy} onClick={() => {
      setError('');
      setMessage('');
      setParentSettingsOpen(true);
    }}>Parent settings</button></div>}
    {parentSettingsOpen && !canManageParent && <form onSubmit={verifyParent}>
      <p>Enter your parent account password to manage your family account.</p>
      <label>Parent password<input name="password" type="password" autoComplete="current-password" required maxLength={128} disabled={busy} /></label>
      <button type="submit" disabled={busy}>{busy ? 'Please wait…' : 'Verify parent password'}</button>
      {parentEmail && <button type="button" disabled={busy} onClick={() => void action(() => sendParentResetEmail(parentEmail))}>Send password reset email</button>}
      <button type="button" onClick={lockParentSettings}>Cancel</button>
    </form>}
    {canManageParent && <section aria-label="Parent settings" className="ios-account-links">
      <p>{parentEmail}</p>
      {account.access && <form onSubmit={event => {
        event.preventDefault();
        const form = event.currentTarget;
        const nickname = String(new FormData(form).get('nickname') || '').trim();
        if (!nickname) return;
        void action(async () => {
          const result = await supabase.rpc('create_child_profile', { child_nickname: nickname });
          if (result.error) throw new Error('Unable to create this learner. Please try again.');
          form.reset(); setReload(previous => previous + 1);
        });
      }}><label>Learner nickname<input name="nickname" required maxLength={24} autoComplete="off" disabled={busy} /></label><button type="submit" disabled={busy}>Add learner</button></form>}
      {confirmDeletion ? <><p>Send an account deletion request for support to review? This does not immediately delete your account or cancel a subscription.</p><div className="ios-account-links"><button type="button" disabled={busy} onClick={() => void action(async () => {
        const result = await supabase.rpc('request_account_deletion');
        if (result.error) throw new Error('Unable to send your request. Please try again.');
        setConfirmDeletion(false); setMessage('Your account deletion request has been sent for review. Manage subscription renewal separately.');
      })}>Send deletion request</button><button type="button" disabled={busy} onClick={() => setConfirmDeletion(false)}>Keep my account</button></div></> : <button type="button" disabled={busy} onClick={() => setConfirmDeletion(true)}>Request account deletion</button>}
      <button type="button" disabled={busy} onClick={() => void action(async () => {
        const result = await supabase.auth.signOut();
        if (result.error) throw new Error('Unable to sign out. Please try again.');
        sessionStorage.removeItem(`legends-child:${parent.id}`);
        navigate('/account/login', { replace: true });
      })}>Sign out</button>
      <button type="button" disabled={busy} onClick={lockParentSettings}>Close parent settings</button>
    </section>}
  </IOSAccountLayout>;
}

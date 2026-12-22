import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { GameScreenShell, PrimaryActionButton, ScrollScreenShell } from '../layout/ScreenPrimitives';
import { GAME_AUDIO_STORAGE_KEY, GAME_HUD_MUSIC_EVENT, GAME_HUD_MUSIC_SYNC_EVENT, GAME_HUD_MUTE_EVENT, GAME_HUD_MUTE_SYNC_EVENT, GAME_MUSIC_STORAGE_KEY } from '../gameHudEvents';
import { IS_IOS_APP } from '../platform/nativeApp';
import ArtworkFrame from '../../variants/matharia-shell/src/ArtworkFrame';
import './settings-screen.css';

export default function SettingsScreen({ onBack }: { onBack: () => void }) {
  const [muted, setMuted] = useState(() => localStorage.getItem(GAME_AUDIO_STORAGE_KEY) === 'true');
  const [music, setMusic] = useState(() => localStorage.getItem(GAME_MUSIC_STORAGE_KEY) === 'true');
  const [reducedMotion, setReducedMotion] = useState(() => matchMedia('(prefers-reduced-motion: reduce)').matches);
  useEffect(() => {
    const syncMute = (event: Event) => setMuted((event as CustomEvent<{ muted: boolean }>).detail.muted);
    const syncMusic = (event: Event) => setMusic((event as CustomEvent<{ enabled: boolean }>).detail.enabled);
    const media = matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(media.matches);
    window.addEventListener(GAME_HUD_MUTE_SYNC_EVENT, syncMute);
    window.addEventListener(GAME_HUD_MUSIC_SYNC_EVENT, syncMusic);
    media.addEventListener('change', syncMotion);
    return () => {
      window.removeEventListener(GAME_HUD_MUTE_SYNC_EVENT, syncMute);
      window.removeEventListener(GAME_HUD_MUSIC_SYNC_EVENT, syncMusic);
      media.removeEventListener('change', syncMotion);
    };
  }, []);
  return <GameScreenShell className="fantasy-settings-screen h-full min-h-0 overflow-hidden">
    <ScrollScreenShell className="fantasy-settings-scroll h-full w-full overflow-y-auto">
      <section className="fantasy-settings-panel fantasy-settings-controls matharia-artwork-control">
        <ArtworkFrame name="frames/glacier_panel_v3" corner={.12} />
        <h1>Settings</h1>
        <button type="button" className="fantasy-settings-action matharia-artwork-control" data-button-skin="none" aria-pressed={!muted} onClick={() => {
          const next = !muted;
          setMuted(next);
          window.dispatchEvent(new CustomEvent(GAME_HUD_MUTE_EVENT, { detail: { muted: next } }));
        }}>
          <ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height" />
          Sound: {muted ? 'off' : 'on'}
        </button>
        <button type="button" className="fantasy-settings-action matharia-artwork-control" data-button-skin="none" aria-pressed={music} onClick={() => {
          const next = !music;
          setMusic(next);
          window.dispatchEvent(new CustomEvent(GAME_HUD_MUSIC_EVENT, { detail: { enabled: next } }));
        }}>
          <ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height" />
          Music: {music ? 'on' : 'off'}
        </button>
        <p>Reduced motion: {reducedMotion ? 'on' : 'off'}. Lexcoria follows your device’s accessibility setting.</p>
        {IS_IOS_APP ? <Link className="fantasy-settings-action matharia-artwork-control" to="/account">
          <ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height" />
          Parent account
        </Link> : null}
        <PrimaryActionButton onClick={onBack} className="fantasy-settings-action">Back to map</PrimaryActionButton>
      </section>
    </ScrollScreenShell>
  </GameScreenShell>;
}

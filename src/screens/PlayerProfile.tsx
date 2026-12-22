import React from 'react';
import { Link } from 'react-router-dom';
import { AVATARS } from '../constants';
import { PlayerData } from '../types';
import Folio from '../folio/Folio';
import ArtworkFrame from '../../variants/matharia-shell/src/ArtworkFrame';
import AssetIcon from '../components/AssetIcon';
import { ACHIEVEMENT_CATALOG } from '../systems/progression/achievementCatalog';
import { GameScreenShell, PrimaryActionButton, ScrollScreenShell } from '../layout/ScreenPrimitives';

interface PlayerProfileProps {
  player: PlayerData;
  onBack: () => void;
}

const PlayerProfile: React.FC<PlayerProfileProps> = ({ player, onBack }) => {
  const avatar = AVATARS.find((entry) => entry.id === player.avatarId) ?? AVATARS[0];
  const earnedIds = new Set([...(player.achievementState?.earned ?? []), ...(player.achievements ?? [])]);
  const achievements = ACHIEVEMENT_CATALOG.filter((entry) => earnedIds.has(entry.id)).slice(0, 12);
  const stats = [
    { label: 'Experience', value: `${player.xp.toLocaleString()} XP` },
    { label: 'Adventure level', value: player.level },
    { label: 'Brainpower tokens', value: player.stats?.totalStars ?? 0 },
    { label: 'Achievements', value: achievements.length },
  ];

  return (
    <GameScreenShell className="lexcoria-profile relative h-full min-h-0 overflow-hidden">
      <ScrollScreenShell className="relative z-10 h-full w-full overflow-y-auto px-4 py-5 md:px-8">
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 pb-[calc(env(safe-area-inset-bottom)+5rem)]">
          <header className="lexcoria-profile-hero">
            <div className="folio-profile-portrait"><Folio scene="greeting" hero={avatar.id}/></div>
            <div className="min-w-0">
              <div className="lexcoria-profile-label">Player summary</div>
              <h1 className="lexcoria-profile-heading">{player.playerName.trim() || 'Explorer'}</h1>
              <p className="lexcoria-profile-copy">{avatar.name} · {avatar.rarity} hero</p>
              <p className="lexcoria-profile-copy">Every challenge builds your brainpower.</p>
            </div>
          </header>
          <section className="lexcoria-profile-stats" aria-label="Your adventure stats">
            {stats.map((stat) => (
              <div className="lexcoria-profile-stat" key={stat.label}>
                <span className="lexcoria-profile-label">{stat.label}</span>
                <strong>{stat.value}</strong>
              </div>
            ))}
          </section>
          <section aria-labelledby="lexcoria-profile-achievements">
            <h2 id="lexcoria-profile-achievements" className="mb-3 text-2xl font-bold text-white">Your achievements</h2>
            <div className="lexcoria-profile-achievements">
              {achievements.length ? achievements.map((achievement) => (
                <article className="lexcoria-profile-achievement" key={achievement.id}>
                  <AssetIcon name="star" className="mt-1 h-6 w-6 shrink-0" />
                  <div>
                    <h3>{achievement.name}</h3>
                    <p className="lexcoria-profile-copy">{achievement.description}</p>
                  </div>
                </article>
              )) : (
                <p className="lexcoria-profile-copy rounded-xl border border-cyan-100/20 bg-slate-950/60 p-4">
                  Your first badge is waiting. Explore an island and complete a challenge.
                </p>
              )}
            </div>
          </section>
          <div className="folio-profile-links">
          <PrimaryActionButton onClick={onBack} className="mx-auto rounded-xl px-8 py-3 text-base">
            Back to map
          </PrimaryActionButton>
          <Link to="/settings" className="matharia-artwork-control ui-button-secondary mx-auto flex min-h-12 items-center justify-center px-8 py-3"><ArtworkFrame name="buttons/scale_key_v4" corner={.1} fit="height" />Settings</Link>
          </div>
        </div>
      </ScrollScreenShell>
    </GameScreenShell>
  );
};

export default PlayerProfile;

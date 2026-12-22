import Folio from '../folio/Folio';
import { useEffect } from 'react';
import { AVATARS } from '../constants';
import { triggerHaptic } from '../haptics';
import avatarSelectBackground from '../assets/maps/backgroundsforgames/charselect.jpg';
import chooseBanner from '../assets/characters/chooseheroes.png';
import { PrimaryActionButton } from '../layout/ScreenPrimitives';
import { AdventureHero } from '../../variants/matharia-shell/src/ResultArtwork';
import heroPlinth from '../../variants/matharia-shell/assets/png/props/prop_hero_plinth@2x.png';
import './avatar-select.css';

interface AvatarSelectProps {
  selectedId: string;
  onSelect: (id: string) => void;
  draftName: string;
  onDraftNameChange: (value: string) => void;
  onConfirm: () => void;
}

export default function AvatarSelect({ selectedId, onSelect, draftName, onDraftNameChange, onConfirm }: AvatarSelectProps) {
  const selectedIndex = Math.max(0, AVATARS.findIndex(avatar => avatar.id === selectedId));
  const selectedAvatar = AVATARS[selectedIndex];

  useEffect(() => {
    if (!AVATARS.some(avatar => avatar.id === selectedId)) onSelect(AVATARS[0].id);
  }, [onSelect, selectedId]);

  const changeHero = (offset: number) => {
    const avatar = AVATARS[(selectedIndex + offset + AVATARS.length) % AVATARS.length];
    triggerHaptic('selection');
    onSelect(avatar.id);
  };

  const confirm = () => {
    triggerHaptic('success');
    onConfirm();
  };

  return (
    <section className="avatar-select-screen lexcoria-hero-select" aria-label="Choose your hero">
      <img src={avatarSelectBackground} alt="" aria-hidden="true" className="lexcoria-hero-select-backdrop" draggable={false} />
      <form className="lexcoria-hero-select-layout" onSubmit={event => { event.preventDefault(); confirm(); }}>
        <svg role="img" aria-label="Choose your hero" className="lexcoria-hero-select-banner" viewBox="171 308 724 224" focusable="false">
          <image href={chooseBanner} width="1024" height="1024" />
        </svg>
        <label className="lexcoria-hero-select-label">
          <span>What should we call you, adventurer?</span>
          <input value={draftName} onChange={event => onDraftNameChange(event.target.value.slice(0, 18))}
            placeholder="Explorer" aria-label="Your adventurer name" autoComplete="nickname" maxLength={18} />
        </label>
        <div className="lexcoria-hero-select-stage">
          <button type="button" className="lexcoria-hero-select-arrow" data-button-skin="none" aria-label="Previous hero" onClick={() => changeHero(-1)}>
            <span aria-hidden="true" className="avatar-hero-arrow-glyph avatar-hero-arrow-glyph-left" />
          </button>
          <div className="lexcoria-hero-select-figure">
            <div className="lexcoria-hero-select-art"><Folio scene="greeting" hero={selectedAvatar.id} /></div>
            <img src={heroPlinth} alt="" aria-hidden="true" className="lexcoria-hero-select-plinth" draggable={false} />
          </div>
          <button type="button" className="lexcoria-hero-select-arrow" data-button-skin="none" aria-label="Next hero" onClick={() => changeHero(1)}>
            <span aria-hidden="true" className="avatar-hero-arrow-glyph avatar-hero-arrow-glyph-right" />
          </button>
        </div>
        <p className="lexcoria-hero-select-name" aria-live="polite">{selectedAvatar.name}</p>
        <PrimaryActionButton type="submit" className="lexcoria-hero-select-confirm">Begin adventure</PrimaryActionButton>
      </form>
    </section>
  );
}


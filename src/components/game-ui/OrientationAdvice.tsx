import { getGameOrientation } from '../../design/gameOrientation';

export default function OrientationAdvice() {
  const preference = getGameOrientation(document.documentElement.dataset.activeGame);
  return <p className="legend-orientation-advice">
    {preference.preferred === 'adaptive' ? 'This game adapts to portrait and landscape.' : `This game prefers ${preference.preferred}. You can rotate your device without restarting the game.`}
    {' '}If rotation is unavailable or locked, the layout adapts to your current screen.
  </p>;
}

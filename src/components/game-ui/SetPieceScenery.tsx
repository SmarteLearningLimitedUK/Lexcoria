import type { ReactNode } from 'react';
import type { ArenaBounds } from './useArenaPlacement';

export default function SetPieceScenery({ arena, children }: { arena: ArenaBounds; children: ReactNode }) {
  if (!arena.height) return null;
  return <div className="setpiece-scenery" style={{ top: arena.top, height: arena.height, left:arena.left??0,width:arena.width }}>
    {children}
  </div>;
}

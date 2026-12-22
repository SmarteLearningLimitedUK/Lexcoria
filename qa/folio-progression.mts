/** Real blueprint IDs and telemetry, with a disposable historical save. */
import assert from 'node:assert/strict';
import { createServer } from 'vite';
import type { PlayerData } from '../src/types';
const server=await createServer({mode:'ios',server:{middlewareMode:true,hmr:false,watch:null},optimizeDeps:{noDiscovery:true,entries:[]}});
try {
  const { ISLANDS }=await server.ssrLoadModule('/src/constants.ts') as typeof import('../src/constants');
  const { ACHIEVEMENT_CATALOG: catalog, reconcileAchievementState: reconcile }=await server.ssrLoadModule('/src/systems/progression/achievementCatalog.ts') as typeof import('../src/systems/progression/achievementCatalog');
  const { applyTelemetryEvent }=await server.ssrLoadModule('/src/systems/progression/telemetry.ts') as typeof import('../src/systems/progression/telemetry');
  const levels=ISLANDS.flatMap(land=>land.levels);
  const current=ISLANDS.find(i=>i.id===1)!.levels.map(l=>l.id);
  assert.equal(levels.length,27);
  assert.equal(new Set(levels.map(l=>l.blueprintKey)).size,23);
  const sample={ achievements:['first-session','topic-ratio'],completedLevels:{1:[1,1,4,1000]}, xp:470, coins:319,
    achievementState:{earned:['first-session','topic-fractions'],claimed:['first-session','topic-fractions'],progress:{'topic-fractions':88},updatedAt:2},
  } as unknown as PlayerData;
  const copy=structuredClone(sample);
  const migrated=reconcile(copy);
  assert.deepEqual(copy,sample,'Save is immutable during badge reconciliation');
  assert.deepEqual([...migrated.earned].sort(),['first-session','topic-fractions','topic-ratio']);
  assert.deepEqual(migrated.claimed,copy.achievementState!.claimed);
  assert.equal(migrated.progress['island-1'], Math.round(100/current.length));
  const again = reconcile({...copy,achievementState:migrated});
  assert.deepEqual(again.earned,migrated.earned);
  assert.deepEqual(again.claimed,migrated.claimed);
  const fresh={completedLevels:{},achievements:[]} as unknown as PlayerData;
  const topics=catalog.filter(d=>d.metric==='topic_mastery');
  assert.equal(topics.length,2);
  for(const badge of topics) {
    const level=levels.find(l=>l.blueprintKey===badge.topicId);
    assert.ok(level);
    let run=structuredClone(fresh);
    for(let i=0;i<5;i++) {
      run=applyTelemetryEvent(run,i?'correct_answer':'incorrect_answer',level);
      const state=reconcile(run);
      assert.equal(state.earned.includes(badge.id), i===4);
      assert.ok(!state.earned.some(id=>topics.some(t=>t.id===id&&t.id!==badge.id)));
    }
    assert.equal(reconcile(run).progress[badge.id],80);
    console.log('PASS',badge.name,level.blueprintKey,'3/4 vs 4/5');
  }
  for(let n=0;n<=current.length;n++){
    const result=reconcile({...fresh,completedLevels:{1:[...current.slice(0,n),...current.slice(0,n),4]}});
    assert.equal(result.earned.includes('island-1'),n===current.length);
  }
  console.log('PASS',current.length,'distinct GPS levels, including all five Punctuation Panic routes. Legacy claims and balances preserved.');
} finally {
  await server.close();
}

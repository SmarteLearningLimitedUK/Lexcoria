import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const baselinePath = 'qa/fixtures/visual-protected-baseline.json';
const walk = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap(entry => entry.isDirectory() ? walk(join(directory, entry.name)) : [join(directory, entry.name).replaceAll('\\', '/')]);
const protectedFiles = [...walk('src/systems/content'), ...walk('src/games'), ...walk('src/audio'),
  'src/constants.ts', 'src/types.ts', 'src/gameMeta.ts', 'src/utils/questionShuffle.ts',
  'src/app/gameplaySessionContract.ts', 'src/app/useGameplaySession.ts', 'src/app/testingFlags.ts', 'src/platform/gameplayTimeout.ts',
  ...walk('src/systems').filter(path => /progress|score|timer|reward/i.test(path)),
].filter(path => /\.(ts|tsx|json)$/.test(path) && existsSync(path));
const snapshot = Object.fromEntries([...new Set(protectedFiles)].sort().map(path => [path, createHash('sha256').update(readFileSync(path)).digest('hex')]));
if (process.argv.includes('--record')) {
  assert.ok(!existsSync(baselinePath), 'Baseline already exists; never silently replace protected evidence');
  writeFileSync(baselinePath, JSON.stringify({ recordedAt: new Date().toISOString(), policy: 'Byte-exact educational banks, game engines, generation, marking, scoring, timers, audio and progression source. Visual shell and assets are outside this protected set.', files: snapshot }, null, 2) + '\n');
  console.log(`BASELINE recorded: ${Object.keys(snapshot).length} protected files`);
} else {
  const baseline = JSON.parse(readFileSync(baselinePath, 'utf8')) as { files: Record<string, string> };
  const differences = [...new Set([...Object.keys(baseline.files), ...Object.keys(snapshot)])].filter(path => baseline.files[path] !== snapshot[path]);
  assert.deepEqual(differences, [], 'Protected educational or gameplay source changed');
  console.log(`PASS ${Object.keys(snapshot).length} protected files unchanged byte-for-byte`);
}

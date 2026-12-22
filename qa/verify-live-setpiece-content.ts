import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import ts from 'typescript';

const baseline = 'qa-artifacts/live-setpieces/protected-baseline.json';
const walk = (directory: string): string[] => readdirSync(directory, { withFileTypes: true }).flatMap(entry => {
  const path = join(directory, entry.name).replaceAll('\\', '/');
  return entry.isDirectory() ? walk(path) : [path];
});
const allowedPresentation = new Set([
  'src/games/english/VarietyMissionGame.tsx',
  'src/games/english/VarietyMissionBoards.tsx',
]);
const files = new Set([
  ...walk('src/systems/content'), ...walk('src/games'), ...walk('src/audio'),
  ...walk('src/systems').filter(path => /progress|score|timer|reward/i.test(path)),
  'src/constants.ts', 'src/types.ts', 'src/gameMeta.ts', 'src/utils/questionShuffle.ts',
  'src/app/gameplaySessionContract.ts', 'src/app/useGameplaySession.ts', 'src/app/testingFlags.ts',
  'src/platform/gameplayTimeout.ts', 'src/design/gameOrientation.ts',
]);
const snapshot = Object.fromEntries([...files].sort().filter(path => /\.(tsx?|json)$/.test(path)).map(path => {
  const source = readFileSync(path, 'utf8');
  let protectedSource = source;
  if (allowedPresentation.has(path)) {
    const tree = ts.createSourceFile(path, source, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
    const logic: string[] = [];
    function walkLogic(node: ts.Node, insideMarkup = false) {
      if (ts.isImportDeclaration(node) || ts.isJsxText(node)) return;
      if (ts.isJsxAttribute(node)) {
        if (/^(on[A-Z]|disabled$|value$|maxLength$|spellCheck$|autoCorrect$|autoComplete$)/.test(node.name.getText())) logic.push(node.getText());
        return;
      }
      if (ts.isJsxSpreadAttribute(node)) { logic.push(node.getText()); return; }
      const markup = insideMarkup || ts.isJsxElement(node) || ts.isJsxSelfClosingElement(node) || ts.isJsxFragment(node);
      if (!markup && node.getChildCount() === 0) logic.push(node.getText());
      ts.forEachChild(node, child => walkLogic(child, markup));
    }
    walkLogic(tree);
    protectedSource = JSON.stringify(logic);
  }
  return [path, createHash('sha256').update(protectedSource).digest('hex')];
}));
if (process.argv.includes('--record')) {
  assert.ok(!existsSync(baseline), 'Refusing to overwrite the before baseline');
  mkdirSync(dirname(baseline), { recursive: true });
  writeFileSync(baseline, JSON.stringify(snapshot, null, 2));
} else {
  assert.deepEqual(snapshot, JSON.parse(readFileSync(baseline, 'utf8')), 'Protected content, rules or binding changed');
}
console.log(`${process.argv.includes('--record') ? 'Recorded' : 'Verified'} ${Object.keys(snapshot).length} protected files`);

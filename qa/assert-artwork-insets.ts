import type { Page } from 'playwright';

export async function artworkInsetIssues(page: Page) {
  return page.evaluate(() => {
    const issues: string[] = [];
    const selectors = [
      '.game-screen-layout button:has(> :is(.native-choice-art, .artwork-frame))',
      '.mission-diagnosis-board > p',
      '.mission-circuit-node > p',
      '.mission-opening',
      '.word-class-drop-zone > strong',
      '.english-phantom-heading > span',
      '.english-phantom-caption',
    ];
    for (const element of document.querySelectorAll<HTMLElement>(selectors.join(', '))) {
      const rect = element.getBoundingClientRect();
      if (rect.width < 1 || rect.height < 1 || getComputedStyle(element).visibility !== 'visible') continue;
      const framed = element instanceof HTMLButtonElement;
      const towerNameplate = element.matches('.word-class-drop-zone > strong');
      const panel = element.closest('.mission-diagnosis-board, .mission-circuit-node, .word-class-drop-zone, .english-phantom-details');
      const bounds = (framed ? element : panel ?? element).getBoundingClientRect();
      const viewport = element.closest('.english-punctuation-playfield')?.getBoundingClientRect();
      // Leave clearance inside the rendered trim, which occupies part of the control bounds.
      const minInline = towerNameplate ? 2 : framed ? 9 : 6;
      const minBlock = towerNameplate ? 0 : framed ? 4 : 3;
      const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const text = node.textContent?.trim();
        const parent = node.parentElement;
        if (!text || !parent || parent.closest('.sr-only, [aria-hidden="true"]')) continue;
        if (parent.getBoundingClientRect().width <= 1 || getComputedStyle(parent).visibility !== 'visible') continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const line of range.getClientRects()) {
          if (line.width < 1 || line.height < 1) continue;
          if (viewport && (line.top < viewport.top - 1 || line.bottom > viewport.bottom + 1)) {
            issues.push(`${text.slice(0, 65)} escapes the punctuation playfield`);
            break;
          }
          const inline = Math.min(line.left - bounds.left, bounds.right - line.right);
          const block = Math.min(line.top - bounds.top, bounds.bottom - line.bottom);
          if (inline < minInline - 1 || block < minBlock - 1) {
            issues.push(`${text.slice(0, 65)} crowds its ${framed ? 'artwork' : 'panel'} (${inline.toFixed(1)} inline, ${block.toFixed(1)} block)`);
            break;
          }
        }
      }
    }
    return [...new Set(issues)];
  });
}

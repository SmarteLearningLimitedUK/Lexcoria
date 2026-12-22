import type { Page } from 'playwright';

export async function missionTextLayoutIssues(page: Page): Promise<string[]> {
  return page.evaluate(() => {
    const issues: string[] = [];
    const regions = document.querySelectorAll<HTMLElement>('.variety-game-layout .game-question-card, .variety-main > [data-workbench], .variety-actions');
    for (const region of regions) {
      const boundary = region.getBoundingClientRect();
      const textBoxes: { node: Node; label: string; bounds: DOMRect }[] = [];
      const walker = document.createTreeWalker(region, NodeFilter.SHOW_TEXT);
      while (walker.nextNode()) {
        const node = walker.currentNode;
        const parent = node.parentElement;
        if (!parent || !node.textContent?.trim() || parent.closest('.reading-book-overlay, .mission-drag-ghost')) continue;
        const style = getComputedStyle(parent);
        if (Number.parseFloat(style.fontSize) === 0 || style.visibility === 'hidden') continue;
        const range = document.createRange();
        range.selectNodeContents(node);
        for (const bounds of range.getClientRects()) {
          if (bounds.width < 1 || bounds.height < 1) continue;
          const label = node.textContent.trim().slice(0, 85);
          if (bounds.left < boundary.left - 2 || bounds.right > boundary.right + 2 || bounds.top < boundary.top - 2 || bounds.bottom > boundary.bottom + 2) issues.push(`Text escapes panel: ${label}`);
          const control = parent.closest('button, [role="button"], .mission-clue-pieces > span, .mission-live-sentence');
          if (control) {
            const box = control.getBoundingClientRect();
            if (bounds.left < box.left - 2 || bounds.right > box.right + 2 || bounds.top < box.top - 2 || bounds.bottom > box.bottom + 2) issues.push(`Text escapes its box: ${label}`);
          }
          textBoxes.push({ node, label, bounds });
        }
      }
      for (const [index, first] of textBoxes.entries()) {
        for (const second of textBoxes.slice(index + 1)) {
          if (first.node === second.node) continue;
          const horizontal = Math.min(first.bounds.right, second.bounds.right) - Math.max(first.bounds.left, second.bounds.left);
          const vertical = Math.min(first.bounds.bottom, second.bounds.bottom) - Math.max(first.bounds.top, second.bounds.top);
          if (horizontal > 1 && vertical > 1) issues.push(`Overlapping text: ${first.label} / ${second.label}`);
        }
      }
    }
    return [...new Set(issues)];
  });
}

export const paginatePassage = (passage: string, wordsPerPage = 65): string[] => {
  const paragraphs = passage.split(/\n{2,}/).map((paragraph) => paragraph.trim()).filter(Boolean);
  const units = paragraphs.flatMap((paragraph) => {
    if (paragraph.split(/\s+/).length <= wordsPerPage) return [paragraph];
    return paragraph.match(/[^.!?]+[.!?]+(?:[”’"']|$)?|[^.!?]+$/g)?.map((sentence) => sentence.trim()).filter(Boolean) ?? [paragraph];
  });

  const pages: string[] = [];
  let page = '';

  for (const unit of units) {
    if (page && `${page} ${unit}`.split(/\s+/).length > wordsPerPage) {
      pages.push(page);
      page = unit;
    } else {
      page = page ? `${page}\n\n${unit}` : unit;
    }
  }

  if (page) pages.push(page);
  return pages.length ? pages : [passage];
};

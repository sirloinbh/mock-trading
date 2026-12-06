// Managed file. Edit it in sirloinbh/project-standards templates/ui/frontend/src/components/search-assist/
// Splitting a text by the words of a search query, for SearchTermHighlight (every word is matched anywhere in the
// text, ignoring case).
type TextPart = { text: string; match: boolean };

const escape = (word: string) => word.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Splits `text` into parts; `match` is true for the parts that equal a word of `query`. */
function splitByTerms(text: string, query: string): TextPart[] {
  const words = [...new Set(query.toLowerCase().split(/\s+/).filter(Boolean))].sort(
    (a, b) => b.length - a.length,
  );
  if (words.length === 0 || text === '') return [{ text, match: false }];
  const pattern = new RegExp(`(${words.map(escape).join('|')})`, 'gi');
  return text
    .split(pattern)
    .filter((part) => part !== '')
    .map((part) => ({ text: part, match: words.includes(part.toLowerCase()) }));
}

export { splitByTerms, type TextPart };

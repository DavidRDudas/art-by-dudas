// How titles are set when they are shown large.

// Small connecting words go in italic: "The Burden *of* Being".
const SOFT = new Set(['of', 'the', 'a', 'an', 'and', 'to', 'in', 'on', 'for', 'at', 'by', 'with', 'or', 'from']);

export interface TitleWord {
  text: string;
  /** A connecting word, set in italic. The first word of a title never is. */
  soft: boolean;
}

export function titleWords(title: string): TitleWord[] {
  return title
    .split(/\s+/)
    .filter(Boolean)
    .map((text, index) => ({ text, soft: index > 0 && SOFT.has(text.toLowerCase()) }));
}

/**
 * The number of characters a title is treated as when it is sized to span the
 * page. Long titles are set on two lines, so they count as about half.
 */
export function fitChars(title: string): number {
  const length = title.trim().length;
  return length > 26 ? Math.ceil(length / 2) + 2 : Math.max(length, 9);
}

/** Writes a title into an element, with its connecting words in italic. */
export function fillTitle(element: HTMLElement, title: string) {
  const nodes: (Node | string)[] = [];
  titleWords(title).forEach((word, index) => {
    if (index > 0) nodes.push(' ');
    if (word.soft) {
      const em = document.createElement('em');
      em.textContent = word.text;
      nodes.push(em);
    } else {
      nodes.push(word.text);
    }
  });
  element.replaceChildren(...nodes);
}

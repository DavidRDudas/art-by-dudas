import { getCollection, type CollectionEntry } from 'astro:content';
import { to } from './paths';

export interface Work {
  entry: CollectionEntry<'works'>;
  /** File name without extension, e.g. "07-the-inheritance". */
  file: string;
  /** URL part, e.g. "the-inheritance". */
  slug: string;
  /** Position in the collection, starting at 1. */
  order: number;
  numeral: string;
  href: string;
  data: CollectionEntry<'works'>['data'];
}

export interface Exhibition {
  entry: CollectionEntry<'exhibitions'>;
  /** Folder name, e.g. "001-the-burden-of-being". */
  dir: string;
  slug: string;
  number: number;
  /** "001" */
  code: string;
  href: string;
  works: Work[];
  cover?: Work;
  theme?: CollectionEntry<'themes'>;
  data: CollectionEntry<'exhibitions'>['data'];
}

const stripOrder = (name: string) => name.replace(/^\d+[-_ ]*/, '');

export function toRoman(n: number): string {
  const table: [number, string][] = [
    [1000, 'M'], [900, 'CM'], [500, 'D'], [400, 'CD'], [100, 'C'], [90, 'XC'],
    [50, 'L'], [40, 'XL'], [10, 'X'], [9, 'IX'], [5, 'V'], [4, 'IV'], [1, 'I'],
  ];
  let out = '';
  for (const [value, glyph] of table) {
    while (n >= value) {
      out += glyph;
      n -= value;
    }
  }
  return out;
}

const WORDS = [
  'No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten',
  'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen',
  'Nineteen', 'Twenty',
];

/** "Nine works", "One work", "24 works" */
export function countWorks(n: number): string {
  const word = WORDS[n] ?? String(n);
  return `${word} ${n === 1 ? 'work' : 'works'}`;
}

/** Turns a theme's colours into CSS variables for the page. */
export function themeStyle(theme?: CollectionEntry<'themes'>): string | undefined {
  const colours = theme?.data.colours;
  if (!colours) return undefined;
  const style = Object.entries(colours)
    .filter(([, value]) => Boolean(value))
    .map(([name, value]) => `--${name}: ${value}`)
    .join('; ');
  return style || undefined;
}

let cache: Promise<Exhibition[]> | undefined;

/** All collections, newest first. Drafts are only included while developing. */
export function getExhibitions(): Promise<Exhibition[]> {
  // While developing, always re-read so edits to the content show up at once.
  if (import.meta.env.DEV) return load();
  cache ??= load();
  return cache;
}

async function load(): Promise<Exhibition[]> {
  const [exhibitionEntries, themeEntries, workEntries] = await Promise.all([
    getCollection('exhibitions'),
    getCollection('themes'),
    getCollection('works'),
  ]);

  return exhibitionEntries
    .filter((entry) => import.meta.env.DEV || !entry.data.draft)
    .map((entry): Exhibition => {
      const dir = entry.id.split('/')[0];
      const slug = stripOrder(dir);
      const number = Number.parseInt(dir, 10) || 0;
      const href = to(`/collections/${slug}/`);

      const works = workEntries
        .filter((work) => work.id.startsWith(`${dir}/`))
        .sort((a, b) => a.id.localeCompare(b.id, 'en', { numeric: true }))
        .map((work, index): Work => {
          const file = work.id.split('/')[1];
          const workSlug = stripOrder(file);
          return {
            entry: work,
            file,
            slug: workSlug,
            order: index + 1,
            numeral: toRoman(index + 1),
            href: `${href}${workSlug}/`,
            data: work.data,
          };
        });

      return {
        entry,
        dir,
        slug,
        number,
        code: String(number).padStart(3, '0'),
        href,
        works,
        cover: works.find((work) => work.file === entry.data.cover) ?? works[0],
        theme: themeEntries.find((theme) => theme.id.startsWith(`${dir}/`)),
        data: entry.data,
      };
    })
    // A collection with no paintings yet has nothing to show.
    .filter((exhibition) => exhibition.works.length > 0)
    .sort((a, b) => b.number - a.number);
}

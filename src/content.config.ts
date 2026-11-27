import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

// Everything the site shows is read from the top-level `content/` folder.
//
//   content/collections/001-the-burden-of-being/collection.md   <- the collection
//   content/collections/001-the-burden-of-being/theme.md        <- its theme (optional)
//   content/collections/001-the-burden-of-being/statement.md    <- its full statement (optional)
//   content/collections/001-the-burden-of-being/01-title.md     <- one per painting
//   content/collections/001-the-burden-of-being/01-title.png
//   content/about.md

const id = ({ entry }: { entry: string }) => entry.replace(/\.md$/, '');
const colour = z.string().regex(/^#[0-9a-fA-F]{3,8}$/, 'Use a hex colour such as "#191816"');

const exhibitions = defineCollection({
  loader: glob({ base: './content/collections', pattern: '*/collection.md', generateId: id }),
  schema: z.object({
    title: z.string(),
    tagline: z.string().optional(),
    // What the collection is about in one line, and the subjects it covers.
    premise: z.string().optional(),
    concerns: z.string().optional(),
    epigraph: z.string().optional(),
    year: z.number().int(),
    released: z.coerce.date().optional(),
    medium: z.string().optional(),
    style: z.string().optional(),
    cover: z.string().optional(),
    coverPosition: z.string().optional(),
    draft: z.boolean().default(false),
  }),
});

const themes = defineCollection({
  loader: glob({ base: './content/collections', pattern: '*/theme.md', generateId: id }),
  schema: z.object({
    name: z.string(),
    motto: z.string().optional(),
    // The address name of an earlier collection whose theme this one continues.
    continues: z.string().optional(),
    colours: z
      .object({
        wall: colour.optional(),
        text: colour.optional(),
        soft: colour.optional(),
        mute: colour.optional(),
        accent: colour.optional(),
        mark: colour.optional(),
      })
      .optional(),
    principles: z.array(z.object({ rule: z.string(), note: z.string().optional() })).default([]),
    lineage: z
      .array(z.object({ artist: z.string(), principle: z.string(), note: z.string().optional() }))
      .default([]),
    palette: z.array(z.object({ name: z.string(), hex: colour })).default([]),
  }),
});

const statements = defineCollection({
  loader: glob({ base: './content/collections', pattern: '*/statement.md', generateId: id }),
  schema: z.object({}),
});

const works = defineCollection({
  loader: glob({
    base: './content/collections',
    pattern: ['*/*.md', '!*/collection.md', '!*/theme.md', '!*/statement.md'],
    generateId: id,
  }),
  schema: ({ image }) =>
    z.object({
      title: z.string(),
      subject: z.string().optional(),
      image: image(),
      alt: z.string(),
      // How much wall the painting takes in the gallery.
      size: z.enum(['large', 'medium', 'small']).default('medium'),
      // A longer note on the painting's meaning, shown when it is opened.
      philosophy: z.string().optional(),
      medium: z.string().optional(),
      year: z.number().int().optional(),
    }),
});

const pages = defineCollection({
  loader: glob({ base: './content', pattern: '*.md', generateId: id }),
  schema: z.object({
    title: z.string(),
    lede: z.string().optional(),
  }),
});

export const collections = { exhibitions, themes, statements, works, pages };

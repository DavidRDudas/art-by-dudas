#!/usr/bin/env node
// Brings paintings into the site.
//
// Put finished images in a folder next to this project's files, named after the
// collection, with each image named after its painting:
//
//   The Burden of Being/
//     The Last Audience.png
//     A Smile Without an Observer.png
//
// Then run:  npm run sync
//
// - A folder that matches an existing collection updates it: images replace the
//   ones already on the site, and unfamiliar titles are added as new paintings.
//   "A Quiet Extinction" and "The Quiet Extinction" count as the same name.
// - An image that is already in the collection is left alone, whatever its file
//   is called.
// - A folder that matches nothing becomes a new collection, hidden as a draft
//   until you write its text and set `draft: false`.
//
// Nothing in your own folders is changed or removed.

import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { basename, dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
const CONTENT = join(ROOT, 'content', 'collections');
const SKIP = new Set(['node_modules', 'src', 'public', 'content', 'scripts', 'dist', 'Good', 'Bad']);
const IMAGE = /\.(png|jpe?g|webp|avif|tiff?)$/i;
const SMALL = new Set(['a', 'an', 'and', 'as', 'at', 'but', 'by', 'for', 'in', 'of', 'on', 'or', 'the', 'to', 'with', 'without']);

const natural = (a, b) => a.localeCompare(b, 'en', { numeric: true, sensitivity: 'base' });
const stripOrder = (name) => name.replace(/^\d+[\s._-]*/, '');
const slugify = (text) =>
  text
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[̀-ͯ]/g, '')
    .replace(/&/g, ' and ')
    .replace(/['’]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');

/** "the weight of heaven" -> "The Weight of Heaven". Names that already use capitals are kept. */
function toTitle(name) {
  const clean = stripOrder(name).replace(/[_]+/g, ' ').replace(/\s+/g, ' ').trim();
  if (clean !== clean.toLowerCase()) return clean;
  return clean
    .split(' ')
    .map((word, index) => (index > 0 && SMALL.has(word) ? word : word.charAt(0).toUpperCase() + word.slice(1)))
    .join(' ');
}

const hash = (file) => createHash('sha1').update(readFileSync(file)).digest('hex');
// A folder may be named with or without the collection's opening "A" or "The".
const bare = (slug) => slug.replace(/^(a|an|the)-/, '');
const quote = (text) => `"${text.replace(/\\/g, '\\\\').replace(/"/g, '\\"')}"`;
const folders = (dir) =>
  existsSync(dir) ? readdirSync(dir).filter((name) => statSync(join(dir, name)).isDirectory()) : [];

function workFile({ title, image }) {
  return `---
title: ${quote(title)}
# One line on what the painting is about. Shown in italics under the title.
subject: ""
image: ./${image}
# Describe what is in the picture, for people who cannot see it.
alt: ${quote(title)}
# How much wall it takes in the gallery: large, medium or small.
size: medium
---

`;
}

function collectionFile({ title, cover }) {
  return `---
title: ${quote(title)}
tagline: ""
epigraph: ""
year: ${new Date().getFullYear()}
medium: AI-generated digital fine art
# The painting used as the opening image: the file name of a work, without its extension.
cover: ${cover}
# Which part of the cover stays in view when the screen crops it (horizontal vertical).
coverPosition: 50% 30%
# Hidden from the public site until this is false.
draft: true
---

Write the collection's statement here.
`;
}

mkdirSync(CONTENT, { recursive: true });
const existing = folders(CONTENT);
const log = [];
let changed = 0;

const sources = folders(ROOT)
  .filter((name) => !name.startsWith('.') && !SKIP.has(name))
  .map((name) => ({ name, images: readdirSync(join(ROOT, name)).filter((file) => IMAGE.test(file)).sort(natural) }))
  .filter((source) => source.images.length > 0);

if (sources.length === 0) {
  console.log('No folders of paintings found. Put images in a folder named after the collection, beside package.json.');
  process.exit(0);
}

for (const source of sources) {
  const slug = slugify(source.name);
  let target =
    existing.find((dir) => stripOrder(dir) === slug) ?? existing.find((dir) => bare(stripOrder(dir)) === bare(slug));
  const isNew = !target;

  if (isNew) {
    const next = Math.max(0, ...existing.map((dir) => Number.parseInt(dir, 10) || 0)) + 1;
    target = `${String(next).padStart(3, '0')}-${slug}`;
    mkdirSync(join(CONTENT, target));
    existing.push(target);
  }

  const dir = join(CONTENT, target);
  const works = readdirSync(dir).filter((file) => /^\d+.*\.md$/.test(file)).sort(natural);
  let order = Math.max(0, ...works.map((file) => Number.parseInt(file, 10) || 0));
  // Pictures the collection already has, so the same one is never added twice.
  const held = new Set(readdirSync(dir).filter((file) => IMAGE.test(file)).map((file) => hash(join(dir, file))));
  const added = [];
  const replaced = [];

  for (const file of source.images) {
    const ext = extname(file).toLowerCase();
    const name = basename(file, extname(file));
    const workSlug = slugify(stripOrder(name));
    const from = join(ROOT, source.name, file);
    let work = works.find((entry) => stripOrder(basename(entry, '.md')) === workSlug);

    if (!work) {
      if (held.has(hash(from))) continue;
      order += 1;
      const stem = `${String(order).padStart(2, '0')}-${workSlug}`;
      copyFileSync(from, join(dir, `${stem}${ext}`));
      writeFileSync(join(dir, `${stem}.md`), workFile({ title: toTitle(name), image: `${stem}${ext}` }));
      works.push(`${stem}.md`);
      added.push(toTitle(name));
      continue;
    }

    const stem = basename(work, '.md');
    const to = join(dir, `${stem}${ext}`);
    if (existsSync(to) && hash(to) === hash(from)) continue;

    // Remove an older copy saved under a different file type, then point the text at the new one.
    for (const old of readdirSync(dir)) {
      if (IMAGE.test(old) && basename(old, extname(old)) === stem && old !== `${stem}${ext}`) rmSync(join(dir, old));
    }
    copyFileSync(from, to);
    const md = join(dir, work);
    writeFileSync(md, readFileSync(md, 'utf8').replace(/^image:.*$/m, `image: ./${stem}${ext}`));
    replaced.push(toTitle(name));
  }

  if (isNew) {
    const first = works.sort(natural)[0];
    writeFileSync(join(dir, 'collection.md'), collectionFile({ title: toTitle(source.name), cover: basename(first, '.md') }));
    log.push(`New collection "${toTitle(source.name)}" with ${added.length} paintings, saved as a draft in content/collections/${target}/`);
  } else {
    if (replaced.length > 0) log.push(`${source.name}: replaced ${replaced.join(', ')}`);
    if (added.length > 0) log.push(`${source.name}: added ${added.join(', ')} (each needs a subject, a description and a statement)`);
  }
  changed += added.length + replaced.length;
}

console.log(changed === 0 ? 'Everything is already up to date.' : log.join('\n'));

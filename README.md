# Art by Dudas

The website for Art by Dudas: paintings released in small, numbered collections.

The words and pictures live in `content/`. The design and code live in `src/`.
You should rarely need to touch anything outside `content/`.

## See the site on this computer

```bash
npm install
```

```bash
npm run dev
```

Then open http://localhost:4321. The page updates as you edit.

## Add or update paintings

1. Put the finished images in a folder beside `package.json`, named after the
   collection. Name each image after its painting:

   ```
   The Burden of Being/
     The Last Audience.png
     A Smile Without an Observer.png
   ```

2. Run:

   ```bash
   npm run sync
   ```

What happens:

- If the folder matches a collection that already exists, images with a known
  title replace the ones on the site, and unfamiliar titles are added as new
  paintings at the end.
- If it matches nothing, a new collection is created from it and kept hidden as a
  draft until you are ready.

Your own folders are never changed. `Good/` and `Bad/` are ignored.

## Write the words

Each collection is a folder in `content/collections/`, numbered in release order:

```
content/collections/001-the-burden-of-being/
  collection.md               the collection: title, tagline, epigraph, statement
  theme.md                    its theme: rules, lineage, palette, colours (optional)
  01-the-last-audience.md     one file per painting
  01-the-last-audience.png
```

### A painting

```md
---
title: "The Last Audience"
subject: "Celebrity worship and collective obsession"
image: ./01-the-last-audience.png
alt: "What is in the picture, for people who cannot see it."
size: large
---

The statement. One or two short paragraphs.
```

- `size` is `large`, `medium` or `small` and sets how large the painting is
  shown in its room. Nothing about physical dimensions is shown on the site.
- The statement appears over the painting as you scroll past it, and again
  beside the painting when it is opened.
- Small connecting words in a title (of, the, an, to) are set in italic
  automatically wherever the title is shown large.
- The number at the start of the file name sets the order and the roman numeral.
  To reorder, rename the `.md` and its image together.
- When you replace an image with a different picture, update `alt` to match.

### A collection

`collection.md` holds the title, tagline, epigraph, year, medium, style and the
statement. Two settings worth knowing:

- `cover` names the painting used for the opening screen.
- `draft: true` hides the collection from the published site. It still shows in
  the local preview, marked as a draft. Set it to `false` to release it.

The newest released collection becomes the home page automatically. Older ones
stay at their own address and in the Collections list.

### A theme

`theme.md` is optional. It gives a collection its own name for the idea behind
it, a motto, rules, lineage and palette, shown after the paintings. Each `##`
heading in its text becomes a column of its own.

Its `colours` repaint every page of that collection:

```yaml
colours:
  wall: "#191816"    # background
  text: "#D1C7B0"    # main text
  soft: "#AA8C79"    # secondary text
  mute: "#777B7C"    # small labels
  accent: "#AE9461"  # numerals and highlights
  mark: "#683A38"    # ink marks
```

Leave any of them out to keep the default.

### Site-wide

- `content/about.md` is the About page.
- `src/site.ts` holds the site name, the description used in link previews, an
  optional contact email (adds an "Inquire about this work" link beside every
  painting) and optional footer links.

## Publish

The site is published with GitHub Pages at
https://davidrdudas.github.io/art-by-dudas/.

It republishes itself every time changes are pushed to the `main` branch on
GitHub, usually within a few minutes. Progress shows under the repository's
Actions tab, and a red cross there means that publish failed and the previous
version is still online.

To use your own domain, add it on GitHub under Settings, then Pages. Nothing in
the code needs to change: the address is passed in when the site is built.

To build the site by hand for a different host:

```bash
npm run build
```

This writes the finished site to `dist/` as plain files.

## Notes

- Images are resized and converted automatically. Source files of any size are
  fine; the site serves nothing wider than 3000 pixels.
- Astro is pinned to 7.4.1 because newer releases need Node 22.23.4 or later and
  this machine has 22.23.1. After updating Node, `npx @astrojs/upgrade` moves to
  the latest.

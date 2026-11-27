import { defineConfig } from 'astro/config';

// Where the site lives. When it is published, the GitHub Pages workflow
// (.github/workflows/publish.yml) passes both of these in, so nothing here
// needs editing if the address changes or a custom domain is added.
// On this computer they are empty and the site is served from the top level.
const site = process.env.SITE_URL || undefined;
const base = process.env.SITE_BASE || '/';

export default defineConfig({
  site,
  base,
  devToolbar: { enabled: false },
});

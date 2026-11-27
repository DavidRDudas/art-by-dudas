import { statSync } from 'node:fs';
import type { ImageMetadata } from 'astro';

/**
 * Makes sure a replaced painting shows up straight away in the local preview.
 *
 * The preview serves every image from an address based only on its file name,
 * and tells the browser to keep it for a year. Replace a file without renaming
 * it and the browser goes on showing the old picture. Adding the file's
 * last-changed time to the address gives each new version its own address.
 *
 * The published site does not need this: its image names are made from the
 * image's contents, so they change whenever the picture does.
 */
export function fresh(url: string, image: ImageMetadata): string {
  if (!import.meta.env.DEV) return url;
  try {
    // In the preview an image's address is "/@fs" + its path on disk + "?…".
    const path = decodeURIComponent(image.src.split('?')[0].replace(/^\/@fs/, ''));
    const stamp = Math.round(statSync(path).mtimeMs).toString(36);
    return `${url}${url.includes('?') ? '&' : '?'}v=${stamp}`;
  } catch {
    return url;
  }
}

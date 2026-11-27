import sharp from 'sharp';
import type { ImageMetadata } from 'astro';

/**
 * The soft cast of light a painting throws on the wall around it.
 *
 * It is the painting shrunk to a few pixels, blurred, and faded out towards
 * its edges, made once when the site is built. The browser then only has to
 * stretch a tiny picture. Blurring a screen-sized one in the browser instead
 * is slow, and it made scrolling stutter.
 */

const WIDTH = 96;
const HEIGHT = 64;

// Full strength in the middle, gone before the edges.
const FADE = Buffer.from(
  `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}">
    <defs>
      <radialGradient id="g" cx="0.5" cy="0.48" r="0.6">
        <stop offset="0.18" stop-color="#fff" stop-opacity="1"/>
        <stop offset="0.76" stop-color="#fff" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="100%" height="100%" fill="url(#g)"/>
  </svg>`,
);

const made = new Map<string, Promise<string | undefined>>();

async function make(path: string): Promise<string | undefined> {
  try {
    const glow = await sharp(path)
      .resize(WIDTH, HEIGHT, { fit: 'fill' })
      .blur(3)
      .modulate({ saturation: 1.7, brightness: 1.15 })
      .ensureAlpha()
      .composite([{ input: FADE, blend: 'dest-in' }])
      .webp({ quality: 92, alphaQuality: 100 })
      .toBuffer();
    return `data:image/webp;base64,${glow.toString('base64')}`;
  } catch {
    return undefined;
  }
}

/** A small picture of the painting's glow, ready to use as a CSS background. */
export function glowOf(image: ImageMetadata): Promise<string | undefined> {
  // Astro keeps the source file's location on the image, out of sight.
  const path = (image as ImageMetadata & { fsPath?: string }).fsPath;
  if (!path) return Promise.resolve(undefined);
  let glow = made.get(path);
  if (!glow) {
    glow = make(path);
    made.set(path, glow);
  }
  return glow;
}

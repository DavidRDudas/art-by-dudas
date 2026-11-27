// Every internal address goes through here, so the site works whether it is
// served from the top of a domain or from a folder such as /art-by-dudas/.
const base = import.meta.env.BASE_URL.replace(/\/+$/, '');

/** Turns a site address such as "/about/" into one that works where the site is hosted. */
export function to(path: string): string {
  return `${base}${path.startsWith('/') ? path : `/${path}`}`;
}

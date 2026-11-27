// Small behaviours shared by every page. Nothing here is required to read the
// site: without JavaScript every painting and every word is still visible.

import { initViewer } from './viewer';

const root = document.documentElement;
const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = window.matchMedia('(hover: hover) and (pointer: fine)').matches;

/* ---- Reveal on scroll ---- */

const reveal = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      reveal.unobserve(entry.target);
    }
  },
  { rootMargin: '0px 0px -10% 0px', threshold: 0.05 },
);
document.querySelectorAll('[data-reveal]').forEach((element) => reveal.observe(element));

// A room's painting settles into place as the room arrives.
const uncover = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      entry.target.classList.add('is-in');
      uncover.unobserve(entry.target);
    }
  },
  { rootMargin: '0px 0px -6% 0px' },
);
document.querySelectorAll('[data-room]').forEach((element) => uncover.observe(element));

/* ---- A painting is shown as soon as it has loaded ---- */

document.querySelectorAll<HTMLImageElement>('.work__img').forEach((img) => {
  if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
  else img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
});

/* ---- Paintings are fetched ahead of the scroll ----
   Left alone, the browser fetches a painting only when it is nearly on screen,
   so a quick scroll arrives before the picture does. Once the page itself has
   loaded, the paintings further down are fetched in order, two at a time. */

const fetchNow = (img: HTMLImageElement) =>
  new Promise<void>((resolve) => {
    if (img.complete) return resolve();
    img.addEventListener('load', () => resolve(), { once: true });
    img.addEventListener('error', () => resolve(), { once: true });
    img.loading = 'eager';
  });

const connection = (navigator as Navigator & { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
const frugal = Boolean(connection?.saveData) || /2g/.test(connection?.effectiveType ?? '');
const ahead = Array.from(document.querySelectorAll<HTMLImageElement>('.work__img, .door__art img'));

if (ahead.length > 0) {
  // Whatever the visitor is about to reach comes first.
  const soon = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        void fetchNow(entry.target as HTMLImageElement);
        soon.unobserve(entry.target);
      }
    },
    { rootMargin: '250% 0px' },
  );
  ahead.forEach((img) => soon.observe(img));

  if (!frugal) {
    const fetchRest = async () => {
      const queue = ahead.filter((img) => !img.complete);
      const worker = async () => {
        for (let img = queue.shift(); img; img = queue.shift()) await fetchNow(img);
      };
      await Promise.all([worker(), worker()]);
    };
    if (document.readyState === 'complete') void fetchRest();
    else window.addEventListener('load', () => void fetchRest(), { once: true });
  }
}

/* ---- Numeral rail: show it beside the paintings, mark the current one ---- */

const rail = document.querySelector<HTMLElement>('[data-rail]');
const works = document.querySelector<HTMLElement>('[data-works]');

if (rail && works) {
  const links = new Map<string, HTMLElement>();
  rail.querySelectorAll<HTMLElement>('[data-rail-link]').forEach((link) => {
    links.set(link.dataset.railLink ?? '', link);
  });

  new IntersectionObserver(([entry]) => rail.classList.toggle('is-visible', entry.isIntersecting), {
    rootMargin: '-45% 0px -45% 0px',
  }).observe(works);

  const current = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        const slug = (entry.target as HTMLElement).dataset.work ?? '';
        links.forEach((link, key) => link.classList.toggle('is-active', key === slug));
      }
    },
    { rootMargin: '-50% 0px -50% 0px' },
  );
  works.querySelectorAll('[data-work]').forEach((work) => current.observe(work));
}

/* ---- The rooms: each painting steps forward, then dims as its words arrive ---- */

interface Room {
  el: HTMLElement;
  words: HTMLElement | null;
  /** Close enough to the screen to be worth keeping ready. */
  near: boolean;
  /** How far the room has come up the screen, and where that is heading. */
  enter: number;
  enterTo: number;
  /** How far its words have arrived, and where that is heading. */
  dim: number;
  dimTo: number;
}

const rooms: Room[] = reduce
  ? []
  : Array.from(document.querySelectorAll<HTMLElement>('[data-room]')).map((el) => ({
      el,
      words: el.querySelector<HTMLElement>('[data-room-words]'),
      near: false,
      enter: 1,
      enterTo: 1,
      dim: 0,
      dimTo: 0,
    }));

let easing = false;

function paint(room: Room) {
  room.el.style.setProperty('--e', room.enter.toFixed(4));
  room.el.style.setProperty('--t', room.dim.toFixed(4));
}

function measureRooms(viewport: number, jump = false) {
  for (const room of rooms) {
    const box = room.el.getBoundingClientRect();
    const near = box.bottom > -viewport && box.top < viewport * 2;
    if (near !== room.near) {
      room.near = near;
      room.el.classList.toggle('is-near', near);
    }
    if (!near && !jump) continue;
    room.enterTo = clamp(1 - box.top / viewport);
    const wordsTop = room.words ? room.words.getBoundingClientRect().top : viewport;
    room.dimTo = clamp((viewport * 0.98 - wordsTop) / (viewport * 0.5));
    if (jump) {
      room.enter = room.enterTo;
      room.dim = room.dimTo;
      paint(room);
    }
  }
  if (!jump && !easing) {
    easing = true;
    requestAnimationFrame(ease);
  }
}

// Values follow the scroll position with a little drag, so a mouse wheel's
// steps come out as one continuous movement.
function ease() {
  let moving = false;
  for (const room of rooms) {
    const enterGap = room.enterTo - room.enter;
    const dimGap = room.dimTo - room.dim;
    if (Math.abs(enterGap) < 0.0012 && Math.abs(dimGap) < 0.0012) {
      if (enterGap !== 0 || dimGap !== 0) {
        room.enter = room.enterTo;
        room.dim = room.dimTo;
        paint(room);
      }
      continue;
    }
    room.enter += enterGap * 0.17;
    room.dim += dimGap * 0.17;
    paint(room);
    moving = true;
  }
  if (moving) requestAnimationFrame(ease);
  else easing = false;
}

/* ---- Scroll-driven pieces: the opening, the epigraph, the masthead ---- */

const hero = document.querySelector<HTMLElement>('[data-hero]');
const scrub = document.querySelector<HTMLElement>('[data-scrub]');
const words = scrub ? Array.from(scrub.querySelectorAll<HTMLElement>('.w')) : [];

let queued = false;
let lastY = window.scrollY;
let lastProgress = '';
let lastCount = -1;

function frame() {
  queued = false;
  const viewport = window.innerHeight;
  const y = window.scrollY;

  // Everything is measured first and changed afterwards. Mixing the two makes
  // the browser work the page out again several times in one frame.
  const heroBox = hero?.getBoundingClientRect();
  const scrubBox = scrub && words.length > 0 ? scrub.getBoundingClientRect() : undefined;
  if (rooms.length > 0) measureRooms(viewport);

  // Put the masthead away on the way down, bring it back on the way up.
  if (y > lastY + 4 && y > viewport * 0.5) root.classList.add('nav-hidden');
  else if (y < lastY - 4 || y < viewport * 0.25) root.classList.remove('nav-hidden');
  lastY = y;

  if (hero && heroBox) {
    const travel = Math.max(1, heroBox.height - viewport);
    const progress = clamp(-heroBox.top / travel).toFixed(4);
    if (progress !== lastProgress) {
      lastProgress = progress;
      hero.style.setProperty('--p', progress);
      hero.classList.toggle('is-lit', Number(progress) > 0.7);
    }
    root.classList.toggle('past-hero', heroBox.bottom < viewport * 0.5);
  }

  if (scrubBox) {
    // The sentence is read in as it rises from the foot of the screen to the middle.
    const start = viewport * 0.92;
    const end = (viewport - scrubBox.height) / 2 + viewport * 0.07;
    const progress = clamp((start - scrubBox.top) / Math.max(1, start - end));
    const count = Math.round(progress * words.length);
    if (count !== lastCount) {
      lastCount = count;
      words.forEach((word, index) => word.classList.toggle('is-on', index < count));
    }
  }
}

function requestFrame() {
  if (queued) return;
  queued = true;
  requestAnimationFrame(frame);
}

window.addEventListener('scroll', requestFrame, { passive: true });
window.addEventListener('resize', requestFrame, { passive: true });
if (rooms.length > 0) measureRooms(window.innerHeight, true);
frame();

/* ---- The home page's opening: one painting gives way to the next ---- */

const slides = Array.from(document.querySelectorAll<HTMLElement>('[data-slide]'));

if (slides.length > 1 && !reduce) {
  const plates = Array.from(document.querySelectorAll<HTMLElement>('[data-slide-plate]'));
  let at = 0;
  let timer = 0;
  let inView = true;

  // A painting is only fetched when its turn is next.
  const prepare = (index: number) => {
    const slide = slides[index];
    slide.hidden = false;
    const img = slide.querySelector('img');
    return img ? fetchNow(img).then(() => img.decode().catch(() => undefined)) : Promise.resolve();
  };

  const turn = async () => {
    // Once the lights are up on a painting, it stays until the page moves on.
    if (hero?.classList.contains('is-lit')) return;
    const next = (at + 1) % slides.length;
    // Wait for the next painting, so it never fades in half-loaded.
    await prepare(next);
    slides.forEach((slide, i) => slide.classList.toggle('is-on', i === next));
    plates.forEach((plate, i) => plate.classList.toggle('is-on', i === next));
    at = next;
    void prepare((next + 1) % slides.length);
  };

  // The second painting is fetched once the page has finished loading.
  if (document.readyState === 'complete') void prepare(1);
  else window.addEventListener('load', () => void prepare(1), { once: true });

  const run = () => {
    window.clearInterval(timer);
    if (inView && !document.hidden) timer = window.setInterval(turn, 6500);
  };

  new IntersectionObserver(([entry]) => {
    inView = entry.isIntersecting;
    run();
  }).observe(slides[0].parentElement!);
  document.addEventListener('visibilitychange', run);
}

/* ---- The "View" disc that follows the pointer over a painting ---- */

const disc = document.querySelector<HTMLElement>('[data-cursor-dot]');

if (disc && finePointer) {
  root.classList.add('has-cursor');
  let x = 0;
  let y = 0;
  let targetX = 0;
  let targetY = 0;
  let running = false;

  const follow = () => {
    x += (targetX - x) * 0.22;
    y += (targetY - y) * 0.22;
    disc.style.translate = `${x.toFixed(1)}px ${y.toFixed(1)}px`;
    if (Math.abs(targetX - x) + Math.abs(targetY - y) > 0.2) requestAnimationFrame(follow);
    else running = false;
  };

  window.addEventListener(
    'pointermove',
    (event) => {
      targetX = event.clientX;
      targetY = event.clientY;
      const over = Boolean((event.target as HTMLElement | null)?.closest?.('[data-cursor]'));
      if (over && !disc.classList.contains('is-on')) {
        // Appear where the pointer is rather than gliding in from the last place.
        x = targetX;
        y = targetY;
      }
      disc.classList.toggle('is-on', over);
      if (!running) {
        running = true;
        requestAnimationFrame(follow);
      }
    },
    { passive: true },
  );

  // Scrolling moves the page under a still pointer, and opening a painting covers the wall.
  const hide = () => disc.classList.remove('is-on');
  window.addEventListener('scroll', hide, { passive: true });
  document.addEventListener('click', hide);
  document.documentElement.addEventListener('pointerleave', hide);
}

/* ---- The list of works: the painting beside it follows the title you are on ---- */

const index = document.querySelector<HTMLElement>('[data-index]');
const preview = index?.querySelector<HTMLElement>('[data-index-preview]');

if (index && preview) {
  const images = Array.from(preview.querySelectorAll<HTMLImageElement>('img'));
  const list = index.querySelector<HTMLElement>('ol');

  // Fetch the small pictures just before they can be needed.
  new IntersectionObserver(
    (entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      for (const img of images) if (img.dataset.src) img.src = img.dataset.src;
      images[0]?.decode().catch(() => undefined).then(() => preview.classList.add('is-ready'));
      observer.disconnect();
    },
    { rootMargin: '40% 0px' },
  ).observe(index);

  const show = (row: HTMLElement) => {
    const active = Number(row.dataset.indexRow);
    images.forEach((img, i) => img.classList.toggle('is-on', i === active));
    if (!list) return;
    // Slide the picture level with the row, without leaving the list.
    const rowBox = row.getBoundingClientRect();
    const centre = rowBox.top - list.getBoundingClientRect().top + rowBox.height / 2 - preview.offsetHeight / 2;
    const y = clamp(centre, 0, Math.max(0, list.offsetHeight - preview.offsetHeight));
    preview.style.setProperty('--y', `${y.toFixed(1)}px`);
  };

  index.querySelectorAll<HTMLElement>('[data-index-row]').forEach((row) => {
    row.addEventListener('pointerenter', () => show(row));
    row.addEventListener('focus', () => show(row));
  });
}

initViewer();

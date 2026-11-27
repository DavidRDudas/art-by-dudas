// The viewer: a painting lifts off the wall into a full-screen view, the next
// one dissolves in beside it, and closing sets it back in its place.
//
// Every painting still has its own address. Opening one changes the address
// without loading a new page, and loading that address directly shows the same
// view already open.

import { fillTitle } from '../lib/title';

const EASE = 'cubic-bezier(0.2, 0.7, 0.1, 1)';
const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const sleep = (ms: number) => new Promise<void>((resolve) => setTimeout(resolve, ms));
const settled = (animation?: Animation | null) => animation?.finished.catch(() => undefined);

interface Item {
  el: HTMLElement;
  slug: string;
  href: string;
  path: string;
  numeral: string;
  title: string;
  subject: string;
  lq: string;
  ratio: string;
}

export function initViewer() {
  const found = document.querySelector<HTMLDialogElement>('[data-viewer]');
  if (!found) return;
  const viewer = found;

  const get = <T extends HTMLElement>(selector: string) => viewer.querySelector<T>(selector)!;
  const stage = get('[data-stage]');
  const panel = get('[data-panel]');
  const out = {
    count: get('[data-count]'),
    numeral: get('[data-numeral]'),
    title: get('[data-title]'),
    subject: get('[data-subject]'),
    statement: get('[data-statement-out]'),
    note: get('[data-note-out]'),
    noteBody: get('[data-note-body]'),
    back: get<HTMLAnchorElement>('[data-close]'),
    prev: get<HTMLAnchorElement>('[data-prev]'),
    next: get<HTMLAnchorElement>('[data-next]'),
    prevLabel: get('[data-prev-label]'),
    nextLabel: get('[data-next-label]'),
    inquire: viewer.querySelector<HTMLAnchorElement>('[data-inquire]'),
  };

  const items: Item[] = Array.from(document.querySelectorAll<HTMLElement>('[data-work]')).map((el) => ({
    el,
    slug: el.dataset.work ?? '',
    href: el.dataset.href ?? '',
    path: new URL(el.dataset.href ?? '', window.location.origin).pathname,
    numeral: el.dataset.numeral ?? '',
    title: el.dataset.title ?? '',
    subject: el.dataset.subject ?? '',
    lq: el.dataset.lq ?? '',
    ratio: el.style.getPropertyValue('--ratio') || '1.5',
  }));
  if (items.length === 0) return;

  const root = document.documentElement;
  const home = viewer.dataset.home ?? '/';
  const sizes = viewer.dataset.sizes ?? '100vw';
  const last = viewer.dataset.last ?? '';
  const collection = viewer.dataset.collection ?? '';
  const siteName = document.body.dataset.site ?? '';
  const closedTitle = [collection, siteName].filter(Boolean).join(' · ');
  const wide = window.matchMedia('(min-width: 900px)');

  let index = Number(viewer.dataset.index ?? -1);
  let frame = stage.querySelector<HTMLElement>('.viewer__frame');
  let busy = false;
  let queued: number | null = null;
  // The painting being moved to, which runs ahead of `index` during a dissolve.
  let heading = index;
  // The painting the viewer was opened on, so closing knows whether the wall has to move.
  let openedOn = index;
  const primed = new Map<number, HTMLElement>();

  const thumbOf = (i: number) => items[i].el.querySelector<HTMLImageElement>('.work__img');

  function watch(img: HTMLImageElement) {
    if (img.complete && img.naturalWidth > 0) img.classList.add('is-loaded');
    else img.addEventListener('load', () => img.classList.add('is-loaded'), { once: true });
  }

  /** A framed copy of a painting, sized for the viewer. */
  function buildFrame(i: number): HTMLElement {
    const item = items[i];
    const thumb = thumbOf(i);
    const box = document.createElement('div');
    box.className = 'viewer__frame';
    box.style.setProperty('--ratio', item.ratio);
    // The same cast of light the painting has in its room.
    const glow = item.el.querySelector<HTMLElement>('.room__glow')?.style.backgroundImage;
    if (glow) box.style.setProperty('--glow', glow);

    // Until the large image arrives, show what the wall already has.
    const known = thumb && thumb.complete && thumb.naturalWidth > 0 ? thumb.currentSrc : item.lq;
    if (known) box.style.backgroundImage = `url("${known}")`;

    const source = thumb?.closest('picture');
    if (source) {
      const picture = source.cloneNode(true) as HTMLElement;
      picture.querySelectorAll('source').forEach((entry) => entry.setAttribute('sizes', sizes));
      const img = picture.querySelector('img')!;
      img.className = 'viewer__img';
      img.removeAttribute('style');
      img.setAttribute('sizes', sizes);
      img.loading = 'eager';
      box.append(picture);
      watch(img);
    }
    return box;
  }

  /** Start loading a neighbour so that moving to it is immediate. */
  function prime(i: number) {
    for (const key of primed.keys()) if (Math.abs(key - index) > 1) primed.delete(key);
    if (i < 0 || i >= items.length || primed.has(i)) return;
    const box = buildFrame(i);
    primed.set(i, box);
    box.querySelector('img')?.decode().catch(() => undefined);
  }

  function takeFrame(i: number): HTMLElement {
    const ready = primed.get(i);
    primed.delete(i);
    return ready ?? buildFrame(i);
  }

  function ready(box: HTMLElement) {
    const img = box.querySelector('img');
    if (!img) return Promise.resolve();
    return Promise.race([img.decode().catch(() => undefined), sleep(1400)]);
  }

  function setStep(link: HTMLAnchorElement, label: HTMLElement, item?: Item) {
    link.hidden = !item;
    if (!item) return;
    link.href = item.href;
    label.textContent = `${item.numeral} · ${item.title}`;
  }

  function fill(i: number) {
    const item = items[i];
    out.count.textContent = `${item.numeral} / ${last}`;
    out.numeral.textContent = item.numeral;
    fillTitle(out.title, item.title);
    out.subject.textContent = item.subject;
    out.subject.hidden = !item.subject;
    // The statement is the one already written out in the painting's room.
    const statement = item.el.querySelector<HTMLElement>('[data-statement]');
    out.statement.replaceChildren(...Array.from(statement?.children ?? []).map((node) => node.cloneNode(true)));
    // The longer note, for paintings that have one.
    const note = item.el.querySelector<HTMLTemplateElement>('template[data-note]');
    out.noteBody.replaceChildren(...Array.from(note?.content.children ?? []).map((node) => node.cloneNode(true)));
    out.note.hidden = !note;
    setStep(out.prev, out.prevLabel, items[i - 1]);
    setStep(out.next, out.nextLabel, items[i + 1]);
    out.back.href = `${home}#work-${item.slug}`;
    if (out.inquire) {
      const subject = encodeURIComponent(`${item.title} (${collection})`);
      out.inquire.href = `mailto:${out.inquire.dataset.inquire}?subject=${subject}`;
    }
    viewer.setAttribute('aria-label', `${item.numeral}. ${item.title}`);
    document.title = [item.title, collection, siteName].filter(Boolean).join(' · ');
  }

  /** Bring a painting's room to the screen, uncovered and in full light. */
  function settle(i: number) {
    const el = items[i].el;
    el.classList.add('is-instant', 'is-in');
    el.scrollIntoView({ block: 'start', behavior: 'instant' });
    requestAnimationFrame(() => requestAnimationFrame(() => el.classList.remove('is-instant')));
  }

  const onScreen = (box?: DOMRect) =>
    Boolean(box && box.width > 0 && box.bottom > 0 && box.top < window.innerHeight);

  async function open(i: number, push = true) {
    if (busy || index !== -1) return;
    busy = true;
    index = i;
    heading = i;
    openedOn = i;
    queued = null;
    fill(i);

    const box = takeFrame(i);
    stage.replaceChildren(box);
    frame = box;
    viewer.classList.remove('is-immersive');
    if (!viewer.open) viewer.showModal();
    root.classList.add('viewer-open');
    if (push) {
      // Keep the browser from jumping the wall back to an old scroll position
      // when this entry is left again; closing puts the wall where it should be.
      history.scrollRestoration = 'manual';
      history.pushState({ viewer: true }, '', items[i].href);
    }

    const thumb = thumbOf(i);
    const from = thumb?.getBoundingClientRect();
    const to = box.getBoundingClientRect();

    requestAnimationFrame(() => viewer.classList.add('is-visible'));

    if (reduce || to.width === 0) {
      // no movement
    } else if (thumb && from && onScreen(from)) {
      // Lift the painting from where it hangs to where it will be shown.
      thumb.style.visibility = 'hidden';
      const lift = box.animate(
        [
          {
            transform: `translate(${from.left - to.left}px, ${from.top - to.top}px) scale(${from.width / to.width}, ${from.height / to.height})`,
          },
          { transform: 'none' },
        ],
        { duration: 820, easing: EASE },
      );
      await settled(lift);
      thumb.style.visibility = '';
    } else {
      await settled(
        box.animate(
          [
            { opacity: 0, transform: 'scale(1.02)' },
            { opacity: 1, transform: 'none' },
          ],
          { duration: 700, easing: EASE },
        ),
      );
    }

    prime(i - 1);
    prime(i + 1);
    busy = false;
  }

  async function close(fromHistory = false) {
    if (busy || index === -1) return;
    busy = true;
    const i = index;
    const box = frame;
    const thumb = thumbOf(i);

    // Leave the wall where it is unless a different painting is now showing.
    if (i !== openedOn || !onScreen(thumb?.getBoundingClientRect())) settle(i);
    viewer.classList.remove('is-visible');

    if (box && !reduce) {
      const from = box.getBoundingClientRect();
      const to = thumb?.getBoundingClientRect();
      if (thumb && to && to.width > 0 && from.width > 0) {
        // Set the painting back in its place on the wall.
        thumb.style.visibility = 'hidden';
        const lower = box.animate(
          [
            { transform: 'none' },
            {
              transform: `translate(${to.left - from.left}px, ${to.top - from.top}px) scale(${to.width / from.width}, ${to.height / from.height})`,
            },
          ],
          { duration: 640, easing: EASE, fill: 'forwards' },
        );
        await settled(lower);
        thumb.style.visibility = '';
      } else {
        await settled(box.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 320, fill: 'forwards' }));
      }
    }

    viewer.close();
    viewer.classList.remove('is-immersive');
    stage.replaceChildren();
    frame = null;
    index = -1;
    primed.clear();
    root.classList.remove('viewer-open');
    document.title = closedTitle;

    if (!fromHistory) {
      if (history.state?.viewer) history.back();
      else history.replaceState(null, '', home);
    } else {
      history.scrollRestoration = 'auto';
    }
    busy = false;
  }

  async function show(i: number, record = true) {
    if (index === -1 || i < 0 || i >= items.length) return;
    if (busy) {
      queued = i;
      return;
    }
    if (i === index) return;
    busy = true;
    heading = i;

    const direction = i > index ? 1 : -1;
    const incoming = takeFrame(i);
    incoming.style.opacity = '0';
    stage.append(incoming);
    await ready(incoming);

    const outgoing = frame;
    frame = incoming;
    index = i;
    if (record) history.replaceState(history.state, '', items[i].href);

    if (reduce) {
      fill(i);
      outgoing?.remove();
      incoming.style.opacity = '';
    } else {
      // The old painting recedes as the new one arrives from the side it lives on.
      const leave = outgoing?.animate(
        [
          { opacity: 1, transform: 'none' },
          { opacity: 0, transform: `translateX(${-direction * 2.5}%) scale(0.985)` },
        ],
        { duration: 460, easing: 'cubic-bezier(0.4, 0, 0.8, 0.4)', fill: 'forwards' },
      );
      const arrive = incoming.animate(
        [
          { opacity: 0, transform: `translateX(${direction * 2.5}%) scale(1.015)` },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 900, delay: 110, easing: EASE, fill: 'both' },
      );

      panel.getAnimations().forEach((animation) => animation.cancel());
      await settled(panel.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 190, fill: 'forwards' }));
      fill(i);
      panel.parentElement?.scrollTo({ top: 0 });
      const words = panel.animate(
        [
          { opacity: 0, transform: 'translateY(0.7rem)' },
          { opacity: 1, transform: 'none' },
        ],
        { duration: 800, delay: 120, easing: EASE, fill: 'both' },
      );

      await Promise.all([settled(leave), settled(arrive), settled(words)]);
      outgoing?.remove();
      incoming.style.opacity = '';
      arrive.cancel();
      panel.getAnimations().forEach((animation) => animation.cancel());
    }

    prime(i - 1);
    prime(i + 1);
    busy = false;

    if (queued !== null) {
      const target = queued;
      queued = null;
      void show(target, record);
    }
  }

  /** Move one painting forward or back, counting presses made mid-dissolve. */
  function step(direction: 1 | -1) {
    const from = queued ?? heading;
    const target = Math.min(items.length - 1, Math.max(0, from + direction));
    void show(target);
  }

  /* ---- Wiring ---- */

  const plain = (event: MouseEvent) =>
    event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;

  // Paintings on the wall, and anything else that names one.
  document.addEventListener('click', (event) => {
    if (!plain(event)) return;
    const target = event.target as HTMLElement;
    if (viewer.contains(target)) return;

    const opener = target.closest<HTMLElement>('[data-open], [data-open-work]');
    if (!opener) return;
    const slug = opener.dataset.openWork ?? opener.closest<HTMLElement>('[data-work]')?.dataset.work;
    const i = items.findIndex((item) => item.slug === slug);
    if (i === -1) return;
    event.preventDefault();
    void open(i);
  });

  viewer.addEventListener('click', (event) => {
    if (!plain(event)) return;
    const target = event.target as HTMLElement;

    if (target.closest('[data-close]')) {
      event.preventDefault();
      void close();
    } else if (target.closest('[data-prev]')) {
      event.preventDefault();
      step(-1);
    } else if (target.closest('[data-next]')) {
      event.preventDefault();
      step(1);
    } else if (target.closest('.viewer__frame') && wide.matches) {
      // Click the painting to give it the whole screen, and again to bring the words back.
      viewer.classList.toggle('is-immersive');
    }
  });

  // Escape closes with the same movement as the close link.
  viewer.addEventListener('cancel', (event) => {
    event.preventDefault();
    void close();
  });

  document.addEventListener('keydown', (event) => {
    if (index === -1 || event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === 'ArrowLeft') step(-1);
    else if (event.key === 'ArrowRight') step(1);
  });

  // Swipe between paintings on touch screens.
  let startX = 0;
  let startY = 0;
  stage.addEventListener(
    'touchstart',
    (event) => {
      startX = event.touches[0].clientX;
      startY = event.touches[0].clientY;
    },
    { passive: true },
  );
  stage.addEventListener(
    'touchend',
    (event) => {
      const dx = event.changedTouches[0].clientX - startX;
      const dy = event.changedTouches[0].clientY - startY;
      if (Math.abs(dx) < 48 || Math.abs(dx) < Math.abs(dy) * 1.4) return;
      step(dx < 0 ? 1 : -1);
    },
    { passive: true },
  );

  // Back and forward buttons.
  window.addEventListener('popstate', () => {
    const i = items.findIndex((item) => item.path === window.location.pathname);
    if (i === -1 && index === -1) history.scrollRestoration = 'auto';
    else if (i === -1) void close(true);
    else if (index === -1) void open(i, false);
    else void show(i, false);
  });

  // Arrived directly at a painting's address: the page was sent already open.
  if (index >= 0 && frame) {
    const img = frame.querySelector('img');
    if (img) watch(img);
    viewer.close();
    viewer.showModal();
    root.classList.add('viewer-open');
    settle(index);
    prime(index - 1);
    prime(index + 1);
  } else {
    index = -1;
  }
}

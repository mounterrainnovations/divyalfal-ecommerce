'use client';

import { useCallback, useSyncExternalStore } from 'react';

/**
 * The visitor's saved garments.
 *
 * WHY THIS EXISTS AT ALL. The owner's mock-ups put a heart on every product card and a count
 * in the bar. There was no wishlist behind either. A heart that does nothing is worse than no
 * heart: it is a control that accepts a click and then silently discards it, and the visitor
 * has no way to know their taps went nowhere. So the heart got a feature rather than the
 * mock-up getting an apology.
 *
 * WHY `localStorage` AND NOT THE DATABASE. A saved list belongs to a person, and this shop has
 * no accounts — `Profile` exists but nothing on the storefront signs anybody in. Writing to a
 * table would mean either inventing identity or keying rows to something that is not a person.
 * The browser already has exactly the right scope for "things this visitor liked", it survives
 * a reload and a return visit, and it needs no migration against a live database.
 *
 * WHAT THAT COSTS, SAID PLAINLY: the list does not follow a visitor to another device, and
 * clearing site data clears it. The wishlist page says so rather than letting someone assume
 * their list is on a server somewhere. If accounts ever arrive, this hook is the one place
 * that changes.
 *
 * WHY `useSyncExternalStore`. Several components show this state at once — a heart on each
 * card, the count in the bar — and they must never disagree. A `useState` per component would
 * drift the moment one of them wrote. This gives them all one subscription to one store, and
 * it is the API React provides for exactly this: an external source of truth, read on every
 * render, with a server snapshot that keeps hydration honest.
 */

const KEY = 'divyafal.wishlist';

/**
 * Written as a custom event as well as relying on `storage`.
 *
 * `storage` fires in *other* tabs, never the one that wrote. Without our own event the heart
 * you just clicked would not fill until you switched tabs and came back.
 */
const CHANGED = 'divyafal:wishlist';

/** The empty list, as one frozen array, so an empty store returns a stable reference. */
const EMPTY: readonly string[] = Object.freeze([]);

/** The last parsed value, kept so `getSnapshot` can return the same array between writes. */
let cache: readonly string[] = EMPTY;
let cacheRaw: string | null = null;

function read(): readonly string[] {
  if (typeof window === 'undefined') return EMPTY;

  let raw: string | null = null;
  try {
    raw = window.localStorage.getItem(KEY);
  } catch {
    // Private windows and blocked site data both throw here. An unavailable wishlist is an
    // empty one; it is not an error worth showing anybody.
    return EMPTY;
  }

  // `useSyncExternalStore` compares snapshots by identity and re-renders forever if a new
  // array comes back every time. Parse only when the stored string has actually changed.
  if (raw === cacheRaw) return cache;
  cacheRaw = raw;

  if (!raw) {
    cache = EMPTY;
    return cache;
  }

  try {
    const parsed: unknown = JSON.parse(raw);
    cache = Array.isArray(parsed)
      ? Object.freeze(parsed.filter((id): id is string => typeof id === 'string' && id !== ''))
      : EMPTY;
  } catch {
    cache = EMPTY;
  }
  return cache;
}

function write(ids: readonly string[]) {
  try {
    window.localStorage.setItem(KEY, JSON.stringify(ids));
  } catch {
    // Out of quota, or storage denied. The in-memory cache below still updates, so the heart
    // responds for this page view; it simply will not survive a reload. Failing visibly here
    // would mean an error toast for a feature the visitor did not ask to be durable.
  }
  cacheRaw = null; // force the next read to re-parse
  window.dispatchEvent(new Event(CHANGED));
}

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener('storage', onChange);
  };
}

/** The server renders an empty list, which is also what a first paint shows before hydration. */
const serverSnapshot = () => EMPTY;

export interface Wishlist {
  ids: readonly string[];
  count: number;
  has: (id: string) => boolean;
  toggle: (id: string) => void;
  remove: (id: string) => void;
  clear: () => void;
  /** False until the browser's copy has been read, so nothing flashes "saved" then empty. */
  ready: boolean;
}

export function useWishlist(): Wishlist {
  const ids = useSyncExternalStore(subscribe, read, serverSnapshot);

  // `ready` distinguishes "not read yet" from "read, and empty". The heart must not render
  // filled-then-empty on hydration, and the bar's count must not flash a 0 over a real number.
  const ready = useSyncExternalStore(
    subscribe,
    () => true,
    () => false
  );

  const has = useCallback((id: string) => ids.includes(id), [ids]);

  const toggle = useCallback(
    (id: string) => {
      const current = read();
      // Newest first: a list of saved things reads best in the order they were saved.
      write(current.includes(id) ? current.filter(saved => saved !== id) : [id, ...current]);
    },
    []
  );

  const remove = useCallback((id: string) => {
    write(read().filter(saved => saved !== id));
  }, []);

  const clear = useCallback(() => write([]), []);

  return { ids, count: ids.length, has, toggle, remove, clear, ready };
}

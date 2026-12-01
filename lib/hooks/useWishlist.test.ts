import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { useWishlist } from './useWishlist';

/**
 * The wishlist is the only state on this storefront that outlives a page view, and it lives in
 * a place that can refuse to answer. These tests are about the refusals as much as the happy
 * path: a private window throws from `localStorage`, a quota-full browser throws on write, and
 * another tab can change the value underneath a render.
 *
 * `useSyncExternalStore` also has a trap worth pinning: it compares snapshots by identity and
 * loops forever if the store hands back a new array each time it is read. The identity test
 * below is what catches that, and it is the reason the module caches its parse.
 */

const KEY = 'divyafal.wishlist';

beforeEach(() => {
  window.localStorage.clear();
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('useWishlist', () => {
  it('starts empty and reports itself ready once the browser has been read', () => {
    const { result } = renderHook(() => useWishlist());
    expect(result.current.ids).toEqual([]);
    expect(result.current.count).toBe(0);
    expect(result.current.ready).toBe(true);
  });

  it('reads a list the browser already holds', () => {
    window.localStorage.setItem(KEY, JSON.stringify(['a', 'b']));
    const { result } = renderHook(() => useWishlist());
    expect(result.current.ids).toEqual(['a', 'b']);
    expect(result.current.has('a')).toBe(true);
    expect(result.current.has('z')).toBe(false);
  });

  it('saves newest first, because a saved list reads best in the order it was built', () => {
    const { result } = renderHook(() => useWishlist());
    act(() => result.current.toggle('first'));
    act(() => result.current.toggle('second'));
    expect(result.current.ids).toEqual(['second', 'first']);
  });

  it('toggles the same id off again', () => {
    const { result } = renderHook(() => useWishlist());
    act(() => result.current.toggle('a'));
    expect(result.current.count).toBe(1);
    act(() => result.current.toggle('a'));
    expect(result.current.count).toBe(0);
  });

  it('removes and clears', () => {
    window.localStorage.setItem(KEY, JSON.stringify(['a', 'b', 'c']));
    const { result } = renderHook(() => useWishlist());
    act(() => result.current.remove('b'));
    expect(result.current.ids).toEqual(['a', 'c']);
    act(() => result.current.clear());
    expect(result.current.ids).toEqual([]);
  });

  it('keeps two hooks in step, which is what the card and the bar count are', () => {
    const card = renderHook(() => useWishlist());
    const bar = renderHook(() => useWishlist());

    act(() => card.result.current.toggle('a'));

    // The write happens in one hook; the other must see it without its own subscription to
    // the first. This is the whole reason the store is external rather than per-component.
    expect(bar.result.current.count).toBe(1);
    expect(bar.result.current.has('a')).toBe(true);
  });

  it('returns the same array between reads, so useSyncExternalStore cannot loop', () => {
    window.localStorage.setItem(KEY, JSON.stringify(['a']));
    const { result, rerender } = renderHook(() => useWishlist());
    const first = result.current.ids;
    rerender();
    expect(result.current.ids).toBe(first);
  });

  it('survives a stored value that is not a list', () => {
    window.localStorage.setItem(KEY, '{"not":"an array"}');
    const { result } = renderHook(() => useWishlist());
    expect(result.current.ids).toEqual([]);
  });

  it('survives stored text that is not JSON at all', () => {
    window.localStorage.setItem(KEY, 'what even is this');
    const { result } = renderHook(() => useWishlist());
    expect(result.current.ids).toEqual([]);
  });

  it('drops entries that are not usable ids rather than rendering a blank card', () => {
    window.localStorage.setItem(KEY, JSON.stringify(['a', '', null, 7, { id: 'b' }, 'c']));
    const { result } = renderHook(() => useWishlist());
    expect(result.current.ids).toEqual(['a', 'c']);
  });

  it('reads as empty when the browser refuses storage, instead of throwing', () => {
    // A private window, or site data blocked. `getItem` throws rather than returning null.
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('access denied');
    });
    const { result } = renderHook(() => useWishlist());
    expect(result.current.ids).toEqual([]);
    expect(result.current.count).toBe(0);
  });

  it('still responds for this page view when the write fails', () => {
    // Quota exceeded. The heart must still fill; it simply will not survive a reload, and
    // an error toast for a feature nobody asked to be durable would be worse than silence.
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('quota exceeded');
    });
    const { result } = renderHook(() => useWishlist());
    expect(() => act(() => result.current.toggle('a'))).not.toThrow();
  });

  it('picks up a change made in another tab', () => {
    const { result } = renderHook(() => useWishlist());
    act(() => {
      window.localStorage.setItem(KEY, JSON.stringify(['from-another-tab']));
      // `storage` is what the browser fires in the tabs that did not write.
      window.dispatchEvent(new Event('storage'));
    });
    expect(result.current.ids).toEqual(['from-another-tab']);
  });
});

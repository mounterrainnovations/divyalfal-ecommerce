/**
 * The category band.
 *
 * Most of what the restyle changed is shape and spacing — an arch instead of a circle, a grid
 * instead of a scroll rail, a pill straddling the tile's lower edge — and jsdom measures none
 * of it. What it *can* hold are the four things the band must not lose while the look is being
 * argued about:
 *
 *  - a tile links by its display name, because that name IS the `/products?categories=` filter
 *    value; a slug invented here would link to a filter that matches nothing, silently;
 *  - the stored list drives it, and tiles the owner has hidden do not render;
 *  - all six hidden draws no section at all, rather than a masthead over an empty grid;
 *  - the `sizes` hint matches the slot the tiles actually occupy. This is the regression most
 *    worth pinning: the hint was written for a 144px circle and survived the tiles growing to
 *    ~300px, which costs nobody a test failure and everybody a blurry upscale.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, render, screen, waitFor } from '@testing-library/react';
import Categories from './categories';
import { DEFAULT_CATEGORY_TILES } from '@/lib/content/showcase';

function answer(body: unknown) {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
  });
}

beforeEach(() => {
  // Nothing stored: the hook keeps its defaults, which are what the live site shows.
  vi.stubGlobal('fetch', vi.fn(async () => answer({})));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe('Categories', () => {
  it('links each tile by its display name, which is the filter value', () => {
    render(<Categories />);
    for (const tile of DEFAULT_CATEGORY_TILES) {
      expect(screen.getByRole('link', { name: tile.name })).toHaveAttribute(
        'href',
        `/products?categories=${encodeURIComponent(tile.name)}`
      );
    }
  });

  it('keeps the arrow out of the link name, so the name stays the filter value', () => {
    render(<Categories />);
    // The pill draws a "→" beside the name. Were it text rather than an `aria-hidden` icon,
    // every link would announce as "Sarees →" and the query above would stop matching.
    const link = screen.getByRole('link', { name: 'Sarees' });
    expect(link).toHaveAccessibleName('Sarees');
  });

  it('tells next/image how wide the arch tiles really are', () => {
    const { container } = render(<Categories />);
    const images = Array.from(container.querySelectorAll('img'));
    expect(images).toHaveLength(DEFAULT_CATEGORY_TILES.length);
    for (const image of images) {
      /*
       * 2-up below sm, 3-up to lg, 4-up to xl, then six across — scaling with the viewport
       * until the band's 1600px measure caps them at 240px.
       *
       * This assertion earns its keep: the hint is derived from the measure and the column
       * counts, so widening the band (which is what took the tiles from 186px to 240px)
       * invalidates it silently. A stale hint costs a blurry upscale and no test failure,
       * which is exactly how `SIZES.avatar` came to be describing a 144px circle long after
       * this section had stopped drawing one. The derivation table lives in `categories.tsx`.
       */
      expect(image.getAttribute('sizes')).toBe(
        '(max-width: 639px) 48vw, (max-width: 1023px) 31vw, (max-width: 1279px) 23vw, ' +
          '(max-width: 1599px) 15vw, 240px'
      );
      // The photograph is decoration for the name in the pill beneath it; a filled `alt` made
      // the link announce as "Sarees Sarees".
      expect(image).toHaveAttribute('alt', '');
    }
  });

  it('drops the tiles the owner has hidden', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        answer({
          categories: DEFAULT_CATEGORY_TILES.map(tile => ({
            ...tile,
            visible: tile.name !== 'Western',
          })),
        })
      )
    );
    render(<Categories />);
    await waitFor(() =>
      expect(screen.queryByRole('link', { name: 'Western' })).not.toBeInTheDocument()
    );
    expect(screen.getByRole('link', { name: 'Sarees' })).toBeInTheDocument();
  });

  it('draws no section at all when every tile is hidden', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async () =>
        answer({
          categories: DEFAULT_CATEGORY_TILES.map(tile => ({ ...tile, visible: false })),
        })
      )
    );
    const { container } = render(<Categories />);
    // A masthead reading "Shop by Category" above nothing is worse than no band, so the
    // component returns null rather than an empty grid.
    await waitFor(() =>
      expect(screen.queryByRole('heading', { name: /Shop by Category/i })).not.toBeInTheDocument()
    );
    expect(container).toBeEmptyDOMElement();
  });
});

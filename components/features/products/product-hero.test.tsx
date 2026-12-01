/**
 * The photograph mosaic.
 *
 * The layout rule is the interesting part and it is pure, so most of this file tests the
 * function rather than the markup. The one thing worth asserting about the markup is the alt
 * text: every tile is the same garment, so repeating its name on each one would be noise, and
 * getting that wrong is invisible until someone listens to the page.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import ProductHero, { galleryTiles } from './product-hero';
import { DEFAULT_IMAGE_FALLBACK } from '@/lib/common/product-interfaces';

afterEach(cleanup);

const shape = (photos: string[]) => galleryTiles(photos).map(tile => (tile.wide ? 'wide' : 'half'));
const photoList = (count: number) =>
  Array.from({ length: count }, (_, index) => `/collection/${index + 1}.png`);

describe('galleryTiles', () => {
  it("runs half, half, wide — the reference shop's rhythm", () => {
    expect(shape(photoList(3))).toEqual(['half', 'half', 'wide']);
    expect(shape(photoList(6))).toEqual(['half', 'half', 'wide', 'half', 'half', 'wide']);
  });

  it('never leaves a lone half-width tile with a hole beside it', () => {
    // A half-width photograph with empty paper to its right reads as a failed image rather
    // than a layout, so a trailing tile with no partner spans the column instead.
    expect(shape(photoList(1))).toEqual(['wide']);
    expect(shape(photoList(4))).toEqual(['half', 'half', 'wide', 'wide']);
    expect(shape(photoList(7))).toEqual([
      'half',
      'half',
      'wide',
      'half',
      'half',
      'wide',
      'wide',
    ]);
  });

  it('pairs a two-photograph garment side by side, which is most of this shop', () => {
    // Every garment in the catalogue has one photograph or two.
    expect(shape(photoList(2))).toEqual(['half', 'half']);
    expect(shape(photoList(5))).toEqual(['half', 'half', 'wide', 'half', 'half']);
  });

  it('falls back to the shared placeholder rather than an empty half-page', () => {
    expect(galleryTiles([])).toEqual([{ src: DEFAULT_IMAGE_FALLBACK, wide: true }]);
    // A photos array of blanks is the same situation as no photos at all.
    expect(galleryTiles(['', '   '])).toEqual([{ src: DEFAULT_IMAGE_FALLBACK, wide: true }]);
  });

  it('keeps the photographs in the order the shop uploaded them', () => {
    expect(galleryTiles(photoList(3)).map(tile => tile.src)).toEqual(photoList(3));
  });
});

describe('ProductHero', () => {
  it('renders every photograph, with the garment named exactly once', () => {
    render(<ProductHero photos={photoList(3)} productName="Neelam Frill Lehenga" />);
    const images = screen.getAllByRole('presentation', { hidden: true });
    // `getAllByRole('img')` would return only the named one, which is the point: the other two
    // are decorative repeats of the same garment.
    expect(screen.getAllByAltText('Neelam Frill Lehenga')).toHaveLength(1);
    expect(images.length + 1).toBe(3);
  });

  it('ships no gallery state: there are no previous/next controls to tap', () => {
    // The carousel it replaced put the second photograph of a two-photograph garment behind
    // a button, which most visitors never pressed.
    render(<ProductHero photos={photoList(2)} productName="Neelam Frill Lehenga" />);
    expect(screen.queryByRole('button')).toBeNull();
  });
});

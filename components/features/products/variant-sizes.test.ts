/**
 * Sizes derived from `ProductVariant` rows.
 *
 * The cases below are the shop's real data first and the awkward shapes second. Two of the
 * fifteen products have variants at all: the Banarasi Red Silk Saree in XS/S/M/L with one XS
 * left, and the Midnight Silk Saree in S/M/L plus a `Custom` row carrying 999. Both are
 * exercised verbatim, because both have already been got wrong once — the page used to show
 * ten letters that matched neither.
 */
import { describe, expect, it } from 'vitest';
import {
  MADE_TO_ORDER_LABEL,
  MADE_TO_ORDER_SIZE,
  sizeOptions,
  variantSizeLine,
} from './variant-sizes';

/** The Banarasi Red Silk Saree, as the rows come back: alphabetical and therefore useless. */
const BANARASI = [
  { size: 'L', stock: 10 },
  { size: 'M', stock: 8 },
  { size: 'S', stock: 7 },
  { size: 'XS', stock: 1 },
];

/** The Midnight Silk Saree, which is where the 999 lives. */
const MIDNIGHT = [
  { size: 'S', stock: 10 },
  { size: 'M', stock: 10 },
  { size: 'L', stock: 10 },
  { size: MADE_TO_ORDER_SIZE, stock: 999 },
];

describe('sizeOptions', () => {
  it('puts the letter sizes in garment order rather than the order the database returns', () => {
    expect(sizeOptions(BANARASI).map(option => option.size)).toEqual(['XS', 'S', 'M', 'L']);
  });

  it('invents nothing: a garment is offered in exactly the sizes it has rows for', () => {
    const offered = sizeOptions(BANARASI).map(option => option.size);
    // The ten sizes the page used to hard-code, four of which this garment has.
    for (const absent of ['XL', '2XL', '3XL', '4XL', '5XL', '6XL']) {
      expect(offered).not.toContain(absent);
    }
  });

  it('returns nothing at all for a garment with no variant rows', () => {
    // Thirteen of the fifteen products. The caller must render no size row, not a default set.
    expect(sizeOptions([])).toEqual([]);
  });

  it('marks a size with no stock unavailable, keeping it visible', () => {
    const options = sizeOptions([
      { size: 'S', stock: 4 },
      { size: 'M', stock: 0 },
    ]);
    expect(options.map(option => [option.size, option.available])).toEqual([
      ['S', true],
      ['M', false],
    ]);
  });

  it('treats a negative stock as gone rather than subtracting it from a sibling row', () => {
    const options = sizeOptions([
      { size: 'M', stock: -3 },
      { size: 'M', stock: 2 },
    ]);
    expect(options).toEqual([{ size: 'M', label: 'M', available: true, madeToOrder: false }]);
  });

  it('merges the rows of one size across colours and adds their stock', () => {
    // `ProductVariant` is keyed by size AND colour, so one garment can hold two M rows. The
    // question the page asks is "can I get an M", so a sold-out red M must not hide a navy one.
    const options = sizeOptions([
      { size: 'M', stock: 0 },
      { size: 'M', stock: 3 },
      { size: 'L', stock: 0 },
    ]);
    expect(options).toEqual([
      { size: 'M', label: 'M', available: true, madeToOrder: false },
      { size: 'L', label: 'L', available: false, madeToOrder: false },
    ]);
  });

  it('labels the Custom row in words, flags it, and never exposes its 999', () => {
    const options = sizeOptions(MIDNIGHT);
    expect(options.map(option => option.label)).toEqual(['S', 'M', 'L', MADE_TO_ORDER_LABEL]);
    const custom = options[3];
    expect(custom).toEqual({
      size: MADE_TO_ORDER_SIZE,
      label: MADE_TO_ORDER_LABEL,
      available: true,
      madeToOrder: true,
    });
    // The sentinel is a stock count only in the column it is stored in. Nothing derived from
    // it may carry the number, or a page prints "999 in stock" under a hand-finished saree.
    expect(JSON.stringify(options)).not.toContain('999');
  });

  it('keeps made-to-measure last however the rows arrive', () => {
    const options = sizeOptions([
      { size: MADE_TO_ORDER_SIZE, stock: 999 },
      { size: 'XS', stock: 2 },
    ]);
    expect(options.map(option => option.size)).toEqual(['XS', MADE_TO_ORDER_SIZE]);
  });

  it('reads XXL and 2XL as one size written two ways, keeping the shop its spelling', () => {
    const options = sizeOptions([
      { size: 'XXL', stock: 1 },
      { size: 'M', stock: 1 },
    ]);
    expect(options.map(option => option.size)).toEqual(['M', 'XXL']);
  });

  it('sorts numeric sizes numerically, and after the letters', () => {
    const options = sizeOptions([
      { size: '40', stock: 1 },
      { size: '8', stock: 1 },
      { size: 'M', stock: 1 },
    ]);
    expect(options.map(option => option.size)).toEqual(['M', '8', '40']);
  });

  it('leaves a size system it does not recognise in the order the shop typed it', () => {
    const options = sizeOptions([
      { size: 'Free size', stock: 1 },
      { size: 'As per measurement', stock: 1 },
    ]);
    expect(options.map(option => option.size)).toEqual(['Free size', 'As per measurement']);
  });

  it('drops a blank size name, which is not a size anyone can choose', () => {
    expect(sizeOptions([{ size: '  ', stock: 5 }])).toEqual([]);
  });
});

describe('variantSizeLine', () => {
  it('lists only the sizes that can actually be had', () => {
    expect(
      variantSizeLine([
        { size: 'S', stock: 2 },
        { size: 'M', stock: 0 },
        { size: 'L', stock: 1 },
      ])
    ).toBe('S, L');
  });

  it('says "Made to measure" rather than "Custom"', () => {
    expect(variantSizeLine(MIDNIGHT)).toBe(`S, M, L, ${MADE_TO_ORDER_LABEL}`);
  });

  it('is null — no line at all — for a garment with no rows or nothing available', () => {
    // A card that said "No sizes listed" would be drawing attention to an absence.
    expect(variantSizeLine([])).toBeNull();
    expect(variantSizeLine([{ size: 'M', stock: 0 }])).toBeNull();
  });
});

/**
 * Shop by Style, and the card it shares with "Explore Our Collection".
 *
 * Three things are worth pinning here, none of them the price *formatting* —
 * `lib/utils/price` owns that and has its own tests:
 *
 *  1. WHICH garments get a price line at all. Both sections fall back to placeholders
 *     carrying `price: 0`, and the whole bug class is printing "₹0" under a couture lehenga.
 *  2. The row-height mechanism, because the symptom is a layout difference no assertion in
 *     jsdom can see.
 *  3. That the card's own link never contains the bag's. The HTML parser splits nested
 *     anchors, so markup shaped that way hydrates against a tree React did not render — and
 *     nothing in the rendered output says so unless a test looks.
 *
 * The card's tests live here rather than beside it because this section is its first and
 * busiest caller, and because `components/features/products/` has no test file of its own.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import ShopByStyle, { styleCardPrice } from './shop-by-style';
import { ShowcaseCard } from '@/components/features/products/showcase-card';

describe('styleCardPrice', () => {
  it('formats a real garment with the shared formatter', () => {
    expect(styleCardPrice({ price: 19500 })).toEqual({
      display: '₹19,500',
      compareAt: null,
      onSale: false,
    });
  });

  it('shows the sale price with the original to strike through', () => {
    expect(styleCardPrice({ price: 10000, sale: true, salePrice: 6000 })).toEqual({
      display: '₹6,000',
      compareAt: '₹10,000',
      onSale: true,
    });
  });

  // The admin form accepts "0" as a sale price, and a free lehenga is not what it meant.
  it('ignores a flagged sale with no usable sale price', () => {
    expect(styleCardPrice({ price: 10000, sale: true, salePrice: 0 })).toMatchObject({
      display: '₹10,000',
      onSale: false,
    });
    expect(styleCardPrice({ price: 10000, sale: true, salePrice: 12000 })).toMatchObject({
      display: '₹10,000',
      onSale: false,
    });
  });

  it('gives a placeholder no price at all rather than inventing one', () => {
    expect(styleCardPrice({ price: 0, isMock: true })).toBeNull();
    // Even a placeholder that somehow carried a number stays priceless: it is not a garment.
    expect(styleCardPrice({ price: 9999, isMock: true })).toBeNull();
  });

  it('gives a real garment with an unusable price no price line either', () => {
    expect(styleCardPrice({ price: 0 })).toBeNull();
    expect(styleCardPrice({ price: Number.NaN })).toBeNull();
    expect(styleCardPrice({ price: -1 })).toBeNull();
    // A garment whose price never arrived — the field is optional on the card's own shape.
    expect(styleCardPrice({})).toBeNull();
  });
});

const TWO_GARMENTS = {
  shopByStyle: [
    {
      id: 'p1',
      name: 'Ochre Indo-Western Pleated Set',
      price: 19500,
      sale: false,
      image: '/shop-by-style/f1.png',
      photos: ['/shop-by-style/f1.png', '/shop-by-style/b1.png'],
    },
    {
      id: 'p2',
      name: 'Banarasi Red Silk Saree',
      price: 10000,
      sale: true,
      salePrice: 6000,
      image: '/shop-by-style/f2.png',
      photos: ['/shop-by-style/f2.png'],
    },
  ],
};

function answer(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'content-type': 'application/json' },
  });
}

beforeEach(() => {
  vi.stubGlobal('fetch', vi.fn(async () => answer(TWO_GARMENTS)));
  // The heart writes to `localStorage`; a saved garment must not leak into the next test.
  window.localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('ShopByStyle', () => {
  it('prints a price under every real garment', async () => {
    render(<ShopByStyle />);
    expect(await screen.findByText('₹19,500')).toBeInTheDocument();
    expect(screen.getByText('₹6,000')).toBeInTheDocument();
  });

  it('strikes through the original beside the sale price, and says so out loud', async () => {
    render(<ShopByStyle />);
    const original = await screen.findByLabelText('Was ₹10,000');
    expect(original).toHaveTextContent('₹10,000');
    expect(original).toHaveClass('line-through');
    // The garment that is not on sale has no struck-through second number.
    expect(screen.queryByLabelText('Was ₹19,500')).not.toBeInTheDocument();
  });

  it('leaves the placeholder tier priceless rather than printing ₹0', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ shopByStyle: [] })));
    render(<ShopByStyle />);
    // The four placeholders arrive, named, and not one of them carries a number.
    expect(await screen.findByText('Banarasi Anarkali Suit')).toBeInTheDocument();
    expect(screen.queryByText('₹0')).not.toBeInTheDocument();
    expect(screen.queryByText(/₹/)).not.toBeInTheDocument();
  });

  /**
   * The cards sit in a stretched row, so each one must fill the height it is handed instead of
   * sizing itself to its own content — otherwise the row's bottom edge goes ragged as soon as
   * one garment is on sale and one is not. This asserts the mechanism, because the symptom is
   * a layout difference no assertion in jsdom can see.
   *
   * The chain matters, and it is the chain a browser measurement corrected: the row stretches
   * its items, the item is the track wrapper, and the card fills the wrapper with `h-full`.
   * Put the card in the row directly and its own `h-full` cancels the stretch — a flex item is
   * stretched only while its cross size is `auto`.
   */
  it('lets every card fill the row height so a sale line cannot make the row ragged', async () => {
    render(<ShopByStyle />);
    // The card's root is the element holding its link, not the link itself; see the card.
    const card = (await screen.findByRole('link', { name: 'Ochre Indo-Western Pleated Set' }))
      .parentElement;
    expect(card).toHaveClass('flex', 'h-full', 'flex-col');
    expect(card?.querySelector('.flex-1')).toBeTruthy();
    const track = card?.parentElement;
    expect(track?.className).toContain('shrink-0');
    expect(track?.parentElement).toHaveClass('items-stretch');
  });

  it('falls back to the placeholder tier when the request fails', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => answer({ error: 'nope' }, 500)));
    vi.spyOn(console, 'error').mockImplementation(() => {});
    render(<ShopByStyle />);
    await waitFor(() => expect(screen.getByText('Banarasi Anarkali Suit')).toBeInTheDocument());
    expect(screen.queryByText(/₹/)).not.toBeInTheDocument();
  });

  it('offers the prev/next arrows disabled rather than absent at the ends', async () => {
    render(<ShopByStyle />);
    await screen.findByText('₹19,500');
    // jsdom lays nothing out, so the rail measures as a single page: both ends at once.
    expect(screen.getByRole('button', { name: 'Previous garments' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'More garments' })).toBeDisabled();
  });
});

describe('ShowcaseCard', () => {
  const GARMENT = {
    id: 'p1',
    name: 'Ochre Indo-Western Pleated Set',
    image: '/shop-by-style/f1.png',
    backImage: '/shop-by-style/b1.png',
    price: 19500,
  };

  it('gives the heart and the bag the names card-actions promises', () => {
    render(<ShowcaseCard product={GARMENT} />);

    // Not "add to bag": this shop takes enquiries, and the accessible name says what will
    // actually happen when the maroon bag is used.
    const bag = screen.getByRole('link', { name: 'Enquire about Ochre Indo-Western Pleated Set' });
    expect(bag).toHaveAttribute(
      'href',
      '/contact-us?product=p1&name=Ochre%20Indo-Western%20Pleated%20Set'
    );
    expect(screen.getByRole('button', { name: 'Save Ochre Indo-Western Pleated Set' })).toBeTruthy();
  });

  /**
   * The nested-anchor trap. The bag is a link and the card used to want to be one too; an
   * anchor inside an anchor is closed by the HTML parser, which turns server-rendered markup
   * into a shape React never rendered. The card's click target is a stretched overlay instead,
   * and this is the assertion that keeps it that way.
   */
  it('never nests the bag inside the card link', () => {
    render(<ShowcaseCard product={GARMENT} />);
    expect(document.querySelectorAll('a a')).toHaveLength(0);
    expect(screen.getByRole('link', { name: GARMENT.name })).toHaveAttribute('href', '/product/p1');
  });

  it('saves the garment when the heart is used, without following the card link', () => {
    render(<ShowcaseCard product={GARMENT} />);
    const heart = screen.getByRole('button', { name: 'Save Ochre Indo-Western Pleated Set' });
    expect(heart).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(heart);

    expect(
      screen.getByRole('button', {
        name: 'Remove Ochre Indo-Western Pleated Set from your saved pieces',
      })
    ).toHaveAttribute('aria-pressed', 'true');
  });

  it('shows the sale price with the original struck through beside it', () => {
    render(<ShowcaseCard product={{ ...GARMENT, price: 10000, sale: true, salePrice: 6000 }} />);
    expect(screen.getByText('₹6,000')).toBeInTheDocument();
    expect(screen.getByLabelText('Was ₹10,000')).toHaveClass('line-through');
  });

  it('gives a placeholder no price, no heart and nothing to enquire about', () => {
    render(<ShowcaseCard product={{ ...GARMENT, price: 0, isMock: true }} />);
    expect(screen.getByText(GARMENT.name)).toBeInTheDocument();
    expect(screen.queryByText(/₹/)).not.toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
    // Not a garment, so nothing on it links anywhere — including the card itself.
    expect(screen.queryByRole('link')).not.toBeInTheDocument();
  });

  /**
   * `explore.tsx`'s placeholders carry the owner's sentences where a price would be. The card
   * prints the sentence and keeps it away from the formatter, which is the difference between
   * showing that copy and showing "₹NaN".
   */
  it('prints a placeholder note in place of a price it must not invent', () => {
    const note = 'Auspicious elegance in every thread.';
    render(<ShowcaseCard product={{ ...GARMENT, price: 0, isMock: true, note }} />);
    expect(screen.getByText(note)).toBeInTheDocument();
    expect(screen.queryByText(/₹/)).not.toBeInTheDocument();
  });
});

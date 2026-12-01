/**
 * The product page's detail column.
 *
 * WHAT THIS FILE IS REALLY FOR. The column shipped for months telling visitors things that were
 * not true, and every one of those is pinned below so it cannot come back:
 *
 *   - ten hard-coded sizes on every garment in the shop, with XS pre-selected;
 *   - a size row drawn for garments the studio has published no sizes for;
 *   - "free shipping above Rs. 5,000" and "express options at checkout", on a shop with no
 *     stated rate and no checkout;
 *   - a "Contact Us" button whose href was a bare `/contact-us`, so the enquiry arrived empty.
 *
 * The source-text assertion near the top is deliberate and not a substitute for a behavioural
 * one: the ten-size array could be reintroduced beside the real sizes and every rendering
 * assertion would still pass while the page lied again.
 */
import { readFileSync } from 'node:fs';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import ProductDetails from './product-details';
import { MADE_TO_ORDER_LABEL, MADE_TO_ORDER_SIZE } from './variant-sizes';
import type { SizeChart } from '@/lib/content/size-charts';
import type { Product } from '@/types';

afterEach(cleanup);

/** The shop's one garment with a full size run, as its rows actually read. */
const SAREE: Product = {
  id: '713011fb-667f-4f54-a867-3334aa815f7c',
  name: 'Banarasi Red Silk Saree',
  price: 19500,
  image: '/collection/1.png',
  photos: ['/collection/1.png'],
  category: 'Sarees',
  specifications: '<p>Handwoven Banarasi silk with a zari border.</p>',
};

const BANARASI_VARIANTS = [
  { size: 'L', stock: 10 },
  { size: 'M', stock: 8 },
  { size: 'S', stock: 7 },
  { size: 'XS', stock: 1 },
];

const CHART: SizeChart = {
  id: 'chart-1',
  slug: 'saree-blouse',
  name: 'Saree blouse',
  note: 'All measurements in inches.',
  columns: ['Size', 'Bust', 'Waist'],
  rows: [
    ['S', '34', '28'],
    ['M', '36', '30'],
  ],
  categories: ['SAREE'],
  visible: true,
};

const enquiryLink = () => screen.getByRole('link', { name: /Enquire about this piece/i });

describe('ProductDetails sizes', () => {
  it('declares no list of sizes of its own anywhere in its source', () => {
    /*
     * A behavioural assertion cannot catch this on its own: the ten-size array could be
     * reintroduced beside the real variants, used as a fallback for the thirteen products
     * without rows, and every rendering test below would still pass while the page lied
     * again. So this reads the source and refuses the shape of the bug — a literal size list
     * in this module — rather than any particular spelling of it. The module's own comment
     * quotes the old array to explain what was removed, so the comments are stripped before
     * the match: this is an assertion about code, and the explanation of a deleted bug must
     * stay free to name it.
     *
     * Read from the repository root, which is vitest's working directory; `import.meta.url`
     * is not a file URL once the file has been through the transform pipeline.
     */
    const source = readFileSync('components/features/products/product-details.tsx', 'utf8');
    const code = source.replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\/\/.*$/gm, '');
    expect(code).not.toMatch(/const\s+sizes\s*=\s*\[/);
    expect(code).not.toMatch(/\[\s*'XS'\s*,/);
    expect(code).not.toMatch(/useState\('XS'\)/);
    // The stripping must not have emptied the file, or this test passes on nothing.
    expect(code).toContain('ProductDetails');
  });

  it('offers exactly the sizes the garment has variants for, in garment order', () => {
    render(<ProductDetails product={SAREE} variants={BANARASI_VARIANTS} />);
    const group = screen.getByRole('radiogroup', { name: 'Select size' });
    expect(within(group).getAllByRole('radio').map(radio => radio.getAttribute('value'))).toEqual([
      'XS',
      'S',
      'M',
      'L',
    ]);
    // The six of the old ten this garment does not have.
    for (const invented of [/^XL$/, /2XL/, /3XL/, /4XL/, /5XL/, /6XL/]) {
      expect(screen.queryByRole('radio', { name: invented })).toBeNull();
    }
  });

  it('arrives with nothing chosen, and asks for a choice', () => {
    // The old column pre-selected XS: a claim the visitor had picked a size.
    render(<ProductDetails product={SAREE} variants={BANARASI_VARIANTS} />);
    for (const radio of screen.getAllByRole('radio')) expect(radio).not.toBeChecked();
    expect(screen.getByText(/Choose a size and your enquiry will mention it/i)).toBeInTheDocument();
  });

  it('renders no size row and says made-to-measure when the garment has no variants', () => {
    // Thirteen of the fifteen products. This is the live case for almost the whole shop.
    render(<ProductDetails product={SAREE} variants={[]} />);
    expect(screen.queryByRole('radiogroup')).toBeNull();
    expect(screen.queryByRole('radio')).toBeNull();
    expect(screen.queryByText('Select size')).toBeNull();
    expect(screen.getByText(/made to your measurements/i)).toBeInTheDocument();
  });

  it('shows an out-of-stock size but will not let anyone select it', () => {
    render(
      <ProductDetails
        product={SAREE}
        variants={[
          { size: 'S', stock: 3 },
          { size: 'M', stock: 0 },
        ]}
      />
    );
    const soldOut = screen.getByRole('radio', { name: /^M/ });
    expect(soldOut).toBeDisabled();
    // The strike-through is the sighted signal and `disabled` the programmatic one; this is
    // the spoken one, without which a reader has no idea why the control does nothing.
    expect(soldOut).toHaveAccessibleName(/unavailable/);
    expect(screen.getByRole('radio', { name: 'S' })).toBeEnabled();
  });

  it('calls the Custom row "Made to measure" and never prints its 999', () => {
    const { container } = render(
      <ProductDetails
        product={SAREE}
        variants={[
          { size: 'S', stock: 10 },
          { size: MADE_TO_ORDER_SIZE, stock: 999 },
        ]}
      />
    );
    expect(screen.getByRole('radio', { name: MADE_TO_ORDER_LABEL })).toBeEnabled();
    expect(screen.queryByRole('radio', { name: MADE_TO_ORDER_SIZE })).toBeNull();
    expect(container.textContent).not.toContain('999');
  });
});

describe('ProductDetails enquiry', () => {
  it('carries the garment into the enquiry even before a size is chosen', () => {
    render(<ProductDetails product={SAREE} variants={BANARASI_VARIANTS} />);
    const href = enquiryLink().getAttribute('href') ?? '';
    const query = new URLSearchParams(href.split('?')[1]);
    expect(query.get('product')).toBe(SAREE.id);
    expect(query.get('name')).toBe(SAREE.name);
    // Nothing is gated on a size, so the link works without one — it just says less.
    expect(query.has('size')).toBe(false);
  });

  it('adds the chosen size to the enquiry URL and says so under the button', async () => {
    render(<ProductDetails product={SAREE} variants={BANARASI_VARIANTS} />);
    await userEvent.click(screen.getByRole('radio', { name: 'M' }));

    const query = new URLSearchParams((enquiryLink().getAttribute('href') ?? '').split('?')[1]);
    expect(query.get('product')).toBe(SAREE.id);
    expect(query.get('name')).toBe(SAREE.name);
    expect(query.get('size')).toBe('M');
    expect(screen.getByText('Your enquiry will mention size M.')).toBeInTheDocument();
  });

  it('sends the stored size name, not the label, so the studio reads its own word', async () => {
    render(
      <ProductDetails product={SAREE} variants={[{ size: MADE_TO_ORDER_SIZE, stock: 999 }]} />
    );
    await userEvent.click(screen.getByRole('radio', { name: MADE_TO_ORDER_LABEL }));
    const query = new URLSearchParams((enquiryLink().getAttribute('href') ?? '').split('?')[1]);
    expect(query.get('size')).toBe(MADE_TO_ORDER_SIZE);
    expect(
      screen.getByText('Your enquiry will ask for this piece to be made to your measurements.')
    ).toBeInTheDocument();
  });

  it('does not ask for a choice that cannot be made when every size is gone', () => {
    render(<ProductDetails product={SAREE} variants={[{ size: 'M', stock: 0 }]} />);
    expect(screen.queryByText(/Choose a size/i)).toBeNull();
    expect(screen.getByText(/None of the listed sizes is available/i)).toBeInTheDocument();
  });

  it('promises no basket and no checkout anywhere on the column', () => {
    render(<ProductDetails product={SAREE} variants={BANARASI_VARIANTS} />);
    const text = document.body.textContent ?? '';
    for (const absent of [/add to bag/i, /add to cart/i, /checkout/i, /secure payment/i]) {
      expect(text).not.toMatch(absent);
    }
  });
});

describe('ProductDetails trust badges', () => {
  it('renders no shipping claim while the shop has stated no rate', () => {
    // The production state: all four `shipping.*` keys unset.
    render(<ProductDetails product={SAREE} variants={[]} settings={{}} />);
    expect(screen.queryByText('Shipping')).toBeNull();
    expect(screen.getByText(/Delivery is quoted per piece/i)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Returns accepted/ })).toBeInTheDocument();
  });

  it("renders the shipping badge in the shop's own figures once they exist", () => {
    render(
      <ProductDetails
        product={SAREE}
        variants={[]}
        settings={{ 'shipping.freeOver': '5000', 'shipping.standardRate': '99' }}
      />
    );
    expect(screen.getByText('Shipping')).toBeInTheDocument();
    expect(screen.getAllByText(/Free over ₹5,000 · Standard ₹99/).length).toBeGreaterThan(0);
    expect(screen.queryByText(/Delivery is quoted per piece/i)).toBeNull();
  });

  it('never claims free shipping above Rs. 5,000 on its own account', () => {
    // The replaced accordion said exactly that, with no setting behind it.
    render(<ProductDetails product={SAREE} variants={[]} settings={{}} />);
    const text = document.body.textContent ?? '';
    expect(text).not.toMatch(/free shipping/i);
    expect(text).not.toMatch(/5,?000/);
  });
});

describe('ProductDetails accordions', () => {
  it('renders real disclosure widgets, open by default', async () => {
    render(<ProductDetails product={SAREE} variants={[]} />);
    const description = screen.getByRole('button', { name: 'Description' });
    expect(description).toHaveAttribute('aria-expanded', 'true');

    const panelId = description.getAttribute('aria-controls');
    expect(panelId).toBeTruthy();
    const panel = document.getElementById(panelId as string);
    expect(panel).not.toBeNull();
    expect(panel).not.toHaveAttribute('hidden');
    expect(panel?.textContent).toContain('Handwoven Banarasi silk');

    await userEvent.click(description);
    expect(description).toHaveAttribute('aria-expanded', 'false');
    // The panel stays in the DOM so `aria-controls` never dangles; it is hidden instead.
    expect(panel).toHaveAttribute('hidden');
  });

  it('omits the size guide — accordion and shortcut — when no chart resolves', () => {
    // Zero charts are configured in production, so this is the live state. An empty table, or
    // a link that opened one, would be worse than no size guide at all.
    render(<ProductDetails product={SAREE} variants={BANARASI_VARIANTS} sizeChart={null} />);
    expect(screen.queryByRole('button', { name: 'Size guide' })).toBeNull();
    expect(screen.queryByRole('table')).toBeNull();
  });

  it("renders the chart inline, with the size row's shortcut opening that same one", async () => {
    render(<ProductDetails product={SAREE} variants={BANARASI_VARIANTS} sizeChart={CHART} />);

    // Two controls named "Size guide": the accordion's own header, which carries
    // `aria-expanded`, and the shortcut beside "Select size", which does not.
    const accordion = screen.getByRole('button', { name: 'Size guide', expanded: true });
    const shortcut = screen
      .getAllByRole('button', { name: 'Size guide' })
      .find(button => !button.hasAttribute('aria-expanded'));
    expect(shortcut).toBeDefined();
    expect(within(screen.getByRole('table')).getByText('Bust')).toBeInTheDocument();

    await userEvent.click(accordion);
    expect(accordion).toHaveAttribute('aria-expanded', 'false');

    await userEvent.click(shortcut as HTMLElement);
    expect(accordion).toHaveAttribute('aria-expanded', 'true');
    // The shortcut reopens the one table rather than rendering a second copy of it.
    expect(screen.getAllByRole('table')).toHaveLength(1);
  });
});

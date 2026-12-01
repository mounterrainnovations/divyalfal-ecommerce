/**
 * A card in the "Pair it with" row.
 *
 * Two things are pinned here. The size line, which must come from the related garment's own
 * variant rows and must be absent — not "no sizes listed" — for the thirteen products that have
 * none. And the nested-anchor rule: the card's click target is an anchor stretched across it,
 * and the heart is a button layered above, because an anchor containing another interactive
 * control comes back from the HTML parser as siblings and React then hydrates against a tree it
 * did not render. That failure is invisible in the rendered output unless a test looks.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { PairCard } from './pair-card';
import { MADE_TO_ORDER_SIZE } from './variant-sizes';
import type { Product } from '@/types';

afterEach(cleanup);

const LEHENGA: Product = {
  id: 'ee13e732-f503-4abd-92b9-9aa257fc7f5e',
  name: 'Neelam Frill Lehenga',
  price: 32000,
  image: '/collection/2.png',
  photos: ['/collection/2.png'],
  category: 'Lehengas',
};

describe('PairCard', () => {
  it('lists the sizes the related garment can actually be had in', () => {
    render(
      <PairCard
        product={LEHENGA}
        variants={[
          { size: 'M', stock: 2 },
          { size: 'XS', stock: 1 },
          { size: 'L', stock: 0 },
        ]}
      />
    );
    // In garment order, and the sold-out L is not among them: the line's job is to answer "is
    // this in my size" at a glance, and a listed size that is gone sends someone to a page to
    // find a struck-through button.
    expect(screen.getByText('Sizes: XS, M')).toBeInTheDocument();
  });

  it('renders no size line at all for a garment with no variant rows', () => {
    render(<PairCard product={LEHENGA} variants={[]} />);
    expect(screen.queryByText(/Sizes:/)).toBeNull();
  });

  it('says "Made to measure" rather than exposing the 999 on the Custom row', () => {
    const { container } = render(
      <PairCard product={LEHENGA} variants={[{ size: MADE_TO_ORDER_SIZE, stock: 999 }]} />
    );
    expect(screen.getByText('Sizes: Made to measure')).toBeInTheDocument();
    expect(container.textContent).not.toContain('999');
  });

  it('links to the garment and keeps the heart out of that link', () => {
    const { container } = render(<PairCard product={LEHENGA} variants={[]} />);
    const link = screen.getByRole('link', { name: LEHENGA.name });
    expect(link).toHaveAttribute('href', `/product/${LEHENGA.id}`);

    const heart = screen.getByRole('button', { name: `Save ${LEHENGA.name}` });
    expect(link.contains(heart)).toBe(false);
    // One anchor on the card, and the name is announced once rather than twice.
    expect(container.querySelectorAll('a')).toHaveLength(1);
  });

  it('prices the garment through the shared formatter', () => {
    render(<PairCard product={LEHENGA} variants={[]} />);
    expect(screen.getByText('₹32,000')).toBeInTheDocument();
  });

  it('strikes through the original only when a sale is genuine', () => {
    render(
      <PairCard product={{ ...LEHENGA, sale: true, salePrice: 24000 }} variants={[]} />
    );
    expect(screen.getByText('₹24,000')).toBeInTheDocument();
    // `aria-label` because a line-through is a visual convention a reader is not told about.
    expect(screen.getByLabelText('Was ₹32,000')).toBeInTheDocument();

    cleanup();
    // The admin form accepts 0 as a sale price, and a free lehenga is not what it meant.
    render(<PairCard product={{ ...LEHENGA, sale: true, salePrice: 0 }} variants={[]} />);
    expect(screen.getByText('₹32,000')).toBeInTheDocument();
    expect(screen.queryByLabelText(/^Was /)).toBeNull();
  });
});

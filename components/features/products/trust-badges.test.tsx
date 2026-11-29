/**
 * Which reassurances the product page is allowed to print.
 *
 * This file exists mainly to pin the two refusals. The reference shop shows "Free shipping /
 * Secure payment / Easy returns / Track your order"; this shop has no checkout and no public
 * order-tracking page, so two of those four would be untruths printed in a badge whose entire
 * purpose is to be believed. A later change that copies the reference's row by eye fails here
 * rather than on the live site.
 *
 * The third assertion class is the shipping gate. All four `shipping.*` keys are unseeded on
 * purpose and unset in production today, so the honest number of badges right now is three.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import { TrustBadges, trustBadges } from './trust-badges';

afterEach(cleanup);

const ids = (settings: Record<string, unknown>, madeToOrder = false) =>
  trustBadges({ settings, madeToOrder }).map(badge => badge.id);

describe('trustBadges', () => {
  it('never claims secure payment or order tracking, whatever the settings say', () => {
    // Neither exists in this system. There is no checkout and no page that tracks an order.
    const everything = {
      'shipping.freeOver': '5000',
      'shipping.standardRate': '99',
      'shipping.expressRate': '249',
      'shipping.note': 'Dispatched from Bhopal.',
    };
    const text = JSON.stringify(trustBadges({ settings: everything, madeToOrder: true }));
    expect(text).not.toMatch(/secure/i);
    expect(text).not.toMatch(/payment/i);
    expect(text).not.toMatch(/track/i);
  });

  it('omits the shipping badge entirely while the shop has stated no rate', () => {
    // Production today: no `shipping.*` row exists, so three badges, not four with a blank.
    expect(ids({})).toEqual(['returns', 'cancellation', 'made-to-measure']);
  });

  it('treats a blank, a zero and a non-number as "the shop has not said"', () => {
    // A ₹0 standard rate is an empty field or a promise nobody made; a freeOver of 0 would
    // mean every order qualifies, which is the mistake the settings module warns about.
    expect(ids({ 'shipping.standardRate': '' })).not.toContain('shipping');
    expect(ids({ 'shipping.standardRate': '0' })).not.toContain('shipping');
    expect(ids({ 'shipping.freeOver': 0 })).not.toContain('shipping');
    expect(ids({ 'shipping.standardRate': 'about ninety-nine' })).not.toContain('shipping');
    expect(ids({ 'shipping.standardRate': null })).not.toContain('shipping');
  });

  it('does not let a shipping note alone summon the badge', () => {
    // A note is not a rate. It can only ever add to a badge an actual figure has earned.
    expect(ids({ 'shipping.note': 'Ships worldwide.' })).not.toContain('shipping');
  });

  it("renders the shipping badge once a rate exists, in the shop's own figures", () => {
    const badges = trustBadges({
      settings: { 'shipping.freeOver': '5000', 'shipping.standardRate': 99 },
      madeToOrder: false,
    });
    const shipping = badges.find(badge => badge.id === 'shipping');
    expect(shipping).toBeDefined();
    // The label stays neutral whatever the data is; the figures live in the sub-line, so
    // adding a rate can never turn a neutral badge into a promise.
    expect(shipping?.label).toBe('Shipping');
    expect(shipping?.sub).toBe('Free over ₹5,000 · Standard ₹99');
    expect(badges).toHaveLength(4);
  });

  it("appends the shop's note to the figures rather than replacing them", () => {
    const [shipping] = trustBadges({
      settings: { 'shipping.standardRate': '99', 'shipping.note': 'Dispatched within a week.' },
      madeToOrder: false,
    });
    expect(shipping.sub).toBe('Standard ₹99 · Dispatched within a week.');
  });

  it('points the two policy badges at the pages that carry the real terms', () => {
    const badges = trustBadges({ settings: {}, madeToOrder: false });
    expect(badges.find(badge => badge.id === 'returns')?.href).toBe('/refund-policy');
    expect(badges.find(badge => badge.id === 'cancellation')?.href).toBe('/cancellation-policy');
    // The windows are not quoted here: they live on those pages and must not drift from them.
    expect(JSON.stringify(badges)).not.toMatch(/\d+\s*days?/i);
  });

  it('sharpens the made-to-measure line when the garment carries the Custom row', () => {
    const subFor = (madeToOrder: boolean) =>
      trustBadges({ settings: {}, madeToOrder }).find(badge => badge.id === 'made-to-measure')?.sub;
    expect(subFor(true)).toMatch(/your measurements/);
    expect(subFor(false)).toMatch(/on request/);
  });
});

describe('TrustBadges', () => {
  it('renders a badge with a policy page as a link and one without as plain text', () => {
    render(<TrustBadges badges={trustBadges({ settings: {}, madeToOrder: false })} />);
    expect(screen.getByRole('link', { name: /Returns accepted/ })).toHaveAttribute(
      'href',
      '/refund-policy'
    );
    // Made to measure has nowhere to link, so it is not a link with a dead `#` — the exact
    // defect the old "Size Chart" affordance on this page carried.
    expect(screen.queryByRole('link', { name: /Made to measure/ })).toBeNull();
    expect(screen.getByText('Made to measure')).toBeInTheDocument();
  });

  it('renders nothing at all rather than an empty grid', () => {
    const { container } = render(<TrustBadges badges={[]} />);
    expect(container).toBeEmptyDOMElement();
  });
});

import Link from 'next/link';
import { RotateCcw, Scissors, Truck, CalendarX, type LucideIcon } from 'lucide-react';
import { formatPrice } from '@/lib/utils/price';

/**
 * The reassurance grid under the enquiry button: four small promises in a 2x2 block.
 *
 * THE REFERENCE SHOP'S FOUR ARE NOT THIS SHOP'S FOUR, and copying them was the first thing
 * refused here. totlitales.com shows "Free shipping / Secure payment / Easy returns / Track your
 * order". Divyafal has no checkout and no public order-tracking page, so two of those four would
 * be flat untruths printed in a badge that exists specifically to be believed — and the first
 * one is a price promise the owner has not made. What this file renders instead is assembled
 * from facts the shop can point at:
 *
 *   SHIPPING       only when `shipping.standardRate`, `shipping.expressRate` or
 *                  `shipping.freeOver` has actually been typed into Settings. All three are
 *                  deliberately unseeded (see `lib/repositories/settings.ts`: "a shipping price
 *                  is money"), all three are unset in production today, and an unset key means
 *                  the shop has not said — so today there is no shipping badge at all.
 *   RETURNS        `/refund-policy` is a real page with real stated terms. The badge links to it
 *                  rather than quoting the window, so the number cannot drift from the page.
 *   CANCELLATIONS  `/cancellation-policy`, same reasoning.
 *   MADE TO MEASURE  true of this house, and the `Custom` variant row is the shop saying so in
 *                  its own data.
 *
 * REFUSED, and worth naming so nobody adds them back by eye: **Secure payment** (nothing is
 * paid here — the button opens an enquiry) and **Track your order** (there is no order, and no
 * page that would track one).
 *
 * THE GRID ADAPTS BECAUSE THE COUNT IS NOT FIXED. Three badges today, four the day a rate is
 * typed. A layout hard-coded to four would leave a hole in the corner, and the temptation then
 * is to fill the hole with a claim.
 */

export interface TrustBadge {
  id: string;
  /** The bold line. Short enough to survive a 2-up grid at 390px. */
  label: string;
  /** The grey line under it. */
  sub: string;
  /** Where the fact is written down in full, when it is written down somewhere. */
  href?: string;
  icon: LucideIcon;
}

/**
 * A money setting as a number, or null when the shop has not stated one.
 *
 * The `shipping.*` keys live in a JSON column and the Settings screen round-trips them as the
 * strings its fields hold, so "99" and 99 both arrive here and both mean ninety-nine rupees.
 * Zero and below are refused along with everything unparseable: a ₹0 standard rate is either a
 * blank field or a free-delivery promise nobody made, and a `freeOver` of 0 would mean every
 * order qualifies — the exact mistake the settings module warns about in writing.
 */
function statedAmount(value: unknown): number | null {
  if (typeof value === 'number') return Number.isFinite(value) && value > 0 ? value : null;
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  if (trimmed.length === 0) return null;
  const numeric = Number(trimmed);
  return Number.isFinite(numeric) && numeric > 0 ? numeric : null;
}

/** A free-text setting, or null. Whitespace is not a note. */
function statedText(value: unknown): string | null {
  if (typeof value !== 'string') return null;
  const trimmed = value.trim();
  return trimmed.length > 0 ? trimmed : null;
}

/**
 * The badges that are true for this garment, in reading order.
 *
 * `settings` is whatever `getSettings()` returned — the raw key/value map, missing keys and all.
 * It is read by key here rather than being reshaped upstream so that "the key is absent" and
 * "the key is blank" stay the same thing all the way to the decision, which is what keeps an
 * unset rate from becoming a zero somewhere in between.
 */
export function trustBadges({
  settings,
  madeToOrder,
}: {
  settings: Record<string, unknown>;
  /** Whether this garment carries the `Custom` variant, which changes only the sub-line. */
  madeToOrder: boolean;
}): TrustBadge[] {
  const badges: TrustBadge[] = [];

  const freeOver = statedAmount(settings['shipping.freeOver']);
  const standard = statedAmount(settings['shipping.standardRate']);
  const express = statedAmount(settings['shipping.expressRate']);
  const note = statedText(settings['shipping.note']);

  /*
   * One badge labelled "Shipping" whose sub-line lists whichever figures exist, rather than a
   * label that changes with the data ("Free shipping over X" when a threshold happens to be
   * set). The label is then always exactly as true as the page, and adding a rate later can
   * only lengthen the sub-line — it can never turn a neutral badge into a promise.
   *
   * A note on its own is not a rate, so it cannot summon the badge; it only ever adds to one.
   */
  if (freeOver || standard || express) {
    const facts = [
      freeOver ? `Free over ${formatPrice(freeOver)}` : null,
      standard ? `Standard ${formatPrice(standard)}` : null,
      express ? `Express ${formatPrice(express)}` : null,
      note,
    ].filter((fact): fact is string => fact !== null);

    badges.push({
      id: 'shipping',
      label: 'Shipping',
      sub: facts.join(' · '),
      icon: Truck,
    });
  }

  badges.push({
    id: 'returns',
    label: 'Returns accepted',
    sub: 'Read our refund policy',
    href: '/refund-policy',
    icon: RotateCcw,
  });

  badges.push({
    id: 'cancellation',
    label: 'Cancellations',
    sub: 'Read our cancellation policy',
    href: '/cancellation-policy',
    icon: CalendarX,
  });

  badges.push({
    id: 'made-to-measure',
    label: 'Made to measure',
    sub: madeToOrder
      ? 'This piece can be made to your measurements'
      : 'Alterations and custom sizing on request',
    icon: Scissors,
  });

  return badges;
}

/**
 * The grid itself.
 *
 * `sm:grid-cols-2` and not `grid-cols-2`: at 390px a badge is 171px wide, and "Cancellations"
 * over "Read our cancellation policy" wraps to four lines in that column while its neighbour
 * takes two, so the row's baselines stop agreeing. One per line on a phone, two per line from
 * 640px up, which is where the pair has room to read as a pair.
 *
 * A badge with an `href` is a link and a badge without one is a `div` — not a link with a dead
 * `#`, which is the exact defect the old "Size Chart" affordance on this page carried.
 */
export function TrustBadges({ badges }: { badges: TrustBadge[] }) {
  if (badges.length === 0) return null;

  return (
    <ul className="grid grid-cols-1 gap-x-5 gap-y-4 sm:grid-cols-2">
      {badges.map(badge => {
        const Icon = badge.icon;
        const body = (
          <>
            <Icon
              className="mt-0.5 h-5 w-5 shrink-0 text-[var(--wine)]"
              strokeWidth={1.5}
              aria-hidden="true"
            />
            <span className="min-w-0">
              <span className="block text-[13px] font-semibold text-[var(--ink)]">
                {badge.label}
              </span>
              <span className="mt-0.5 block text-xs leading-relaxed text-[var(--ink-soft)]">
                {badge.sub}
              </span>
            </span>
          </>
        );

        return (
          <li key={badge.id}>
            {badge.href ? (
              <Link
                href={badge.href}
                className="flex gap-3 rounded-md transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
              >
                {body}
              </Link>
            ) : (
              <div className="flex gap-3">{body}</div>
            )}
          </li>
        );
      })}
    </ul>
  );
}

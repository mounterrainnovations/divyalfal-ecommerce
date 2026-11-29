import type { ProductVariant } from '@prisma/client';

/**
 * What sizes a garment is actually offered in, derived from its `ProductVariant` rows.
 *
 * WHY THIS MODULE EXISTS AT ALL. The product page used to declare
 *
 *     const sizes = ['XS','S','M','L','XL','2XL','3XL','4XL','5XL','6XL'];
 *
 * inside `product-details.tsx` — ten sizes, identical on every garment in the shop, wired to
 * nothing. The database has had a `ProductVariant` table the whole time, with eight rows across
 * two of the fifteen products, and those rows say something quite different: the Banarasi Red
 * Silk Saree exists in XS, S, M and L with one XS left, and nothing in the shop has ever been a
 * 6XL. A shopper reading that row was being told the studio holds stock it does not have, which
 * is the one thing a size selector must never do. So the sizes now come from the rows, and the
 * absence of rows is itself an answer (see `sizeOptions` returning an empty list).
 *
 * WHY IT IS PURE AND WHY IT LIVES HERE. `product-details.tsx` is a `'use client'` component, so
 * anything it imports is a candidate for the browser bundle; this file imports only a *type*
 * from `@prisma/client`, which erases at compile time and pulls no query engine with it. The
 * rows themselves are read in `app/product/[id]/page.tsx`, which is already a server component
 * holding a Prisma client, and handed down as props. No public API endpoint was added for them:
 * there is exactly one reader and it is on the server already.
 */

/** The fields of a variant row this module reads. Nothing else here cares about colour or ids. */
export type VariantRow = Pick<ProductVariant, 'size' | 'stock'>;

/**
 * The size name the shop uses for "we will make it to your measurements".
 *
 * It is a real row in the database — the Midnight Silk Saree carries `Custom` with
 * `stock: 999` — and 999 is a sentinel, not an inventory count. Treating it as a count would
 * put "999 in stock" under a hand-finished saree. So it is recognised by name, labelled in
 * words, and its number is never printed anywhere (see `madeToOrder` below).
 */
export const MADE_TO_ORDER_SIZE = 'Custom';

/** What a made-to-order variant is called on the page, instead of the word "Custom". */
export const MADE_TO_ORDER_LABEL = 'Made to measure';

export interface SizeOption {
  /** The stored size name, which is what an enquiry carries so the studio sees its own word. */
  size: string;
  /** What the visitor reads. Differs from `size` only for the made-to-order row. */
  label: string;
  /** False when every row for this size is out of stock. Such a size is not selectable. */
  available: boolean;
  /** True for the made-to-order row: offered, but not a garment on a shelf. */
  madeToOrder: boolean;
}

/**
 * The canonical order of the letter sizes.
 *
 * Rows arrive in whatever order the database hands them over — alphabetically that is
 * "L, M, S, XS", which is meaningless to a shopper. `XXL` and `2XL` are the same size written
 * two ways and share a rank, because a shop that has typed both must not get two columns; the
 * stored spelling is still what gets rendered and what the enquiry carries.
 */
const LETTER_ORDER: Record<string, number> = {
  XXS: 0,
  '2XS': 0,
  XS: 1,
  S: 2,
  M: 3,
  L: 4,
  XL: 5,
  XXL: 6,
  '2XL': 6,
  XXXL: 7,
  '3XL': 7,
  '4XL': 8,
  '5XL': 9,
  '6XL': 10,
};

const isMadeToOrder = (size: string) => size.trim().toLowerCase() === MADE_TO_ORDER_SIZE.toLowerCase();

/**
 * Every size this garment is offered in, in an order a shopper can read, with availability.
 *
 * MERGED BY SIZE, STOCK SUMMED. `ProductVariant` is keyed by size *and* colour, so one garment
 * can hold two "M" rows — a red M and a navy M. The question this page asks is "can I get an
 * M at all", so the rows for one size are one option and their stock adds up. Without the
 * merge the row would show M twice, and a sold-out red M would make the navy one look gone.
 *
 * AN EMPTY LIST IS A REAL ANSWER, NOT A FAILURE. Thirteen of the fifteen products have no
 * variant rows, and the honest reading of that is "the studio has not published sizes for this
 * piece", which for a made-to-measure house is ordinary. The caller renders a line of copy
 * saying so and no size row at all; it must not substitute a default set, because a default set
 * is an invention.
 */
export function sizeOptions(variants: readonly VariantRow[]): SizeOption[] {
  const merged = new Map<string, { size: string; stock: number }>();

  for (const variant of variants) {
    const size = variant.size.trim();
    if (size.length === 0) continue; // a blank size name is not a size anyone can choose
    const key = size.toLowerCase();
    const existing = merged.get(key);
    // `stock` is `Int` and non-null in the schema, but a negative number would still be a
    // reason to treat the size as gone rather than to subtract from a sibling row's count.
    const stock = Math.max(0, variant.stock);
    if (existing) existing.stock += stock;
    else merged.set(key, { size, stock });
  }

  const options = [...merged.values()].map(({ size, stock }) => ({
    size,
    label: isMadeToOrder(size) ? MADE_TO_ORDER_LABEL : size,
    available: stock > 0,
    madeToOrder: isMadeToOrder(size),
  }));

  return options.sort(compareSizes);
}

/**
 * Four tiers, in this order: letter sizes in garment order, numeric sizes ascending, anything
 * else in the order the database gave it, and made-to-measure last.
 *
 * Made-to-measure goes last because it is not a point on the size run — it is the option you
 * take when none of the others fits, and the eye should reach it after exhausting them.
 * Unrecognised names keep their original order rather than being sorted alphabetically: the
 * shop may be using a system this file has never heard of ("Free size", "Stitched to order"),
 * and the order it typed them in is better information than the alphabet.
 */
function compareSizes(a: SizeOption, b: SizeOption): number {
  const rank = (option: SizeOption): [number, number] => {
    if (option.madeToOrder) return [3, 0];
    const letter = LETTER_ORDER[option.size.trim().toUpperCase()];
    if (letter !== undefined) return [0, letter];
    const numeric = Number(option.size.trim());
    if (Number.isFinite(numeric)) return [1, numeric];
    return [2, 0];
  };

  const [tierA, withinA] = rank(a);
  const [tierB, withinB] = rank(b);
  if (tierA !== tierB) return tierA - tierB;
  return withinA - withinB;
}

/**
 * The one-line size summary under a related-product card, or null for no line at all.
 *
 * Only sizes that can actually be had are listed, because the line's job on a card is to answer
 * "is this piece in my size" at a glance; a sold-out size listed there sends someone to a page
 * to find a struck-through button. Null — rather than "No sizes listed" — when the garment has
 * no rows or nothing available, so the card simply ends after its price, which is what the
 * thirteen products without variants will show.
 */
export function variantSizeLine(variants: readonly VariantRow[]): string | null {
  const available = sizeOptions(variants).filter(option => option.available);
  if (available.length === 0) return null;
  return available.map(option => option.label).join(', ');
}

'use client';

import Image from 'next/image';
import Link from 'next/link';
import { EnquireButton, WishlistButton } from '@/components/features/products/card-actions';
import { resolvePrice, type ResolvedPrice } from '@/lib/utils/price';
import { cn } from '@/lib/utils';

/**
 * The product card the owner's "Explore Our Collection" and "Shop By Style" mock-ups draw.
 *
 * ONE COMPONENT FOR BOTH, because it is one card shown in two places: a photograph with a
 * heart at its top right, then the name, the price in the brand maroon, and the maroon bag.
 * The sections differ only in how many of them sit in a row. Written twice it would drift
 * within a week — the argument `section-shell.tsx` makes about padding and headings, one
 * level up.
 *
 * WHY THIS IS NOT A CHANGE TO `product-card.tsx`. That card is what `/products`, `/sale`,
 * `/collections/[slug]` and the wishlist page render. None of those screens is in these
 * mock-ups, so restyling it would restyle four pages nobody asked about. Two cards is the
 * cheaper answer until a mock-up arrives for the others.
 *
 * THE HEART AND THE BAG ARE `card-actions.tsx`, AND THEY MEAN WHAT IT SAYS THEY MEAN: the
 * heart saves the garment to the visitor's own browser, and the bag opens the enquiry form
 * with the garment already named. This shop takes enquiries, not orders — there is no basket
 * here and this card must not suggest one.
 *
 * WHY THE CARD'S OWN LINK IS A STRETCHED OVERLAY INSTEAD OF THE CARD ELEMENT ITSELF.
 * The bag is a link, deliberately (it navigates to `/contact-us`, and it should be openable
 * in a new tab like any other link). An anchor may not contain another anchor: the HTML
 * parser closes an open `<a>` the moment it meets the next `<a>` start tag, so markup shaped
 * that way comes back from the parser as *sibling* anchors, and React then hydrates the
 * server's HTML against a tree it did not render. Stopping the click would not have helped —
 * the damage happens in the parser, before any handler exists. So the card root is a plain
 * element, the click target is an anchor stretched across it, and the heart and the bag sit
 * above that overlay. Keeping the root a plain element is also what lets `h-full` resolve;
 * see the row-height note below.
 */

/**
 * What the card needs to draw a garment.
 *
 * Deliberately not `HomepageProduct`: that interface types `price` as `number | string`
 * because other homepage sections put prose in the field, and a card that prints money must
 * be handed a number or nothing. Each section maps its own data into this shape.
 */
export interface ShowcaseProduct {
  id: string | number;
  name: string;
  image: string;
  frontImage?: string;
  backImage?: string;
  /** Rupees. Absent, zero or unusable means no price line at all — see `showcaseCardPrice`. */
  price?: number;
  sale?: boolean;
  salePrice?: number | null;
  /** A placeholder from a section's fallback tier: no link, no controls, no price. */
  isMock?: boolean;
  /**
   * A line under the name for the placeholders that carry prose where a price would be.
   * `explore.tsx`'s fallback tier is four garments the owner described in sentences and never
   * priced, and that sentence has always been what the card showed; dropping it on a restyle
   * would take copy off the live homepage, and running it through the price formatter is how
   * you print "₹NaN".
   */
  note?: string;
}

/**
 * What to print as the price, or nothing.
 *
 * Nothing is a real answer here, which is why this is a function and not a call to
 * `resolvePrice` in the markup. Both sections have a fallback tier of placeholders carrying
 * `price: 0`, and the whole bug class is printing "₹0" under a couture lehenga — a visitor
 * reads it as the price. So a placeholder, or any garment whose price did not arrive as a
 * usable positive number, gets no price line; only a real garment with a real price gets one.
 *
 * Everything past that gate goes through `resolvePrice`, the one formatter — including the
 * judgement about whether a flagged sale is genuine (a sale price of 0, or above the regular
 * price, is not).
 */
export function showcaseCardPrice(
  product: Pick<ShowcaseProduct, 'price' | 'sale' | 'salePrice' | 'isMock'>
): ResolvedPrice | null {
  if (product.isMock) return null;
  const { price } = product;
  if (typeof price !== 'number' || !Number.isFinite(price) || price <= 0) return null;
  return resolvePrice({ price, sale: product.sale, salePrice: product.salePrice });
}

/**
 * Both sections show the card at roughly half the viewport on a phone, a third on a tablet
 * and a quarter on a desktop. Without this, next/image assumes the slot is the full viewport
 * and serves its largest render of a 3606x5409 source into a 280px card.
 */
const CARD_SIZES = '(max-width: 640px) 46vw, (max-width: 1024px) 31vw, 24vw';

export function ShowcaseCard({
  product,
  className,
}: {
  product: ShowcaseProduct;
  className?: string;
}) {
  const id = String(product.id);
  const price = showcaseCardPrice(product);
  const front = product.frontImage || product.image;

  return (
    /*
     * `flex h-full flex-col` here, `flex-1` on the meta block, `mt-auto` on the action row.
     *
     * Both sections stretch their cards to the tallest in the row, and a card that sizes
     * itself by its own content leaves the row's bottom edge ragged — which this repo has
     * fixed twice, most recently when a sale's second price line made one card a line taller
     * than its neighbours. The card fills the track it is handed and the meta block absorbs
     * the slack, so the prices and the bags line up across the row whatever the names do.
     */
    <div
      className={cn(
        'group relative flex h-full flex-col overflow-hidden rounded-2xl bg-white',
        'shadow-[0_10px_30px_-24px_rgba(20,18,16,0.55)] transition-shadow duration-300',
        'hover:shadow-[0_18px_40px_-24px_rgba(20,18,16,0.6)] motion-reduce:transition-none',
        product.isMock && 'opacity-70',
        className
      )}
    >
      <div className="relative aspect-3/4 overflow-hidden bg-[var(--paper-deep)]">
        {/*
         * The back view crossfades in on hover through `group-hover` rather than a `useState`
         * flag, so moving a pointer across the row no longer re-renders a card per card.
         * A touch visitor never sees it, which is why it is `alt=""`: it is the same garment
         * from behind, and a reader does not need the name twice.
         */}
        <Image
          src={front}
          alt={product.name}
          fill
          sizes={CARD_SIZES}
          className={cn(
            'object-cover object-center transition-opacity duration-500 motion-reduce:transition-none',
            product.backImage && 'group-hover:opacity-0'
          )}
        />
        {product.backImage ? (
          <Image
            src={product.backImage}
            alt=""
            aria-hidden="true"
            fill
            sizes={CARD_SIZES}
            className="object-cover object-center opacity-0 transition-opacity duration-500 group-hover:opacity-100 motion-reduce:transition-none"
          />
        ) : null}

        {/* A placeholder gets no heart: the wishlist would be saving an id that resolves to
            no garment, and the saved-pieces page would show a gap. */}
        {product.isMock ? null : (
          <div className="absolute top-3 right-3 z-20">
            <WishlistButton productId={id} productName={product.name} />
          </div>
        )}
      </div>

      <div className="flex flex-1 flex-col px-4 pt-4 pb-4 sm:px-5">
        <h3 className="font-serif text-base leading-snug text-[var(--ink)] sm:text-lg">
          {product.name}
        </h3>

        {product.note ? (
          <p className="mt-2 line-clamp-3 text-xs leading-relaxed text-[var(--ink-soft)]">
            {product.note}
          </p>
        ) : null}

        {/* No price, no enquiry and no row at all for a placeholder — there is nothing to
            enquire about. The bag keeps its corner whether or not a garment has a price. */}
        {product.isMock ? null : (
          <div className="mt-auto flex items-center gap-3 pt-4">
            {price ? (
              <p className="flex flex-wrap items-baseline gap-x-2 gap-y-1">
                <span className="text-base font-semibold text-[var(--wine)] sm:text-lg">
                  {price.display}
                </span>
                {/*
                 * The struck-through original only ever renders when `resolvePrice` has said
                 * the sale is genuine, so this never shows two identical numbers with one
                 * crossed out. `aria-label` because a line-through is a visual convention a
                 * screen reader does not announce, and "₹10,000" read out beside "₹6,000" is
                 * misleading.
                 */}
                {price.compareAt ? (
                  <span
                    aria-label={`Was ${price.compareAt}`}
                    className="text-xs text-[var(--ink-soft)] line-through sm:text-sm"
                  >
                    {price.compareAt}
                  </span>
                ) : null}
              </p>
            ) : null}

            <EnquireButton
              productId={id}
              productName={product.name}
              className="relative z-20 ml-auto"
            />
          </div>
        )}
      </div>

      {/* The card's click target. Last in the card so it paints over the photograph and the
          text, and under the heart and the bag, which carry a higher `z-index`. Its accessible
          name is the garment's, as an `aria-label` rather than visually hidden text, so the
          name appears once on the page and not twice. */}
      {product.isMock ? null : (
        <Link
          href={`/product/${id}`}
          aria-label={product.name}
          className="absolute inset-0 z-10 rounded-2xl focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)]"
        />
      )}
    </div>
  );
}

/** The card's own shape while a section waits for its garments, so the row does not jump. */
export function ShowcaseCardSkeleton({ className }: { className?: string }) {
  return (
    <div className={cn('flex h-full flex-col overflow-hidden rounded-2xl bg-white', className)}>
      <div className="aspect-3/4 animate-pulse bg-[var(--paper-deep)]" />
      <div className="flex flex-1 flex-col gap-2 px-4 pt-4 pb-4 sm:px-5">
        <div className="h-4 w-3/4 animate-pulse rounded bg-[var(--paper-deep)]" />
        {/* The price line is in the skeleton too, or every card grows a line the moment the
            real garments land. */}
        <div className="mt-auto h-5 w-1/3 animate-pulse rounded bg-[var(--paper-deep)]" />
      </div>
    </div>
  );
}

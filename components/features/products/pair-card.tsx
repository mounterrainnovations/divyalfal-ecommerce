import Image from 'next/image';
import Link from 'next/link';
import type { Product } from '@/types';
import { resolvePrice } from '@/lib/utils/price';
import { DEFAULT_IMAGE_FALLBACK } from '@/lib/common/product-interfaces';
import { WishlistButton } from './card-actions';
import { variantSizeLine, type VariantRow } from './variant-sizes';

/**
 * One card in the "Pair it with" row at the foot of a product page.
 *
 * WHY IT IS NOT `product-card.tsx` AND NOT `showcase-card.tsx`. `product-card.tsx` is what
 * `/products`, `/sale`, `/collections/[slug]` and the wishlist render, and this row is not
 * those pages. `showcase-card.tsx` is the homepage's card and is close — photograph, heart at
 * the top right, name, maroon price — but it has no size line, and the size line is the whole
 * point of this one: the reference row puts the sizes a related garment can be had in right
 * under its price, so a visitor can tell at a glance whether following the link is worth it.
 * Adding a prop to the homepage card for a line only this row uses would push a product-page
 * concern into six homepage sections.
 *
 * IT LIVES IN ITS OWN FILE SO IT CAN BE TESTED. `you-may-also-like.tsx` is an async server
 * component that holds a Prisma query; importing it into a jsdom test would drag the query
 * engine in with it. Nothing here touches the database — it is handed rows and renders them.
 *
 * THE CARD'S LINK IS A STRETCHED OVERLAY, NOT THE CARD ELEMENT. The lesson is written out in
 * full in `showcase-card.tsx`: an anchor may not contain another interactive control, because
 * the HTML parser splits the markup and React then hydrates against a tree it did not render.
 * So the root is a plain element, the click target is an anchor across it, and the heart sits
 * above that anchor on a higher layer.
 */

const CARD_SIZES = '(max-width: 640px) 46vw, (max-width: 1024px) 31vw, 23vw';

export function PairCard({
  product,
  variants,
}: {
  product: Product;
  /**
   * The related garment's own variant rows — not this page's garment's.
   *
   * Eleven of the fifteen products in the shop have none, and for those `variantSizeLine`
   * returns null and the card simply ends after its price. That is deliberate: a card that
   * said "No sizes listed" would be drawing attention to an absence, and one that showed a
   * default run would be inventing stock.
   */
  variants: VariantRow[];
}) {
  const price = resolvePrice(product);
  const sizes = variantSizeLine(variants);
  const image = product.image || DEFAULT_IMAGE_FALLBACK;

  return (
    <div className="group relative flex h-full flex-col">
      <div className="relative aspect-3/4 overflow-hidden rounded-sm bg-[var(--paper-deep)]">
        <Image
          src={image}
          alt={product.name}
          fill
          sizes={CARD_SIZES}
          className="object-cover object-center transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transform-none motion-reduce:transition-none"
        />
        <div className="absolute top-2.5 right-2.5 z-20">
          <WishlistButton productId={product.id} productName={product.name} />
        </div>
      </div>

      <div className="flex flex-1 flex-col pt-3">
        <h3 className="font-serif text-[15px] leading-snug text-[var(--ink)] sm:text-base">
          {product.name}
        </h3>
        <p className="mt-1.5 flex flex-wrap items-baseline gap-x-2">
          <span className="text-sm font-semibold text-[var(--wine)]">{price.display}</span>
          {/* Struck-through only when `resolvePrice` has judged the sale genuine; the label is
              there because a line-through is not announced. */}
          {price.compareAt ? (
            <span
              aria-label={`Was ${price.compareAt}`}
              className="text-xs text-[var(--ink-soft)] line-through"
            >
              {price.compareAt}
            </span>
          ) : null}
        </p>
        {sizes ? (
          <p className="mt-1 text-[11px] tracking-[0.04em] text-[var(--ink-soft)]">
            Sizes: {sizes}
          </p>
        ) : null}
      </div>

      {/* Last in the card so it paints over the photograph and the text and under the heart.
          Its accessible name is the garment's, as an `aria-label`, so the name is announced
          once rather than twice. */}
      <Link
        href={`/product/${product.id}`}
        aria-label={product.name}
        className="absolute inset-0 z-10 rounded-sm focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)]"
      />
    </div>
  );
}

export default PairCard;

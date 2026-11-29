import { prisma } from '@/lib/db';
import { BAND, CONTAINER, SECTION } from '@/components/sections/section-shell';
import { transformDbProductToProduct } from '@/lib/utils/product-utils';
import type { ProductType } from '@/types';
import { PairCard } from './pair-card';

/**
 * "Pair it with": four related garments at the foot of a product page.
 *
 * WHAT CHANGED, AND WHY IT IS NOW A SERVER COMPONENT. This was a client component that, on
 * mount, fetched `/api/products?limit=4` and filtered the current product out of the answer in
 * the browser. Three things were wrong with that. It asked for four and then removed one, so
 * the row showed three whenever the current garment was in the first four. "Related" meant
 * nothing more than "recent" — the limit was applied before any notion of relatedness. And a
 * round trip from the browser meant the row arrived after the page, returning `null` while it
 * loaded, so the footer jumped up the screen and back down.
 *
 * The page that renders this is a server component holding a Prisma client, so the query
 * belongs here: same category, this garment excluded, four of them, in the HTML on arrival.
 * It also means the related garments' own variant rows come along for free — which is what the
 * size line under each card is made of. Fetching those from the browser would have needed a
 * public endpoint for variants, and there was no reason to add one.
 *
 * RELATED MEANS SAME CATEGORY. It is what the data supports: there are no tags, no collections
 * on the product, and nothing else to join on. A saree is paired with sarees. Where a category
 * holds nothing else — `WESTERN` has exactly one garment in it today — the section renders
 * nothing at all rather than filling the row with whatever is newest, because a row headed
 * "Pair it with" is a recommendation and a random garment is not one.
 */

export default async function YouMayAlsoLike({
  currentProductId,
  category,
}: {
  currentProductId: string;
  category: ProductType;
}) {
  const related = await relatedProducts(currentProductId, category);
  if (related.length === 0) return null;

  return (
    <section className={`${SECTION} ${BAND}`}>
      <div className={CONTAINER}>
        <h2 className="font-serif text-2xl text-[var(--ink)] sm:text-3xl">Pair it with</h2>

        {/*
         * Two per row on a phone, four from `md` up — the reference's row, and the same step
         * the rest of the storefront's grids take. `items-start` so a two-line name on one
         * card does not stretch its neighbours' photographs.
         */}
        <ul className="mt-6 grid grid-cols-2 items-start gap-x-4 gap-y-8 md:grid-cols-4 md:gap-x-6">
          {related.map(({ product, variants }) => (
            <li key={product.id}>
              <PairCard product={product} variants={variants} />
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

/**
 * The query, and the reason it is allowed to fail quietly.
 *
 * A failure here returns an empty list, which the caller renders as nothing. The alternative is
 * a product page that 500s because a secondary recommendation row could not be read — and a
 * page with no "Pair it with" row is exactly what every product page looked like before this
 * section existed. `isArchived` is honoured because an archived garment is one the shop has
 * taken off the shop floor, and linking to it from a live page would put it back on.
 */
async function relatedProducts(currentProductId: string, category: ProductType) {
  try {
    const rows = await prisma.product.findMany({
      where: { category, isArchived: false, id: { not: currentProductId } },
      include: { ProductVariant: { select: { size: true, stock: true } } },
      orderBy: { createdAt: 'desc' },
      take: 4,
    });

    return rows.map(row => ({
      product: transformDbProductToProduct(row),
      variants: row.ProductVariant,
    }));
  } catch (error) {
    console.error('Error fetching related products:', error);
    return [];
  }
}

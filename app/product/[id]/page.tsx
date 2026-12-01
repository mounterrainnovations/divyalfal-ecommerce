import Link from 'next/link';
import { ChevronRight } from 'lucide-react';
import { notFound } from 'next/navigation';
import ProductHero from '@/components/features/products/product-hero';
import ProductDetails from '@/components/features/products/product-details';
import YouMayAlsoLike from '@/components/features/products/you-may-also-like';
import Footer from '@/components/layout/footer';
import { prisma } from '@/lib/db';
import { chartForCategory, chartHasRows, readSizeCharts } from '@/lib/repositories/size-charts';
import type { SizeChart } from '@/lib/repositories/size-charts';
import { getSettings } from '@/lib/repositories/settings';
import { getFrontendCategory, transformDbProductToProduct } from '@/lib/utils/product-utils';
import type { Product, DbProduct } from '@/types';
import type { ProductVariant } from '@prisma/client';

// Configure dynamic rendering behavior for proper production routing
export const dynamic = 'force-dynamic';
export const dynamicParams = true;
export const revalidate = 0;

type VariantRow = Pick<ProductVariant, 'size' | 'stock'>;

/**
 * The garment, and the sizes it is actually offered in.
 *
 * THE VARIANTS ARE READ HERE AND HANDED DOWN, which is the point of this change. The detail
 * column used to declare ten sizes in its own source — the same ten for a saree and a kurta
 * set — and the `ProductVariant` table went unread. It is read in the same round trip as the
 * product now, because the sizes have to be in the first HTML: a size row that appeared a
 * moment after the price would move the enquiry button under the visitor's thumb.
 *
 * No endpoint was added for variants. There is one reader, it is this server component, and a
 * public `/api/variants` would be a new surface to maintain for a query this page already has
 * a database connection open for.
 */
async function getProduct(
  id: string
): Promise<{ product: Product; dbProduct: DbProduct; variants: VariantRow[] } | null> {
  try {
    const dbProduct = await prisma.product.findUnique({
      where: { id },
      include: { ProductVariant: { select: { size: true, stock: true } } },
    });
    if (!dbProduct) return null;
    return {
      product: transformDbProductToProduct(dbProduct),
      dbProduct,
      variants: dbProduct.ProductVariant,
    };
  } catch (error) {
    console.error('Error fetching product:', error);
    return null;
  }
}

/**
 * The size chart this garment's category falls back to, or null for "no size guide".
 *
 * Read here rather than fetched in the browser so the guide is in the first HTML and does not
 * appear a moment after the price. A failure is swallowed to null on purpose: a garment's page
 * must not 500 because a settings row could not be read, and no size guide is exactly what
 * this page showed before the feature existed.
 *
 * `chartHasRows` is applied HERE rather than in the component so that a chart someone is still
 * writing — headings typed, no rows yet — is indistinguishable from no chart at all by the time
 * the detail column sees it. The column then has one condition to honour instead of two, and
 * neither the "Size guide" link at the top of the size row nor the size-guide accordion can be
 * drawn over an empty table. Zero charts are configured in production today, so null is the
 * live case and both of them are currently absent.
 *
 * The third argument of `chartForCategory` — a chart the product names itself — is not passed,
 * because `Product` has no field to hold one: adding it is a migration, and this feature was
 * built without one. Category resolution is what the shop can configure today.
 */
async function getSizeChart(category: string): Promise<SizeChart | null> {
  try {
    const chart = chartForCategory(await readSizeCharts(), category);
    return chart && chartHasRows(chart) ? chart : null;
  } catch (error) {
    console.error('Error fetching size charts:', error);
    return null;
  }
}

/**
 * Site settings, for the shipping facts in the trust badges and the shipping accordion.
 *
 * An empty object on failure, and an empty object is also the honest production state: all four
 * `shipping.*` keys are unset, by design (`lib/repositories/settings.ts` explains at length why
 * a shipping price is never seeded). Everything downstream treats an absent key as "the shop
 * has not said", so a failed read degrades to the same silence as an unconfigured shop rather
 * than to a zero anyone could mistake for a rate.
 */
async function getShopSettings(): Promise<Record<string, unknown>> {
  try {
    return await getSettings();
  } catch (error) {
    console.error('Error fetching settings:', error);
    return {};
  }
}

// Generate metadata for SEO
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const productData = await getProduct(id);

  if (!productData) {
    return {
      title: 'Product Not Found',
    };
  }

  const { product } = productData;

  return {
    title: `${product.name} - Divyafal`,
    description:
      product.specifications ||
      `Buy ${product.name} at the best price. Explore our collection of ${product.category}.`,
  };
}

export default async function ProductPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const productData = await getProduct(id);

  if (!productData) {
    notFound();
  }

  const { product, dbProduct, variants } = productData;
  /*
   * Two independent reads, so they go in parallel. Awaited one after the other they would be
   * two serial round trips to the same database after the product's own, before the page could
   * begin to render.
   */
  const [sizeChart, settings] = await Promise.all([
    getSizeChart(dbProduct.category),
    getShopSettings(),
  ]);

  /*
   * The category's own name, and a link that actually filters by it.
   *
   * The reference's breadcrumb is `Home / Catalog / Frocks`, and the third step is the one
   * worth copying: it tells a visitor where in the shop they are. `/products?categories=Sarees`
   * is the URL the homepage tiles and the navigation already use (`app/products/page.tsx`
   * reads `categories` from the query string), so this is an existing filter rather than a
   * route invented for a breadcrumb.
   */
  const categoryName = getFrontendCategory(dbProduct.category);

  return (
    <>
      <div className="mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 sm:py-8 lg:px-8">
        <nav aria-label="Breadcrumb" className="mb-6 sm:mb-8">
          <ol className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-[var(--ink-soft)] sm:text-[13px]">
            <li>
              <Link
                href="/"
                className="transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
              >
                Home
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li>
              <Link
                href="/products"
                className="transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
              >
                All products
              </Link>
            </li>
            <li aria-hidden="true">
              <ChevronRight className="h-3.5 w-3.5" />
            </li>
            <li>
              <Link
                href={`/products?categories=${encodeURIComponent(categoryName)}`}
                className="transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
              >
                {categoryName}
              </Link>
            </li>
          </ol>
        </nav>

        {/*
         * `lg:items-start` is what makes the detail column's `lg:sticky` work: a stretched grid
         * item is as tall as the row, and a sticky element that already spans the row has
         * nothing to stick within. `gap-x` is wider than `gap-y` because the vertical gap only
         * exists in the stacked single-column layout, where the gallery and the details should
         * read as one continuous page rather than two blocks.
         */}
        <div className="grid grid-cols-1 gap-y-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,27rem)] lg:items-start lg:gap-x-12 xl:gap-x-16">
          <ProductHero photos={dbProduct.photos} productName={product.name} />
          <ProductDetails
            product={product}
            variants={variants}
            sizeChart={sizeChart}
            settings={settings}
          />
        </div>
      </div>

      <YouMayAlsoLike currentProductId={product.id} category={dbProduct.category} />
      <Footer />
    </>
  );
}

'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useState, useEffect } from 'react';
import { HomepageProduct } from '@/lib/common/product-interfaces';
import { useCollections } from '@/lib/hooks/useCollections';
import { visibleCollections, type Collection } from '@/lib/content/collections';
import {
  BAND,
  Botanicals,
  CONTAINER,
  EYEBROW,
  HEADING,
  SECTION,
  SIZES,
  SUBHEADING,
} from '@/components/sections/section-shell';
import {
  ShowcaseCard,
  ShowcaseCardSkeleton,
  type ShowcaseProduct,
} from '@/components/features/products/showcase-card';
import { cn } from '@/lib/utils';

/**
 * "Explore our collection" — the strip that shows what the collections *are*.
 *
 * ## Why this section has two behaviours
 *
 * It used to show four individual dresses, and the owner's complaint was exactly that: the
 * heading says "collection", the strip showed garments, and there was no way to see what the
 * collections were or what was inside one. The category strip below it already does the right
 * thing — a picture, a name, a click through to the contents — so this section now does the
 * same with collections, and `/collections/[slug]` is where the garments are.
 *
 * **But there are no default collections, so the old behaviour is the fallback and that is
 * deliberate.** A collection cannot be derived from the catalogue: "Bridal" is a set of
 * garments the shop chooses, not a query, so there is nothing truthful to show until the owner
 * has curated one in the portal (`/dashboard/collections`). Inventing three collections with
 * borrowed copy and a stock photograph would put words on a real shop's homepage that nobody
 * there wrote. The alternative — rendering an empty strip under the heading — would be a
 * visible regression on the live site the moment this deploys.
 *
 * So: **if any visible collection exists, the strip shows collections. If none does, the strip
 * keeps showing the garments it shows today, down to the placeholder cards.** The section flips
 * over by itself the moment the first collection is saved, and nothing has to be deployed for
 * it to happen.
 *
 * `ready` from `useCollections` is why the two paths do not flash. The hook's default is an
 * empty list, and an empty list is not "nothing to draw" here, it is "draw the other thing" —
 * so committing to a layout before the fetch has answered would show the garment strip for a
 * frame on every shop that has collections. The skeleton covers the wait, which is the state
 * this section was already in while it fetched its products.
 *
 * ## What the restyle changed, and what it did not
 *
 * The mock-up is a two-column band: the masthead on the left, three product cards on the
 * right. **Both paths got it** — the right-hand column is the same grid whether it holds
 * collections or the fallback's garments, so the section's shape on the page no longer depends
 * on which one is live. The data logic above is untouched; the fallback still fetches, still
 * tops up from `mockProducts`, and still shows a placeholder as a placeholder.
 *
 * The cards themselves are `ShowcaseCard`, shared with "Shop By Style" because the owner drew
 * the same card in both mock-ups.
 */

interface HomepageSectionsResponse {
  exploreCollection?: Array<HomepageProduct & { photos?: string[] }>;
}

// Mock fallback data
const mockProducts: HomepageProduct[] = [
  {
    id: 'mock-1',
    name: 'Haldi & Kumkum Dress',
    price: 'Auspicious elegance in every thread. Draped in the sacred hues of Haldi and Kumkum',
    image: '/collection/1.png',
    backImage: '/collection/1b.png',
    isMock: true,
  },
  {
    id: 'mock-2',
    name: 'The Rajwadi Brocade',
    price: 'Rajwadi also means Royal and Brocade highlights the magnificent woven fabric',
    image: '/collection/2.png',
    backImage: '/collection/2b.png',
    isMock: true,
  },
  {
    id: 'mock-3',
    name: 'Neelam Frill Lehenga',
    price: 'Neelam for the rich sapphire blue top, paired with Frill for the modern, layered skirt',
    image: '/collection/3.png',
    backImage: '/collection/3b.png',
    isMock: true,
  },
  {
    id: 'mock-4',
    name: 'The Royal Cascade Lehenga',
    price:
      'Royal for that rich sapphire-blue choli, and Cascade to describe the beautiful, waterfall-like drape of the skirt.',
    image: '/collection/4.png',
    backImage: '/collection/4b.png',
    isMock: true,
  },
];

/**
 * A homepage product as the card wants it.
 *
 * The one thing worth translating is `price`. The placeholders above carry the owner's
 * sentences in that field — it has held prose in this section since before the card printed
 * money at all — so a value that is not a usable number becomes the card's `note` instead of
 * going anywhere near the price formatter. A garment out of the database arrives with a real
 * number and gets a real price line.
 */
function toCard(
  product: HomepageProduct & { sale?: boolean; salePrice?: number | null }
): ShowcaseProduct {
  const numeric = typeof product.price === 'string' ? Number(product.price) : product.price;
  const priced = Number.isFinite(numeric) && numeric > 0;
  const prose = !priced && typeof product.price === 'string' ? product.price : undefined;
  return { ...product, price: priced ? numeric : undefined, note: prose };
}

/**
 * One collection in the grid: its photograph, its name, and the click into it.
 *
 * It keeps `ShowcaseCard`'s geometry — the same 3:4 crop, the same white meta block, the same
 * serif name — so the band does not change shape when it flips between the two. What it does
 * not keep is the price, the heart and the bag, because a collection is a grouping and not a
 * garment: there is nothing to price, nothing to save and nobody to enquire to about eleven
 * dresses at once. That also keeps it a single plain `Link`, with none of the nested-anchor
 * problem the card has to work around.
 *
 * A collection with no photograph gets an empty frame, not a borrowed one. The portal says what
 * it is for, and an obviously unfinished tile is better than one dressed in someone else's
 * picture.
 */
const CollectionTile = ({ collection }: { collection: Collection }) => (
  <Link
    href={`/collections/${collection.slug}`}
    className="group flex h-full flex-col overflow-hidden rounded-2xl bg-white text-center shadow-[0_10px_30px_-24px_rgba(20,18,16,0.55)] transition-shadow duration-300 hover:shadow-[0_18px_40px_-24px_rgba(20,18,16,0.6)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
  >
    <div className="relative aspect-3/4 overflow-hidden bg-[var(--paper-deep)]">
      {collection.image ? (
        <Image
          src={collection.image}
          alt={collection.name}
          fill
          sizes={SIZES.card}
          className="object-cover"
        />
      ) : null}
    </div>
    <div className="flex flex-1 flex-col px-4 pt-4 pb-4 sm:px-5">
      <h3 className="font-serif text-base leading-snug text-[var(--ink)] sm:text-lg">
        {collection.name}
      </h3>
      {collection.blurb ? (
        <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-[var(--ink-soft)]">
          {collection.blurb}
        </p>
      ) : null}
    </div>
  </Link>
);

const Explore = () => {
  const { collections, ready } = useCollections();
  const [products, setProducts] = useState<HomepageProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  const curated = visibleCollections(collections);
  const showCollections = ready && curated.length > 0;

  useEffect(() => {
    // Nothing to fetch until we know which strip this is, and nothing to fetch at all when the
    // shop has collections: the garments are only the fallback, and requesting them anyway
    // would be a round trip on every homepage load for a result that is thrown away.
    if (!ready || curated.length > 0) return;

    const controller = new AbortController();

    const fetchData = async () => {
      try {
        setIsLoading(true);
        const response = await fetch('/api/homepage-sections', { signal: controller.signal });

        if (!response.ok) {
          throw new Error('Failed to fetch homepage sections');
        }

        const data: HomepageSectionsResponse = await response.json();

        // Transform database products and add backImage
        const dbProducts = (data.exploreCollection || []).map(p => ({
          ...p,
          backImage: p.photos?.[1] || p.image, // Use second photo as back image if available
          isMock: false,
        }));

        // Fill with mock data if we have fewer than 4 items
        const remaining = 4 - dbProducts.length;
        if (remaining > 0) {
          setProducts([...dbProducts, ...mockProducts.slice(0, remaining)]);
        } else {
          setProducts(dbProducts.slice(0, 4));
        }
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Error fetching explore collection:', error);
        // Use all mock data on error
        setProducts(mockProducts);
      } finally {
        if (!controller.signal.aborted) setIsLoading(false);
      }
    };

    fetchData();
    return () => controller.abort();
  }, [ready, curated.length]);

  // The skeleton covers both waits: the collections answering, and — only when there are none
  // — the garments that stand in for them.
  const waiting = !ready || (!showCollections && isLoading);

  /*
   * Three garments, not the four the fetch assembles.
   *
   * The mock-up's row is three cards wide and the grid is three columns at the desktop width,
   * so a fourth would drop to a second row and sit there alone under two empty tracks. The
   * fetch is left at four on purpose: it is also what tops the list up from the placeholders,
   * and the fourth is the spare that covers a garment being unpublished between deploys.
   *
   * Collections are *not* sliced. However many the owner has curated, hiding one would hide a
   * page of the shop; they wrap into further rows of the same grid, which reads as intended
   * because they are tiles rather than a row of three.
   */
  const cards = products.slice(0, 3).map(toCard);

  return (
    <section className={cn(SECTION, BAND, 'relative overflow-hidden')}>
      <Botanicals />
      {/* The pale swoosh in the mock-up's bottom-left corner. A flat ivory shape rather than a
          gradient or a wash of gold: the palette in `app/globals.css` has no gradients and
          keeps gold to hairlines and small marks. Hidden below `sm` along with the foliage,
          where at 390px it crowds the text instead of framing it. */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute -bottom-28 -left-24 hidden h-80 w-96 rounded-[50%] bg-[var(--paper-deep)] opacity-60 sm:block"
      />

      <div className={cn(CONTAINER, 'relative')}>
        {/*
         * The mock-up's two columns arrive at `lg`, not at `md`.
         *
         * Measured at 768px: a third of the container is 227px, and the display line is 48px
         * Cormorant there, so "Explore Our" alone does not fit — the heading wrapped mid-phrase
         * and the mock-up's two fixed lines became four. Below `lg` the masthead takes the full
         * width and the cards sit under it three across, which is the same reading order.
         */}
        <div className="flex flex-col gap-10 lg:flex-row lg:items-start lg:gap-16">
          {/*
           * The masthead, built here rather than with `SectionMasthead`.
           *
           * This mock-up aligns it left, sets the *whole* heading in the maroon instead of a
           * second accent half, and breaks it over two fixed lines. None of that is something
           * that component expresses, and widening its API for the one section that differs
           * would make it the thing it was written to prevent. `EYEBROW` is still shared,
           * which is the piece that would otherwise drift.
           */}
          <div className="w-full lg:w-1/3 lg:shrink-0">
            <p className={cn(EYEBROW, 'flex items-center gap-4')}>
              Curated Edits
              <span aria-hidden="true" className="h-px max-w-24 flex-1 bg-[var(--gold)]/40" />
            </p>

            <h2 className={cn(HEADING, 'mt-4 text-[var(--wine)]')}>
              Explore Our
              <br />
              Collection
            </h2>

            <p className={cn(SUBHEADING, 'mt-5')}>
              Discover our exquisite range of sarees, lehengas, and Indo-western pieces — designed
              for timeless elegance and contemporary style.
            </p>

            <div className="mt-8">
              {/* `min-h-11` is the 44px tap target the old outline button kept, and the pill
                  must not lose it on the way to being filled. */}
              <Link
                href="/products"
                className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[var(--wine)] px-7 text-sm font-medium text-white transition-colors duration-200 hover:bg-[var(--wine-deep)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none sm:text-base"
              >
                View All
                <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
              </Link>
            </div>
          </div>

          {/*
           * `min-w-0` on the flex child. A flex item defaults to `min-width: auto`, which is
           * its content's intrinsic width — the mistake that once pushed this page 69px wider
           * than the viewport. The grid inside cannot shrink the column below a card's natural
           * width without it.
           */}
          <div className="min-w-0 flex-1">
            <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 sm:gap-5 lg:gap-6">
              {waiting
                ? [1, 2, 3].map(i => <ShowcaseCardSkeleton key={i} />)
                : showCollections
                  ? curated.map(collection => (
                      <CollectionTile key={collection.id} collection={collection} />
                    ))
                  : cards.map(p => <ShowcaseCard key={p.id} product={p} />)}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default Explore;

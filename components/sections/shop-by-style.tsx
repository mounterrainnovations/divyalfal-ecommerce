'use client';

import { useState, useRef, useEffect, useCallback } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { HomepageProduct } from '@/lib/common/product-interfaces';
import {
  BAND,
  Botanicals,
  CAROUSEL_ARROW,
  carouselDash,
  CONTAINER,
  SECTION,
  SectionMasthead,
} from '@/components/sections/section-shell';
import {
  ShowcaseCard,
  ShowcaseCardSkeleton,
  showcaseCardPrice,
} from '@/components/features/products/showcase-card';
import { cn } from '@/lib/utils';

/**
 * "Shop By Style" — a rail of garments under a centred display line.
 *
 * The mock-up is four cards in a row on the ivory band, botanicals in the top corners, no
 * eyebrow and no lotus rule, with circular prev/next arrows outside the row at its vertical
 * centre and a row of dashes beneath. The cards are `ShowcaseCard`, shared with "Explore Our
 * Collection", because the owner drew the same card in both mock-ups.
 *
 * The arrows and the dashes describe *this* rail, so both are measured rather than assumed:
 * how many cards fit is a breakpoint question and how many exist is a database question. See
 * `measure` below.
 */

/**
 * A garment in this strip.
 *
 * `price` is narrowed to `number` (the base allows `number | string`, because other sections
 * put prose in that field) and `sale`/`salePrice` are carried through, because the strip
 * prints a price and `showcaseCardPrice` needs all three to decide whether a sale is real.
 */
interface StyleProduct extends HomepageProduct {
  price: number;
  sale?: boolean;
  salePrice?: number | null;
}

interface HomepageSectionsResponse {
  shopByStyle?: Array<
    HomepageProduct & { photos?: string[]; sale?: boolean; salePrice?: number | null }
  >;
}

// Mock fallback data
const mockStyleProducts: StyleProduct[] = [
  {
    id: 'mock-1',
    name: 'Raw Silk Off White Printed with Sequence Detailing',
    frontImage: '/shop-by-style/f1.png',
    backImage: '/shop-by-style/b1.png',
    image: '/shop-by-style/f1.png',
    price: 0,
    isMock: true,
  },
  {
    id: 'mock-2',
    name: 'Pure Cotton Block Print Ajragh Bagh',
    frontImage: '/shop-by-style/f2.png',
    backImage: '/shop-by-style/b2.png',
    image: '/shop-by-style/f2.png',
    price: 0,
    isMock: true,
  },
  {
    id: 'mock-3',
    name: 'Banarasi Anarkali Suit',
    frontImage: '/shop-by-style/f3.png',
    backImage: '/shop-by-style/b3.png',
    image: '/shop-by-style/f3.png',
    price: 0,
    isMock: true,
  },
  {
    id: 'mock-4',
    name: 'Peach and off white Banarasi Angrakha Anarkarli',
    frontImage: '/shop-by-style/f4.png',
    backImage: '/shop-by-style/b4.png',
    image: '/shop-by-style/f4.png',
    price: 0,
    isMock: true,
  },
];

/**
 * The price rule this section was fixed for now lives on the card that prints it, because
 * "Explore Our Collection" needs the same gate. Re-exported under the name it is tested and
 * imported by, rather than wrapped: a second function that only forwards is a second place
 * for the rule to drift to.
 */
export { showcaseCardPrice as styleCardPrice };

/**
 * One card's track in the rail: four up from `lg`, which is the row the mock-up draws, then
 * three, two, and on a phone one card and a peek of the next.
 *
 * From `sm` up it is a share of the rail minus its gaps rather than a fixed pixel width, so
 * the row ends flush with the container instead of leaving a sliver of a fifth card at some
 * viewports and a band of empty ivory at others. The subtracted amounts are the gaps between
 * the *visible* cards: one `gap-6` at `sm`, two at `md`, three at `lg`.
 *
 * WHY A PHONE GETS ONE CARD AND NOT TWO. Measured at 375px: the container leaves 343px and the
 * two arrows flanking the rail take 96px of it, so a true two-up card is 116px wide — a
 * thumbnail of a couture lehenga with a name under it in four lines. 78% of the rail is 193px
 * and the sliver of the next card is the swipe affordance. The arrows stay rather than being
 * hidden on narrow screens, because the rail would otherwise have no keyboard-reachable
 * control at all.
 *
 * THE TRACK IS A WRAPPER AND THE CARD GOES INSIDE IT, measured rather than assumed: with the
 * card itself as the flex item its own `h-full` *defeated* `items-stretch` — a flex item is
 * only stretched when its cross size is `auto`, and `height: 100%` against a content-sized row
 * resolves to auto, i.e. to the card's own content. The row came back ragged by 25px, one line
 * of a garment's name, which is the exact bug this card was shaped to prevent. The wrapper is
 * the flex item, so it is stretched to the row height, and the card's `h-full` has a definite
 * height to resolve against. The grid in `explore.tsx` needs no wrapper: a grid area is
 * definite once the row is sized.
 */
const TRACK =
  'w-[78%] shrink-0 snap-start sm:w-[calc((100%-1.5rem)/2)] md:w-[calc((100%-3rem)/3)] lg:w-[calc((100%-4.5rem)/4)]';

export default function ShopByStyle() {
  const railRef = useRef<HTMLDivElement>(null);
  const [products, setProducts] = useState<StyleProduct[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [pages, setPages] = useState(1);
  const [page, setPage] = useState(0);

  useEffect(() => {
    const fetchData = async () => {
      try {
        setIsLoading(true);
        const response = await fetch('/api/homepage-sections');

        if (!response.ok) {
          throw new Error('Failed to fetch homepage sections');
        }

        const data: HomepageSectionsResponse = await response.json();

        // Transform database products and add frontImage/backImage
        const dbProducts: StyleProduct[] = (data.shopByStyle || []).map(p => ({
          ...p,
          // The route already coerces, but the shared interface still types this
          // `number | string` and the price line arithmetic needs a number.
          price: Number(p.price),
          frontImage: p.image,
          backImage: p.photos?.[1] || p.image, // Use second photo as back image if available
          isMock: false,
        }));

        // Fill with mock data if we have fewer than 4 items
        const remaining = 4 - dbProducts.length;
        if (remaining > 0) {
          setProducts([...dbProducts, ...mockStyleProducts.slice(0, remaining)]);
        } else {
          setProducts(dbProducts.slice(0, 6)); // Show up to 6 items (one per category)
        }
      } catch (error) {
        console.error('Error fetching shop by style:', error);
        // Use all mock data on error
        setProducts(mockStyleProducts);
      } finally {
        setIsLoading(false);
      }
    };

    fetchData();
  }, []);

  /*
   * How many pages the rail has, and which one is showing.
   *
   * Both come off the element rather than out of `products.length`, because the count depends
   * on the breakpoint as much as on the catalogue: four garments are four pages on a phone and
   * one on a desktop. A page is a rail-width of scrolling, which is also exactly what an arrow
   * moves — if the step were the old fixed 400px the dashes and the arrows would disagree
   * about where you are.
   *
   * The two-pixel tolerance is for subpixel rounding on the track widths: a `calc` share of
   * the rail can land a fraction of a pixel over, and that is not a second page.
   */
  const measure = useCallback(() => {
    const el = railRef.current;
    if (!el) return;
    const width = el.clientWidth;
    if (width === 0) return;
    const count = el.scrollWidth - width <= 2 ? 1 : Math.ceil(el.scrollWidth / width);
    setPages(count);
    setPage(Math.min(count - 1, Math.round(el.scrollLeft / width)));
  }, []);

  useEffect(() => {
    measure();
    window.addEventListener('resize', measure);
    return () => window.removeEventListener('resize', measure);
  }, [measure, products.length, isLoading]);

  const scrollByPage = (direction: -1 | 1) => {
    const el = railRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth, behavior: 'smooth' });
  };

  return (
    <section className={cn(SECTION, BAND, 'relative overflow-hidden')}>
      <Botanicals />

      <div className={cn(CONTAINER, 'relative')}>
        {/* No eyebrow and no lotus rule in this mock-up — just the display line, centred. */}
        <SectionMasthead title="Shop By Style" rule={false} />

        {/* The arrows sit outside the rail at its vertical centre, as drawn, which is what
            `items-center` on this row buys. They are `disabled` at the ends rather than
            hidden: a control that vanishes shifts the row under the cursor that just used it. */}
        <div className="mt-8 flex items-center gap-2 sm:gap-4 md:mt-10">
          <button
            type="button"
            onClick={() => scrollByPage(-1)}
            disabled={page === 0}
            aria-label="Previous garments"
            className={CAROUSEL_ARROW}
          >
            <ChevronLeft size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>

          {/*
           * `min-w-0` is load-bearing. A flex item's default `min-width: auto` is its content's
           * intrinsic width, so without it the rail refuses to be narrower than all of its
           * cards laid end to end and pushes the page sideways instead of scrolling — the
           * 69px-wide-page bug this repo has already had once.
           */}
          <div
            ref={railRef}
            onScroll={measure}
            className="min-w-0 flex-1 snap-x snap-mandatory overflow-x-auto scrollbar-hide"
          >
            <div className="flex items-stretch gap-4 pb-2 sm:gap-6">
              {isLoading
                ? [1, 2, 3, 4].map(i => (
                    <div key={i} className={TRACK}>
                      <ShowcaseCardSkeleton />
                    </div>
                  ))
                : products.map(product => (
                    <div key={product.id} className={TRACK}>
                      <ShowcaseCard product={product} />
                    </div>
                  ))}
            </div>
          </div>

          <button
            type="button"
            onClick={() => scrollByPage(1)}
            disabled={page >= pages - 1}
            aria-label="More garments"
            className={CAROUSEL_ARROW}
          >
            <ChevronRight size={18} strokeWidth={1.75} aria-hidden="true" />
          </button>
        </div>

        {/* The dashes are the rail's progress, not a control — the arrows are the control, and
            the rail itself scrolls — so they are `aria-hidden` rather than unlabelled buttons.
            They only appear when there is more than one page to be at. */}
        {pages > 1 ? (
          <div aria-hidden="true" className="mt-6 flex items-center justify-center gap-2">
            {Array.from({ length: pages }, (_, i) => (
              <span key={i} className={carouselDash(i === page)} />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

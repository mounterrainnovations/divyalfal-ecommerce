'use client';

import { useEffect, useState } from 'react';
import Link from 'next/link';
import { ArrowRight, HeartOff } from 'lucide-react';
import ProductCard from '@/components/features/products/product-card';
import Footer from '@/components/layout/footer';
import { BAND, CONTAINER, SECTION, SectionMasthead, Botanicals } from '@/components/sections/section-shell';
import { useWishlist } from '@/lib/hooks/useWishlist';
import type { Product } from '@/types';
import { cn } from '@/lib/utils';

/**
 * The pieces a visitor has saved.
 *
 * This page is what makes the heart on every card and the count in the bar mean something.
 * Without somewhere to land, a wishlist is a toggle that changes an icon.
 *
 * IT FETCHES BY ID RATHER THAN FILTERING A FULL CATALOGUE, because the saved ids are the only
 * thing the browser knows and the catalogue is the server's. `/api/products` is asked once and
 * the result is ordered to match the saved order — newest first, as saved — rather than the
 * API's own ordering, which would scramble a list the visitor built deliberately.
 *
 * A SAVED PIECE THAT NO LONGER EXISTS is dropped from the display and left in storage. Dropping
 * it from storage too would mean a product briefly 404ing (a deploy, a database blip) silently
 * emptying somebody's list. It costs one filtered id per render to be forgiving here.
 *
 * THE LIMIT OF THE FEATURE IS STATED ON THE PAGE. The list is in this browser, so it does not
 * follow anyone to a phone and clearing site data clears it. A visitor who assumed otherwise
 * would be surprised at the worst moment; a line of copy costs nothing.
 */
export default function WishlistPage() {
  const { ids, count, ready, clear } = useWishlist();
  const [catalogue, setCatalogue] = useState<Product[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const controller = new AbortController();
    (async () => {
      try {
        const response = await fetch('/api/products?limit=200', { signal: controller.signal });
        if (!response.ok) throw new Error(String(response.status));
        const body = await response.json();
        setCatalogue(Array.isArray(body?.products) ? body.products : []);
      } catch (error) {
        if ((error as Error)?.name !== 'AbortError') setFailed(true);
      }
    })();
    return () => controller.abort();
  }, []);

  // The saved order is the visitor's; the API's order is not.
  const saved =
    catalogue === null
      ? null
      : ids
          .map(id => catalogue.find(product => String(product.id) === id))
          .filter((product): product is Product => Boolean(product));

  return (
    <>
      <section className={cn('relative', BAND, SECTION)}>
        <Botanicals />
        <div className={cn(CONTAINER, 'relative')}>
          <SectionMasthead
            eyebrow="Your selection"
            title="Saved"
            accent="Pieces"
            as="h1"
            blurb="The garments you have kept aside. Enquire about any of them and we will take it from there."
          />

          <div className="mt-10">
            {!ready || (catalogue === null && !failed) ? (
              <p className="text-center text-sm text-gray-500">Reading your saved pieces…</p>
            ) : failed ? (
              <p className="text-center text-sm text-gray-600">
                The catalogue could not be reached just now, so your saved pieces cannot be
                shown. Your list is safe — reload the page to try again.
              </p>
            ) : count === 0 || (saved && saved.length === 0) ? (
              <div className="mx-auto max-w-md text-center">
                <HeartOff
                  size={28}
                  strokeWidth={1.3}
                  aria-hidden="true"
                  className="mx-auto text-[var(--gold)]"
                />
                <p className="mt-4 text-base text-gray-700">
                  {count === 0
                    ? 'Nothing saved yet. Tap the heart on any garment and it will wait for you here.'
                    : 'The pieces you saved are no longer in the catalogue.'}
                </p>
                <Link
                  href="/products"
                  className="mt-6 inline-flex items-center gap-2 rounded-full bg-[var(--wine)] px-6 py-3 text-[13px] tracking-[0.08em] text-white transition-colors hover:bg-[var(--wine-deep)] motion-reduce:transition-none"
                >
                  Browse the collection
                  <ArrowRight size={16} strokeWidth={1.75} aria-hidden="true" />
                </Link>
              </div>
            ) : (
              <>
                <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
                  {saved?.map(product => (
                    <ProductCard key={product.id} product={product} />
                  ))}
                </div>

                <div className="mt-10 flex flex-col items-center gap-3">
                  <p className="text-center text-xs text-gray-500">
                    Saved in this browser only — your list will not follow you to another
                    device, and clearing site data clears it.
                  </p>
                  <button
                    type="button"
                    onClick={clear}
                    className="text-xs tracking-[0.1em] text-gray-500 uppercase underline underline-offset-4 transition-colors hover:text-[var(--wine)] motion-reduce:transition-none"
                  >
                    Clear all saved pieces
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      </section>
      <Footer />
    </>
  );
}

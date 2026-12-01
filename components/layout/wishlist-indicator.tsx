'use client';

import Link from 'next/link';
import { Heart } from 'lucide-react';
import { useWishlist } from '@/lib/hooks/useWishlist';
import { cn } from '@/lib/utils';

/**
 * The heart and its count at the right end of the bar.
 *
 * THE MOCK-UP DRAWS A SHOPPING BAG HERE, with a "3" on it. This is a heart instead, and the
 * substitution is the honest half of the same idea. A badge on a bag says "there are three
 * things in your basket, go and pay for them", and there is no basket and no checkout — the
 * number would be counting nothing. A badge on a heart says "you have saved three pieces",
 * which is true, is the same visual beat in the same corner of the bar, and leads somewhere
 * real.
 *
 * THE COUNT WAITS FOR `ready`. The list lives in the browser, so the server renders nothing
 * and the first paint has no number. Showing a 0 in that gap would flash a wrong count on
 * every page load for anyone with saved pieces; the badge simply does not exist until the
 * store has been read.
 */
export default function WishlistIndicator({ className }: { className?: string }) {
  const { count, ready } = useWishlist();
  const showing = ready && count > 0;

  return (
    <Link
      href="/wishlist"
      aria-label={
        showing
          ? `Saved pieces, ${count} ${count === 1 ? 'item' : 'items'}`
          : 'Saved pieces'
      }
      className={cn(
        'relative flex h-10 w-10 items-center justify-center rounded-full text-gray-700 transition hover:bg-black/5 hover:text-[var(--wine)]',
        'focus-visible:ring-2 focus-visible:ring-gray-900 focus-visible:outline-none',
        className
      )}
    >
      <Heart
        size={18}
        strokeWidth={1.6}
        aria-hidden="true"
        className={showing ? 'fill-[var(--wine)] text-[var(--wine)]' : undefined}
      />
      {showing ? (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--wine)] px-1 text-[10px] leading-none font-semibold text-white tabular-nums"
        >
          {count > 99 ? '99+' : count}
        </span>
      ) : null}
    </Link>
  );
}

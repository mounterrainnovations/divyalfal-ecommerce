'use client';

import Link from 'next/link';
import { Heart, ShoppingBag } from 'lucide-react';
import { useWishlist } from '@/lib/hooks/useWishlist';
import { cn } from '@/lib/utils';

/**
 * The two controls the owner's mock-ups put on every product card, and what each one does.
 *
 * Both are real, which was a decision rather than a default. The mock-ups draw the furniture
 * of a shop with a basket — a heart, a bag, a count in the bar — and this shop has no basket
 * and no checkout. Drawing them anyway would have made every card tell a visitor something
 * untrue. So each got a meaning this shop can actually honour:
 *
 *   HEART  saves the garment to a wishlist held in the visitor's own browser. Real, instant,
 *          and the count in the bar is the same store (see `lib/hooks/useWishlist.ts`).
 *
 *   BAG    opens the enquiry form with the garment already named. This shop takes enquiries,
 *          not orders — that is what `Enquiry` is, what the contact form writes to, and what
 *          the portal's Enquiries screen reads. So the bag is a request to buy, addressed to
 *          the people who can actually sell it, rather than a basket that goes nowhere.
 *
 * The bag's accessible name says "Enquire about …", not "Add to bag", because the icon is the
 * mock-up's and the words are the truth. A screen reader user is told what will happen.
 *
 * BOTH STOP THE CARD'S OWN LINK. Every card is wrapped in a `<Link>` to the product, so a
 * click here would otherwise navigate as well as act. `preventDefault` is not enough on its
 * own — the bag *is* a link, and it needs its own navigation to proceed — so the heart
 * prevents and stops, and the bag only stops.
 */

export function WishlistButton({
  productId,
  productName,
  className,
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  const { has, toggle, ready } = useWishlist();
  const saved = ready && has(productId);

  return (
    <button
      type="button"
      aria-pressed={saved}
      aria-label={saved ? `Remove ${productName} from your saved pieces` : `Save ${productName}`}
      title={saved ? 'Saved' : 'Save for later'}
      onClick={event => {
        event.preventDefault();
        event.stopPropagation();
        toggle(productId);
      }}
      className={cn(
        'flex h-9 w-9 items-center justify-center rounded-full border backdrop-blur-sm transition-colors duration-200',
        'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)]',
        'motion-reduce:transition-none',
        saved
          ? 'border-[var(--wine)]/30 bg-white text-[var(--wine)]'
          : 'border-white/60 bg-white/80 text-gray-500 hover:text-[var(--wine)]',
        className
      )}
    >
      <Heart
        size={16}
        strokeWidth={1.75}
        aria-hidden="true"
        /* Filled is the saved state's second signal, after the colour. `aria-pressed` is the
           third, for a reader. Colour alone would not survive a greyscale screen. */
        className={saved ? 'fill-current' : undefined}
      />
    </button>
  );
}

export function EnquireButton({
  productId,
  productName,
  className,
}: {
  productId: string;
  productName: string;
  className?: string;
}) {
  return (
    <Link
      href={`/contact-us?product=${encodeURIComponent(productId)}&name=${encodeURIComponent(productName)}`}
      onClick={event => event.stopPropagation()}
      aria-label={`Enquire about ${productName}`}
      title="Enquire about this piece"
      className={cn(
        'flex h-10 w-10 items-center justify-center rounded-lg bg-[var(--wine)] text-white transition-colors duration-200',
        'hover:bg-[var(--wine-deep)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)]',
        'motion-reduce:transition-none',
        className
      )}
    >
      <ShoppingBag size={17} strokeWidth={1.6} aria-hidden="true" />
    </Link>
  );
}

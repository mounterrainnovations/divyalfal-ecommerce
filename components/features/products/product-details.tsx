'use client';

import { useId, useRef, useState } from 'react';
import Link from 'next/link';
import { ChevronDown } from 'lucide-react';
import type { Product } from '@/types';
import type { SizeChart } from '@/lib/content/size-charts';
import { discountPercent, resolvePrice } from '@/lib/utils/price';
import { WishlistButton } from './card-actions';
import ShareButton from './share-button';
import { SizeChartTable } from './size-chart';
import { TrustBadges, trustBadges } from './trust-badges';
import { sizeOptions, type SizeOption, type VariantRow } from './variant-sizes';

/**
 * The detail column of a product page: name, price, sizes, the enquiry button, the badges and
 * the accordions. Laid out against the reference shop the owner pointed at, and populated only
 * from things this shop can actually honour.
 *
 * FOUR THINGS ON THIS PAGE USED TO BE UNTRUE, and the rewrite is mostly about them.
 *
 *  1. TEN HARD-CODED SIZES. `const sizes = ['XS',…,'6XL']` — the same ten on every garment,
 *     wired to nothing, with XS pre-selected so the page arrived claiming a choice the visitor
 *     had not made. Sizes now come from `ProductVariant` rows read on the server; see
 *     `variant-sizes.ts` for why an empty list is an answer rather than a gap to fill.
 *  2. "Free shipping on all orders above Rs. 5,000" and "Express shipping options are
 *     available at checkout", in an accordion, on a shop with no checkout and no stated rate.
 *     Both are gone; what replaces them is in `trust-badges.tsx` and in the shipping accordion
 *     below, and both say less.
 *  3. A QUANTITY STEPPER. It incremented a number that was never sent anywhere, because there
 *     is no basket here. Deleted rather than wired up: "2" is something to write in an enquiry,
 *     not something a shop with no order pipeline should pretend to have recorded.
 *  4. A "Contact Us" button with a bare `/contact-us` href, so the enquiry form opened empty
 *     and the visitor retyped the name of the dress they had just tapped.
 *
 * THE BIG BUTTON IS AN ENQUIRY, AND THE REFERENCE'S "Add to bag" IS NOT AVAILABLE TO US. The
 * owner has already agreed the bag means "enquire" — the reasoning is written out in
 * `card-actions.tsx` and the other end of it is in `components/features/forms/contact-form.tsx`,
 * which pre-writes the message from the URL. This button is a `<Link>` built to that same
 * contract rather than a call to `EnquireButton`, which is a 40px icon-only control for a card
 * corner; what this slot needs is a full-width labelled button. The URL's shape is the shared
 * part and it is kept identical: `product`, `name`, and now `size`.
 */

interface ProductDetailsProps {
  product: Product;
  /**
   * The garment's variant rows, read in `app/product/[id]/page.tsx`.
   *
   * Required rather than optional, and an empty array rather than `undefined`, because "this
   * garment has no published sizes" is a state the column renders deliberately. An optional
   * prop would let a caller forget to pass them and get the made-to-measure copy by accident.
   */
  variants: VariantRow[];
  /**
   * The measurement table for this garment's category, or null when the shop has written none.
   *
   * Zero charts are configured in production today, so null is the live case: the size-guide
   * link and the size-guide accordion both disappear entirely rather than opening an empty
   * table. The page resolves it with `chartForCategory` and checks `chartHasRows` before
   * passing it, so anything non-null here is a chart with rows in it.
   */
  sizeChart?: SizeChart | null;
  /** `getSettings()` output, read on the server. Only the `shipping.*` keys are consulted. */
  settings?: Record<string, unknown>;
}

const ProductDetails = ({
  product,
  variants,
  sizeChart = null,
  settings = {},
}: ProductDetailsProps) => {
  const options = sizeOptions(variants);
  const selectable = options.filter(option => option.available);
  /*
   * No pre-selection. The old column arrived with XS chosen, which is a claim the visitor has
   * picked a size — and it was then carried into nothing, so the lie was free. Null until they
   * choose means the helper line under the button can ask them to, and the enquiry URL carries
   * a size only when there is one to carry.
   */
  const [selected, setSelected] = useState<SizeOption | null>(null);

  const price = resolvePrice(product);
  const percentOff = discountPercent(product);

  const sizeLabelId = useId();
  const radioNamePrefix = useId();

  /*
   * All three (or four) accordions open on arrival, as the reference has them. Open-by-default
   * is right here because the panels are this garment's description and the shop's terms —
   * material a visitor scrolls past, not a menu they go looking for — and because a closed
   * `<Description>` on a page whose whole left column is photographs leaves the right column
   * looking empty. They are still real disclosures: a visitor can shut what they have read.
   */
  const [openSections, setOpenSections] = useState<Record<string, boolean>>({
    description: true,
    sizeGuide: true,
    shipping: true,
    care: true,
  });
  const toggle = (id: string) => setOpenSections(prev => ({ ...prev, [id]: !prev[id] }));

  /*
   * The "Size guide" link at the top of the size row and the size-guide accordion are the same
   * table, so the link does not open a second copy of it: it expands the accordion, scrolls it
   * into view and moves focus to its header button. Focus has to move, or a keyboard visitor
   * who "opened" the guide is still parked at the top of the column with no idea anything
   * happened, and their next Tab goes to the size buttons.
   */
  const sizeGuideButton = useRef<HTMLButtonElement>(null);
  const revealSizeGuide = () => {
    setOpenSections(prev => ({ ...prev, sizeGuide: true }));
    const button = sizeGuideButton.current;
    if (!button) return;
    /*
     * Optional-called because `scrollIntoView` is not universal — it is absent in jsdom and in
     * a few embedded webviews — and the focus move below is the part that must not be skipped.
     * Without the guard, a missing scroll method throws before focus is set and the shortcut
     * does nothing at all in the environments least able to afford that.
     */
    button.scrollIntoView?.({ behavior: 'smooth', block: 'center' });
    button.focus();
  };

  /** `/contact-us?product=…&name=…[&size=…]` — the contract `card-actions.tsx` established. */
  const enquiryHref = (() => {
    const query = new URLSearchParams({ product: product.id, name: product.name });
    // The STORED size name, not the label: the studio reads its own word for it, and "Custom"
    // is what its variant row says even though the page shows "Made to measure".
    if (selected) query.set('size', selected.size);
    return `/contact-us?${query.toString()}`;
  })();

  const badges = trustBadges({
    settings,
    madeToOrder: options.some(option => option.madeToOrder),
  });

  return (
    /*
     * NO STICKY, AND NO INNER SCROLLBAR. The owner asked for this directly, and they are right.
     *
     * It used to be `lg:sticky` with `lg:max-h-[calc(100vh-7rem)] lg:overflow-y-auto`. The
     * reasoning was sound as far as it went: with every accordion open this column is taller
     * than a 900px viewport, and a sticky element taller than the viewport pins its top and
     * puts its own bottom permanently out of reach — so it scrolled internally instead.
     *
     * But that trades one problem for a worse one. A panel with its own scrollbar sitting
     * beside a page that also scrolls means a wheel gesture does different things depending on
     * which half of the screen the cursor is over, the browser's find-in-page can land on text
     * inside a box the reader has to then scroll separately, and on a trackpad the two scrolls
     * fight at every boundary. A product page is a thing you read top to bottom once; it does
     * not need two scroll contexts to do that.
     *
     * So the column is an ordinary block at every width and the page scrolls once. The
     * photograph mosaic beside it is taller, which simply means the column ends first and the
     * mosaic continues — which is what the reference shop does too.
     */
    <div className="space-y-6 lg:self-start">
      <div className="flex items-start justify-between gap-3">
        <h1 className="font-serif text-3xl leading-tight text-[var(--ink)] sm:text-4xl lg:text-[2.75rem]">
          {product.name}
        </h1>
        {/* The heart is `card-actions.tsx`'s, backed by the same store as the count in the
            navigation bar, so saving a piece here and seeing the bar tick over is one
            mechanism and not two. The share control draws itself only if the browser it
            landed in can actually share or copy. */}
        <div className="flex shrink-0 items-center gap-2 pt-1">
          <ShareButton title={product.name} />
          <WishlistButton productId={product.id} productName={product.name} />
        </div>
      </div>

      <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
        <p className="text-2xl font-semibold text-[var(--wine)] sm:text-[1.75rem]">
          {price.display}
        </p>
        {/* `resolvePrice` only ever returns a `compareAt` for a sale it has judged genuine, so
            this cannot print two identical numbers with one struck through. The label is there
            because a line-through is a visual convention a screen reader does not announce. */}
        {price.compareAt ? (
          <p
            aria-label={`Was ${price.compareAt}`}
            className="text-base text-[var(--ink-soft)] line-through"
          >
            {price.compareAt}
          </p>
        ) : null}
        {percentOff > 0 ? (
          <p className="text-xs font-semibold tracking-[0.08em] text-[var(--accent-sale)] uppercase">
            {percentOff}% off
          </p>
        ) : null}
      </div>

      {options.length > 0 ? (
        <div>
          <div className="flex items-baseline justify-between gap-4">
            <p id={sizeLabelId} className="text-[13px] font-medium text-[var(--ink)]">
              Select size
            </p>
            {sizeChart ? (
              <button
                type="button"
                onClick={revealSizeGuide}
                className="text-xs text-[var(--ink-soft)] underline underline-offset-4 transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
              >
                Size guide
              </button>
            ) : null}
          </div>

          {/*
           * NATIVE RADIOS UNDER THE OUTLINED RECTANGLES, not buttons with `aria-pressed`.
           *
           * A hidden `<input type="radio">` with a styled `<label>` gets arrow-key movement
           * within the group, "radio, 2 of 4" announcements, and a `disabled` that genuinely
           * removes the control from the tab order — all from the browser, none of it
           * reimplemented and none of it subtly wrong. `peer` needs the input to precede its
           * label in the DOM, which is why each pair is wrapped rather than nested.
           */}
          <div role="radiogroup" aria-labelledby={sizeLabelId} className="mt-3 flex flex-wrap gap-2">
            {options.map(option => {
              const id = `${radioNamePrefix}-${option.size}`;
              return (
                <div key={option.size}>
                  <input
                    type="radio"
                    id={id}
                    name={`${radioNamePrefix}-size`}
                    value={option.size}
                    checked={selected?.size === option.size}
                    disabled={!option.available}
                    onChange={() => setSelected(option)}
                    className="peer sr-only"
                  />
                  <label
                    htmlFor={id}
                    className="flex min-h-11 cursor-pointer items-center justify-center rounded-[4px] border border-[var(--ink)]/20 px-4 text-[13px] text-[var(--ink)] transition-colors duration-200 select-none hover:border-[var(--wine)] peer-checked:border-[var(--wine)] peer-checked:bg-[var(--wine)] peer-checked:text-white peer-disabled:cursor-not-allowed peer-disabled:border-dashed peer-disabled:border-[var(--ink)]/15 peer-disabled:text-[var(--ink-soft)]/60 peer-disabled:line-through peer-disabled:hover:border-[var(--ink)]/15 peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
                  >
                    {option.label}
                    {/* The strike-through is the sighted signal and `disabled` is the
                        programmatic one; this is the spoken one. A reader hearing only "M"
                        would have no idea why activating it does nothing. */}
                    {option.available ? null : <span className="sr-only"> — unavailable</span>}
                  </label>
                </div>
              );
            })}
          </div>
        </div>
      ) : null}

      <div className="space-y-2">
        <Link
          href={enquiryHref}
          className="flex min-h-12 w-full items-center justify-center rounded-[4px] bg-[var(--wine)] px-6 text-sm font-medium tracking-[0.02em] text-white transition-colors duration-200 hover:bg-[var(--wine-deep)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
        >
          Enquire about this piece
        </Link>
        {/*
         * The reference's helper line is "Select a size to continue", which would be a lie
         * here twice over: nothing is gated on a size, and there is nothing to continue to.
         * What is true is what the enquiry will say, so that is what the line says — and when
         * the shop has published no sizes at all, the line is the made-to-measure sentence
         * instead of an instruction nobody can follow.
         */}
        <p className="text-xs leading-relaxed text-[var(--ink-soft)]">
          {options.length === 0
            ? 'Sizes are not listed for this piece — it is made to your measurements. Send an enquiry and the studio will take them.'
            : selectable.length === 0
              ? 'None of the listed sizes is available at the moment. An enquiry still reaches the studio.'
              : selected
                ? selected.madeToOrder
                  ? 'Your enquiry will ask for this piece to be made to your measurements.'
                  : `Your enquiry will mention size ${selected.label}.`
                : 'Choose a size and your enquiry will mention it.'}
        </p>
      </div>

      <div className="border-t border-[var(--gold)]/25 pt-5">
        <TrustBadges badges={badges} />
      </div>

      <div className="border-t border-[var(--gold)]/25">
        {product.specifications ? (
          <Disclosure
            id="description"
            title="Description"
            open={openSections.description}
            onToggle={toggle}
          >
            {/*
             * `product.specifications` is HTML the shop authors in the portal's rich-text
             * editor, and it is injected here exactly as the previous version of this column
             * injected it — same prop, same `dangerouslySetInnerHTML`, same absence of a
             * sanitiser. That absence is not something this change introduced and not
             * something it is in a position to fix: the field is written by an authenticated
             * admin through TipTap, the trust boundary is the portal's login, and adding a
             * sanitiser here while the same string is rendered unsanitised on the listing
             * pages would produce two different ideas of what the shop may write. If it is to
             * be sanitised it belongs at the write, in one place, for every reader.
             */}
            <div
              className="product-description prose prose-sm prose-gray max-w-none"
              dangerouslySetInnerHTML={{ __html: product.specifications }}
            />
          </Disclosure>
        ) : null}

        {sizeChart ? (
          <Disclosure
            id="sizeGuide"
            title="Size guide"
            open={openSections.sizeGuide}
            onToggle={toggle}
            buttonRef={sizeGuideButton}
          >
            {/* The same `SizeChartTable` the portal's editor previews, so the shop cannot be
                shown one table and the visitor another. It scrolls sideways inside its own
                box — a six-column measurement table at 390px is unreadable wrapped, and the
                page must not scroll sideways. */}
            <SizeChartTable chart={sizeChart} />
          </Disclosure>
        ) : null}

        <Disclosure
          id="shipping"
          title="Shipping & returns"
          open={openSections.shipping}
          onToggle={toggle}
        >
          <ShippingAndReturns settings={settings} />
        </Disclosure>

        <Disclosure id="care" title="Care & disclaimer" open={openSections.care} onToggle={toggle}>
          {/*
           * KEPT, pruned, and not invented here: these lines were already on the live product
           * page. What is gone is the one claim among them that depended on machinery this
           * shop does not have — the sentence about checking the size chart "before placing an
           * order" has become one about the enquiry, because that is the only thing a visitor
           * can place. The stray backticks around `&apos;` in the old markup, which rendered
           * literally as `'s`, are also gone.
           */}
          <p>Dry clean only, to protect the fabric and any embellishment.</p>
          <p>Store in a cool, dry place out of direct sunlight.</p>
          <p>Keep away from perfume, deodorant and other chemicals.</p>
          <p>Wrap silk in a muslin cloth against moisture and insects.</p>
          <p>Iron on low heat with a cotton cloth between the iron and the fabric.</p>
          <p className="pt-2">
            Colours may differ a little from the photographs, which are taken under studio
            lighting and read differently on every screen.
          </p>
          <p>
            Each piece is finished by hand, so small variations in embroidery and weave are
            natural and are part of what makes one piece unlike the next.
          </p>
          <p>
            Please check the measurements with us before you confirm a piece. Alterations may be
            charged separately.
          </p>
        </Disclosure>
      </div>
    </div>
  );
};

/**
 * What the shipping accordion can say today, which is less than the old one said.
 *
 * The replaced copy promised free delivery above ₹5,000, a 2–3 day dispatch window, 5–7 day
 * delivery across India, 10–15 days internationally and express options at checkout. Five
 * figures and a checkout, none of which exist anywhere in this system: the `shipping.*`
 * settings are unset, there are no orders, and there is no checkout. Every one of them was a
 * commitment the shop would have had to honour on a shopper's word.
 *
 * So this panel states the mechanism (an enquiry, answered by the studio) and links to the two
 * policy pages that do carry real terms. The moment a rate is typed into Settings it appears
 * here and in the badge above, in the shop's own figures.
 */
function ShippingAndReturns({ settings }: { settings: Record<string, unknown> }) {
  const badge = trustBadges({ settings, madeToOrder: false }).find(item => item.id === 'shipping');

  return (
    <>
      {badge ? (
        <p>{badge.sub}, as set by the studio.</p>
      ) : (
        <p>
          Delivery is quoted per piece. The studio confirms the cost and the timing when it
          replies to your enquiry.
        </p>
      )}
      <p>
        Returns are accepted under our{' '}
        <Link
          href="/refund-policy"
          className="underline underline-offset-4 transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
        >
          refund policy
        </Link>
        , and a confirmed piece can be cancelled under our{' '}
        <Link
          href="/cancellation-policy"
          className="underline underline-offset-4 transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
        >
          cancellation policy
        </Link>
        . Both pages carry the windows and the exclusions in full.
      </p>
    </>
  );
}

/**
 * One accordion row: a real disclosure widget.
 *
 * WHAT THIS REPLACES. The previous `CollapsibleSection` was a `<button>` with no
 * `aria-expanded` and no `aria-controls` — a screen reader was told "Shipping Information,
 * button" with no indication it toggled anything or what it had toggled — over a panel closed
 * with `max-h-0` and opened to `max-h-96`. 384px is not enough for a rich-text description or
 * a six-row measurement table, so an "open" panel silently clipped its own content with
 * `overflow-hidden` and no way to scroll it.
 *
 * WHY THE PANEL IS ALWAYS IN THE DOM AND TOGGLED WITH `hidden`. `aria-controls` must point at
 * an element that exists; conditionally rendering the panel makes the attribute dangle every
 * time the row is closed. `hidden` also means no clipping and no height animation to tune —
 * the trade is the open/close transition, which a 384px cap had already made undeliverable
 * for any panel long enough to need one.
 */
function Disclosure({
  id,
  title,
  open,
  onToggle,
  buttonRef,
  children,
}: {
  id: string;
  title: string;
  open: boolean;
  onToggle: (id: string) => void;
  buttonRef?: React.Ref<HTMLButtonElement>;
  children: React.ReactNode;
}) {
  const panelId = useId();
  const buttonId = useId();

  return (
    <div className="border-b border-[var(--gold)]/25 last:border-b-0">
      <h2>
        <button
          ref={buttonRef}
          id={buttonId}
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onToggle(id)}
          className="flex w-full items-center justify-between gap-4 py-4 text-left font-serif text-lg text-[var(--ink)] transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
        >
          <span>{title}</span>
          <ChevronDown
            className={`h-4 w-4 shrink-0 text-[var(--ink-soft)] transition-transform duration-200 motion-reduce:transition-none ${
              open ? 'rotate-180' : ''
            }`}
            aria-hidden="true"
          />
        </button>
      </h2>
      <div
        id={panelId}
        role="region"
        aria-labelledby={buttonId}
        hidden={!open}
        className="space-y-2 pb-5 text-[13px] leading-relaxed text-[var(--ink-soft)]"
      >
        {children}
      </div>
    </div>
  );
}

export default ProductDetails;

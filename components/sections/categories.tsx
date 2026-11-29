'use client';

import Image from 'next/image';
import Link from 'next/link';
import { ArrowRight } from 'lucide-react';
import { useShowcase } from '@/lib/hooks/useShowcase';
import {
  BAND,
  Botanicals,
  HEADING_GAP,
  SECTION,
  SectionMasthead,
} from '@/components/sections/section-shell';
import { cn } from '@/lib/utils';

/**
 * The `sizes` hint for an arch tile.
 *
 * This is the one number in the file that has to be *derived* rather than chosen, so the
 * arithmetic is written down. The slot is `BAND_MEASURE` below — `min(viewport, 1600px)` less
 * its own horizontal padding (16px below `sm`, 24px to `lg`, 32px above) — divided by the
 * column count at that breakpoint, less the column gaps. Worst case per range, rounded up:
 *
 *   | viewport     | cols | pad | gap |  widest slot         | hint   |
 *   | < 640        |   2  |  16 |  12 | (639-44)/2   = 298px | 48vw   |
 *   | 640 - 1023   |   3  |  24 |  16 | (1023-80)/3  = 315px | 31vw   |
 *   | 1024 - 1279  |   4  |  32 |  20 | (1279-124)/4 = 289px | 23vw   |
 *   | 1280 - 1599  |   6  |  32 |  20 | (1599-164)/6 = 239px | 15vw   |
 *   | >= 1600      |   6  |  32 |  20 | (1536-100)/6 = 240px | 240px  |
 *
 * The last row is a fixed pixel value and not a `vw` because the measure stops growing at
 * 1600px: past that the tile is 240px on a 1600px monitor and 240px on a 5K one, and a `vw`
 * hint would keep inflating the request for a slot that no longer changes. The row above it
 * *is* a `vw`, because between 1280 and 1600 the measure is still the viewport.
 *
 * The breakpoints are 639/1023/1279/1599 rather than 640/1024/1280/1600 because `sizes` media
 * queries are `max-width` (inclusive) while Tailwind's are `min-width`; naming the breakpoint
 * itself would hand the smaller layout's hint to the first pixel of the larger one.
 *
 * WHY NOT `SIZES.avatar`. That constant describes a 144px circle, which is what this section
 * used to draw. These tiles are up to 315px wide, so `avatar` would now under-request and the
 * arch would render a 144px-wide photograph upscaled across 315px. `SIZES` is shared furniture
 * and the other sections' slots are not this shape, so the hint lives here with its workings
 * rather than becoming a fifth entry nobody else can use.
 */
const TILE_SIZES =
  '(max-width: 639px) 48vw, (max-width: 1023px) 31vw, (max-width: 1279px) 23vw, ' +
  '(max-width: 1599px) 15vw, 240px';

/**
 * This band's own measure, wider than the shared `CONTAINER`.
 *
 * `CONTAINER` is `max-w-7xl` — 1280px — which is the right measure for a column of text and
 * for every other section on the page. Here it was leaving the six tiles at 186px on a 1440px
 * monitor with a wide empty margin either side, and the owner asked for them bigger. Six
 * portrait photographs are a different kind of content from a paragraph: they are the band's
 * whole purpose and they want the width.
 *
 * 1600px takes a tile to 240px, up a little under a third, and the arches grow with it because
 * their height is a ratio of it. It is deliberately a one-off here rather than a change to
 * `CONTAINER` or a fifth entry in the shared tokens: widening the shared measure would move
 * every band on the site, including the ones whose content is prose.
 */
const BAND_MEASURE = 'mx-auto w-full max-w-[1600px] px-4 sm:px-6 lg:px-8';

/**
 * The category band.
 *
 * The six tiles used to be `CATEGORY_CONFIG`, a constant. They now come from `useShowcase`,
 * which starts from that same constant and swaps in whatever the owner has saved in the portal
 * — so this section renders identically on the first frame and can only ever be *changed*, not
 * emptied, by the database. Tiles the owner has hidden are filtered out here rather than in the
 * hook, because the Categories screen in the portal needs the hidden ones too.
 *
 * ## The ground, and why it is no longer `bg-gray-50`
 *
 * This band was reported as dead white space, and measuring it said why: `bg-gray-50` is
 * #f9fafb, and against a white page that is not a band, it is white. So 160px of vertical
 * padding had no visible container and read as the page having stopped. The fix at the time was
 * a hairline top and bottom, to give the tint edges.
 *
 * The owner's mock-up answers it properly instead. `BAND` is the warm ivory #FDF8F3, which does
 * read as a ground at a glance, and `Botanicals` puts the gold corner foliage behind it — so the
 * band is now framed by its own artwork and the borrowed hairlines are gone with the tint that
 * needed them. The section is `relative` because `Botanicals` is `absolute inset-0`, and the
 * content sits in a second `relative` so it stacks above the leaves.
 *
 * ## Why the top padding is a full `SECTION`
 *
 * A full `SECTION` here was briefly half a one, and the reason is worth keeping. The hero
 * immediately above used to be `h-screen` with its image inset by its own `p-6 sm:p-8 md:p-12`,
 * so the hero's box ended 48px of white below the bottom edge of the picture and this band only
 * had to supply the other half of the seam. The hero was then rebuilt full-bleed to the
 * owner's mock-up and that padding went away. Left alone, the seam would have closed from 89px
 * to 28px and the ivory would have looked stuck to the photograph. The two files have to move
 * together: a hero with padding wants `pt-7 md:pt-10` here, a hero without it wants `SECTION`.
 */
const Categories = () => {
  const { categories: all } = useShowcase();
  const categories = all.filter(category => category.visible);

  // Every tile hidden is a deliberate choice, and an empty strip with a heading above it reads
  // as a broken section. Draw nothing at all instead.
  if (categories.length === 0) return null;

  return (
    <section className={cn('relative', BAND, SECTION)}>
      <Botanicals />

      <div className={cn(BAND_MEASURE, 'relative')}>
        {/* The eyebrow is passed in sentence case on purpose: `SectionMasthead` upper-cases it
            in CSS, so the stored string stays readable and a screen reader is not handed
            six shouted capitals. */}
        <SectionMasthead
          eyebrow="Explore our collections"
          title="Shop by Category"
          className={HEADING_GAP}
        />

        {/*
         * A grid, where this used to be a `snap-x overflow-x-auto` rail.
         *
         * The mock-up draws all six at once on a desktop and two-up on a phone, so there is
         * nothing left to scroll and the rail's whole problem — that a row wider than its box
         * silently clipped the sixth category, with `scrollbar-hide` removing the only clue —
         * disappears rather than being worked around.
         *
         * `grid-cols-*` in Tailwind is `repeat(n, minmax(0, 1fr))`, and the `minmax(0, …)` is
         * load-bearing: a grid or flex child's default `min-width: auto` is exactly what pushed
         * this page 69px wider than the viewport once before, when a `flex-1` child refused to
         * shrink below its content. Tracks that may shrink to zero cannot do that. Measured
         * `scrollWidth - clientWidth === 0` at 390, 768 and 1440.
         *
         * The column count climbs 2 → 3 → 4 → 6. Six is only reachable at `xl`, where a tile is
         * 186px: below that the arch stops being a portrait and starts being a stripe.
         *
         * `gap-y` is much larger than `gap-x` because the pill that straddles each tile's lower
         * edge hangs into the row below it. The overhang is absorbed by the tile's own bottom
         * padding (see the link), so the row gap is pure air rather than clearance — but it
         * still has to look like air *under a pill*, not under a photograph.
         */}
        <ul className="grid grid-cols-2 gap-x-3 gap-y-10 sm:grid-cols-3 sm:gap-x-4 sm:gap-y-12 lg:grid-cols-4 lg:gap-x-5 xl:grid-cols-6">
          {categories.map(cat => (
            <li key={cat.name}>
              {/*
               * The whole tile is the link, and its `pb-7` is structural rather than spacing.
               *
               * The pill is positioned against this element's padding box, so `bottom-7` lands
               * its lower edge exactly on the arch's bottom edge and `translate-y-1/2` then
               * drops it by half its own height — which is how it ends up straddling the edge
               * at any text size, without a magic offset. The padding is what keeps that lower
               * half inside the link's own box: 28px of padding against a ~34px pill leaves
               * ~11px of slack, so the pill is clickable, it is inside the focus ring, and it
               * does not reach into the grid row beneath.
               */}
              <Link
                href={`/products?categories=${encodeURIComponent(cat.name)}`}
                className="group relative block rounded-t-full pb-7 focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[var(--wine)]"
              >
                {/*
                 * The arch.
                 *
                 * `rounded-t-full` on a 3:4 box resolves to a true half-circle: the browser
                 * scales an over-large radius down until no edge's two radii exceed its length,
                 * which on the top edge settles both top corners at exactly half the width. So
                 * the dome is the tile's width across and half its width tall, and the bottom
                 * corners stay square — which is the shape in the mock-up.
                 *
                 * `overflow-hidden` is what crops the photograph to that dome, and it is also
                 * why the pill is a sibling of this element rather than a child: anything
                 * inside here that crossed the bottom edge would be cut off by the same clip.
                 */}
                <div className="relative aspect-[3/4] overflow-hidden rounded-t-full bg-[var(--gold)]/10">
                  <Image
                    src={cat.image}
                    /*
                     * Deliberately empty. The tile's name is in the pill directly beneath it as
                     * text, so `alt={cat.name}` made the link's accessible name "Sarees Sarees"
                     * — the picture is decoration for a label that is already there.
                     */
                    alt=""
                    fill
                    sizes={TILE_SIZES}
                    className="object-cover object-center transition-transform duration-500 ease-out group-hover:scale-[1.04] motion-reduce:transition-none motion-reduce:group-hover:scale-100"
                  />
                </div>

                {/*
                 * `w-max` with a `max-w` cap, not `w-fit`: the pill must size to its longest
                 * name ("Indo-Western") on one line, and the cap stops a hypothetical longer one
                 * from growing past its tile and out through the page's right edge — the
                 * cheapest way to make a centred absolute element safe from causing the very
                 * horizontal overflow measured above.
                 */}
                <span className="absolute bottom-7 left-1/2 flex w-max max-w-[calc(100%-0.5rem)] -translate-x-1/2 translate-y-1/2 items-center justify-center gap-1.5 rounded-full border border-[var(--gold)]/25 bg-white px-3 py-2 text-[11px] font-medium text-[var(--ink)] shadow-[0_2px_12px_-6px_rgba(20,18,16,0.45)] transition-colors duration-200 group-hover:text-[var(--wine)] sm:px-4 sm:text-xs motion-reduce:transition-none">
                  <span className="truncate">{cat.name}</span>
                  {/* `aria-hidden` keeps the arrow out of the link's accessible name. A literal
                      "→" in the text would be read aloud, and the name is the filter value. */}
                  <ArrowRight
                    aria-hidden="true"
                    className="h-3 w-3 shrink-0 text-[var(--gold)] transition-colors duration-200 group-hover:text-[var(--wine)] motion-reduce:transition-none"
                  />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
};

export default Categories;

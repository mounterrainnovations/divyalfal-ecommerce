import Image from 'next/image';
import { DEFAULT_IMAGE_FALLBACK } from '@/lib/common/product-interfaces';

/**
 * The left column of a product page: every photograph of the garment, as a mosaic that scrolls
 * with the page.
 *
 * WHY A MOSAIC AND NOT THE CAROUSEL IT REPLACES. The previous gallery was one large image with
 * previous/next arrows and a thumbnail strip — so the second photograph of a two-photograph
 * garment was behind a tap, and most visitors never saw it. The reference shop the owner
 * pointed at stacks the lot: two side by side, then one across the full width, repeating. On a
 * page whose purpose is to make someone want a hand-finished saree, photographs behind a
 * control are photographs not working.
 *
 * WHY THIS IS NO LONGER A CLIENT COMPONENT. Everything the carousel needed JavaScript for —
 * selected index, preloading neighbours, a shimmer while the active image arrived — exists only
 * because one image was visible at a time. A mosaic has no state at all, so the `'use client'`
 * directive, the `useState`, the `useEffect` that built `HTMLImageElement`s to warm the next
 * slide, and the hydration cost of all of it are gone. The page that renders this is already a
 * server component; this one now renders inside it and ships no JavaScript.
 *
 * WHAT STAYED: the `sizes` hints. Without them `next/image` assumes every slot is the full
 * viewport and serves its largest render — this repo has been bitten by exactly that, where
 * 144px category circles each pulled a 3840px file.
 */

export interface GalleryTile {
  src: string;
  /** True for a tile that spans the column; false for one that sits beside a neighbour. */
  wide: boolean;
}

/**
 * The reference's rhythm, as a list: narrow, narrow, wide, narrow, narrow, wide…
 *
 * TWO RULES, AND THE SECOND ONE IS WHY THIS IS A FUNCTION AND NOT A CSS SELECTOR. The pattern
 * is every third tile wide, which `:nth-child(3n)` would do on its own. But a run that *ends*
 * on a lone narrow tile leaves a hole beside it — a half-width photograph with empty paper to
 * its right, which reads as a failed image rather than a layout. So a trailing narrow tile with
 * no partner is promoted to wide. With the shop's real data (every garment has one or two
 * photographs) this is the common case, not an edge: one photograph becomes one full-width
 * image, and two sit side by side.
 *
 * The no-photographs case returns the shared fallback rather than an empty list, because the
 * column is half the page and an empty half-page is indistinguishable from a broken one. The
 * previous gallery did the same thing for the same reason.
 */
export function galleryTiles(photos: readonly string[]): GalleryTile[] {
  const sources = photos.filter(photo => typeof photo === 'string' && photo.trim().length > 0);
  if (sources.length === 0) return [{ src: DEFAULT_IMAGE_FALLBACK, wide: true }];

  const lastIndex = sources.length - 1;
  return sources.map((src, index) => ({
    src,
    wide: index % 3 === 2 || (index === lastIndex && index % 3 === 0),
  }));
}

/*
 * A wide tile is the full gallery column; a narrow one is half of it, minus the gap. Below
 * `sm` the mosaic collapses to one column, so every tile is the viewport's width there.
 */
const WIDE_SIZES = '(max-width: 1024px) 100vw, 46vw';
const NARROW_SIZES = '(max-width: 640px) 100vw, (max-width: 1024px) 46vw, 23vw';

interface ProductHeroProps {
  photos: string[];
  productName: string;
}

const ProductHero = ({ photos, productName }: ProductHeroProps) => {
  const tiles = galleryTiles(photos);

  return (
    /*
     * `sm:grid-cols-2` rather than `grid-cols-2`: at 390px a narrow tile would be 183px wide,
     * which is smaller than the thumbnails this gallery replaced. One photograph per row on a
     * phone, the mosaic from 640px up.
     */
    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 sm:gap-4">
      {tiles.map((tile, index) => (
        <div
          key={`${tile.src}-${index}`}
          className={`relative overflow-hidden rounded-sm bg-[var(--paper-deep)] ${
            tile.wide ? 'aspect-4/5 sm:col-span-2' : 'aspect-3/4'
          }`}
        >
          {/*
           * ONE PHOTOGRAPH CARRIES THE NAME AND THE REST ARE `alt=""`.
           *
           * They are all the same garment, so a reader working down the column would otherwise
           * hear "Banarasi Red Silk Saree" four times with nothing to distinguish the images —
           * noise that says less than silence. The first is the one the page is about and is
           * also the one `priority` loads eagerly, since it is above the fold on every width.
           */}
          <Image
            src={tile.src}
            alt={index === 0 ? productName : ''}
            aria-hidden={index === 0 ? undefined : true}
            fill
            sizes={tile.wide ? WIDE_SIZES : NARROW_SIZES}
            quality={85}
            priority={index === 0}
            className="object-cover object-center"
          />
        </div>
      ))}
    </div>
  );
};

export default ProductHero;

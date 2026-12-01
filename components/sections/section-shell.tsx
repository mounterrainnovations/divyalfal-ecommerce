/**
 * The storefront's shared section furniture.
 *
 * Every homepage section had grown its own spacing and its own heading. An audit of the
 * twelve of them found vertical padding at py-10, py-12, py-16, py-20, py-24 and py-32,
 * containers at max-w-7xl and max-w-336, and six distinct heading class strings differing in
 * colour (text-black, text-gray-800, text-gray-900), alignment and bottom margin. Scrolling the
 * page you felt it as drift: the gaps between sections never settled into a rhythm, and the
 * largest ones read as the page having run out of things to say.
 *
 * So the rhythm lives here, once, and the sections compose it.
 *
 * `SECTION` is deliberately tighter than what it replaces. The old maximum was py-32 (256px of
 * air top and bottom); this is 56px on a phone and 80px on a desktop. The page lost roughly
 * a third of its height without losing a single section, which is the whole brief: the site
 * should feel full, not sparse.
 */
import type { ReactNode } from 'react';
import { cn } from '@/lib/utils';

/** One vertical rhythm for every section on the site. */
export const SECTION = 'py-14 md:py-20';

/** One measure. `max-w-336` appeared in exactly one section and is not reproduced. */
export const CONTAINER = 'mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8';

/**
 * One section heading: Cormorant Garamond at the display sizes, near-black.
 *
 * Two deliberate departures from the sizes this replaces, both to suit the face rather than
 * taste. Cormorant has a notably small x-height, so a heading set at the same pixel size as
 * the Fraunces it replaces reads visibly smaller — hence one step up at every breakpoint.
 * And its 300 is genuinely fragile at these sizes, thin enough to break up on a low-density
 * phone screen, so headings sit at 400 and keep the lightness in the letterforms instead of
 * the weight.
 *
 * `tracking-tight` is gone for the same reason: an old-style serif is drawn with its own
 * fitting, and pulling it tighter closes the counters that give it its air.
 */
export const HEADING = 'font-serif font-normal text-4xl sm:text-5xl xl:text-6xl text-gray-900';

/** The supporting line under a heading, where a section has one. */
export const SUBHEADING = 'mt-3 max-w-2xl text-sm sm:text-base leading-relaxed text-gray-600';

export function SectionHeading({
  children,
  align = 'center',
  className,
  as: Tag = 'h2',
}: {
  children: ReactNode;
  align?: 'center' | 'left';
  className?: string;
  as?: 'h1' | 'h2' | 'h3';
}) {
  return (
    <Tag className={cn(HEADING, align === 'center' && 'text-center', className)}>{children}</Tag>
  );
}

/**
 * The gap between a section's heading block and its content.
 *
 * Previously every section picked its own (mb-4, mb-6, mb-8, mb-10, mb-12, mb-16, and two
 * responsive pairs), which is the same drift as the padding, one level down.
 */
export const HEADING_GAP = 'mb-8 md:mb-10';

/**
 * `sizes` hints.
 *
 * Every `next/image` in the restored sections was emitting `w=3840` requests, because without
 * a `sizes` hint next/image assumes the image fills the viewport and serves the largest
 * variant it has. The category tiles are 144px circles and were each pulling a 3840px render
 * of a 3606x5409 source — one of them alone was 1.5MB, and the first paint of the page showed
 * empty boxes while they arrived. These describe what the slots actually are.
 */
export const SIZES = {
  /** A ~144px avatar in the category strip. */
  avatar: '(max-width: 640px) 88px, 144px',
  /** A card in a 1/2/3/4-up responsive grid. */
  card: '(max-width: 640px) 90vw, (max-width: 1024px) 45vw, 23vw',
  /** A half-width editorial image. */
  half: '(max-width: 768px) 100vw, 50vw',
  /** A full-bleed band. */
  full: '100vw',
} as const;

/* ============================================================================================
   THE MOCK-UP FURNITURE
   ============================================================================================

   The owner's nine homepage mock-ups repeat one masthead over and over: a letterspaced eyebrow,
   a serif display line that is sometimes two-tone, a hairline rule broken by a lotus, and
   occasionally a sentence under it. Six sections draw it. Written six times it would drift
   within a week — which is exactly what `SECTION` and `HEADING` above were created to stop
   happening to padding and headings, so the same answer applies one level up.

   `BAND` is the ivory ground those sections sit on, and `Botanicals` is the soft corner
   foliage behind them.
   ============================================================================================ */

/** The warm ivory every restyled homepage band sits on. */
export const BAND = 'bg-[var(--cream)]';

/** The eyebrow above a display heading: small, wide, warm, upper case. */
export const EYEBROW =
  'text-[11px] sm:text-xs font-medium tracking-[0.3em] text-[var(--ink-soft)] uppercase';

/**
 * The lotus between two rules.
 *
 * Inline SVG rather than a character or a file: the glyph does not exist in either of the two
 * faces this site loads, and a 300-byte path costs less than a request. `aria-hidden` because
 * it is a rule, not information.
 */
export function LotusRule({ className }: { className?: string }) {
  return (
    <div
      aria-hidden="true"
      className={cn('mt-5 flex items-center justify-center gap-4 sm:gap-5', className)}
    >
      <span className="h-px w-16 bg-[var(--gold)]/35 sm:w-28" />
      <svg viewBox="0 0 32 20" className="h-4 w-6 shrink-0 text-[var(--gold)]" fill="none">
        <path
          d="M16 18c0-5 2.2-9 6-11-.6 4.4-2.6 8.4-6 11Zm0 0c0-5-2.2-9-6-11 .6 4.4 2.6 8.4 6 11Zm0 0c2.6-3.4 6.4-5.4 10.6-5.6C24 16 20.2 18 16 18Zm0 0c-2.6-3.4-6.4-5.4-10.6-5.6C8 16 11.8 18 16 18Zm0 0c0-3.6 1-6.8 2.6-9.4C17.4 11 16.6 14.4 16 18Z"
          stroke="currentColor"
          strokeWidth="1.1"
          strokeLinejoin="round"
        />
      </svg>
      <span className="h-px w-16 bg-[var(--gold)]/35 sm:w-28" />
    </div>
  );
}

/**
 * A section's masthead.
 *
 * `accent` is the second half of a two-tone heading — "Event *Highlights*", "Meet *Alpa
 * Rawal*" — set in the brand maroon and italic, as the mock-ups draw them. It is a separate
 * prop rather than markup inside `title` so that no caller can reach for a different red or a
 * different slant, and so the whole heading stays one element for a screen reader.
 */
export function SectionMasthead({
  eyebrow,
  title,
  accent,
  blurb,
  rule = true,
  align = 'center',
  className,
  as: Tag = 'h2',
}: {
  eyebrow?: string;
  title: string;
  accent?: string;
  blurb?: string;
  /** The lotus rule. Off for the sections whose mock-up has none. */
  rule?: boolean;
  align?: 'center' | 'left';
  className?: string;
  as?: 'h1' | 'h2' | 'h3';
}) {
  const centred = align === 'center';
  return (
    <div className={cn(centred && 'text-center', className)}>
      {eyebrow ? (
        <p className={cn(EYEBROW, 'flex items-center gap-4', centred && 'justify-center')}>
          {/*
            The hairlines either side of the eyebrow.

            They were centre-only at first, on the reading that a rule to the left of a
            left-aligned eyebrow would hang off the start of the column. The mock-ups say
            otherwise: "ABOUT THE OWNER" is left-aligned in its column and still has one. So
            both sides, both alignments.

            Hidden below `sm`, where two 40px rules around a 150px phrase leave the phrase no
            room to be read.
          */}
          <span aria-hidden="true" className="hidden h-px w-10 bg-[var(--gold)]/40 sm:block" />
          {eyebrow}
          <span aria-hidden="true" className="hidden h-px w-10 bg-[var(--gold)]/40 sm:block" />
        </p>
      ) : null}

      <Tag className={cn(HEADING, eyebrow ? 'mt-3' : undefined)}>
        {title}
        {accent ? <span className="text-[var(--wine)] italic"> {accent}</span> : null}
      </Tag>

      {rule ? <LotusRule className={centred ? undefined : 'justify-start'} /> : null}
      {blurb ? <p className={cn(SUBHEADING, centred && 'mx-auto')}>{blurb}</p> : null}
    </div>
  );
}

/**
 * The soft foliage in the corners of every band.
 *
 * One SVG, mirrored, at low opacity. It is `aria-hidden` and `pointer-events-none`: it is
 * texture, and it must never sit between a reader and a link. It is also hidden below `sm` —
 * at 390px the leaves reach into the content rather than framing it.
 */
export function Botanicals({ className }: { className?: string }) {
  const leaf = (
    <svg viewBox="0 0 200 200" fill="none" className="h-full w-full">
      <g stroke="currentColor" strokeWidth="1.2" opacity="0.9">
        <path d="M10 10c40 18 72 50 90 90M10 10c18 40 50 72 90 90" />
        <path d="M34 8c6 16 2 30-8 40M62 20c10 14 10 30 2 44M96 44c14 10 20 26 18 42M126 78c16 6 26 20 28 38" />
        <path d="M8 34c16 6 30 2 40-8M20 62c14 10 30 10 44 2M44 96c10 14 26 20 42 18M78 126c6 16 20 26 38 28" />
      </g>
    </svg>
  );
  return (
    <div
      aria-hidden="true"
      className={cn(
        'pointer-events-none absolute inset-0 hidden overflow-hidden text-[var(--gold)] opacity-[0.13] sm:block',
        className
      )}
    >
      <div className="absolute -top-6 -left-8 h-56 w-56 lg:h-72 lg:w-72">{leaf}</div>
      <div className="absolute -top-6 -right-8 h-56 w-56 scale-x-[-1] lg:h-72 lg:w-72">{leaf}</div>
    </div>
  );
}

/**
 * The circular previous/next buttons every carousel in the mock-ups uses, and the dashes
 * under them.
 *
 * `disabled` rather than hidden at the ends: a control that vanishes shifts the layout of the
 * row it is in, and a visitor who has just moved the rail finds the button gone from under
 * their cursor.
 */
export const CAROUSEL_ARROW =
  'flex h-10 w-10 shrink-0 items-center justify-center rounded-full border border-[var(--gold)]/35 bg-white text-[var(--ink)] shadow-[0_2px_10px_-6px_rgba(20,18,16,0.5)] transition-colors duration-200 hover:border-[var(--wine)]/40 hover:text-[var(--wine)] disabled:cursor-not-allowed disabled:opacity-35 disabled:hover:border-[var(--gold)]/35 disabled:hover:text-[var(--ink)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none';

/** One dash in a carousel's progress row. `on` is the current panel. */
export function carouselDash(on: boolean): string {
  return cn(
    'h-1 rounded-full transition-all duration-300 motion-reduce:transition-none',
    on ? 'w-7 bg-[var(--wine)]' : 'w-5 bg-[var(--gold)]/35'
  );
}

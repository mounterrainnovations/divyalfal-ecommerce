'use client';

import { useCallback, useEffect, useRef, useState, useSyncExternalStore } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Maximize2,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react';
import {
  BAND,
  Botanicals,
  CAROUSEL_ARROW,
  CONTAINER,
  HEADING_GAP,
  SECTION,
  SectionMasthead,
  carouselDash,
} from '@/components/sections/section-shell';
import { useMedia } from '@/lib/hooks/useMedia';
import { cn } from '@/lib/utils';

export interface SpotlightClip {
  /** Stable across renders; the file's own name, so a clip keeps its identity if the list is reordered. */
  id: string;
  src: string;
  /**
   * A still to paint before the clip's first frame decodes. Every entry is `undefined` today
   * because no poster assets exist — see the note on `SPOTLIGHT_FOOTAGE`. The prop is here so
   * that adding one is a one-line change rather than a markup change.
   */
  poster?: string;
}

/**
 * How many clips the band will draw.
 *
 * The owner asked for the *option* of six, which is a capacity, not a quota: the band renders
 * exactly the clips that exist and six is where it stops. Four exist (below), so four are
 * drawn, and the fifth and sixth are two lines in the array away — no layout, scrolling or
 * playback code has to change to take them, which is the point of the number being here.
 */
export const SPOTLIGHT_CAPACITY = 6;

/** The bucket every storefront video already lives in; the hero's clip is the first of them. */
const FOOTAGE_BUCKET =
  'https://duwwgyobnpuqsqdromzj.supabase.co/storage/v1/object/public/product-images';

/**
 * The real footage, and only the real footage.
 *
 * These four `.webm` files are what the shop actually has: `public/` contains no video at all,
 * and `MediaAsset` holds no row with `kind = 'VIDEO'`, so there is nowhere else to look and
 * nothing to pad the list with. `sp04`/`sp05`/`sp06` were probed against the bucket and answer
 * 400 — they do not exist, and inventing them would ship four working clips and two broken
 * players. To add the fifth and sixth, upload them to the bucket and append them here.
 */
export const SPOTLIGHT_FOOTAGE: SpotlightClip[] = [
  { id: 'bg_video', src: `${FOOTAGE_BUCKET}/bg_video.webm` },
  { id: 'sp01', src: `${FOOTAGE_BUCKET}/sp01.webm` },
  { id: 'sp02', src: `${FOOTAGE_BUCKET}/sp02.webm` },
  { id: 'sp03', src: `${FOOTAGE_BUCKET}/sp03.webm` },
];

/** How much of the strip one press of a control moves: most of a screenful, never all of it. */
const PAGE_FRACTION = 0.8;

/** A clip counts as the one in view once this much of it is inside the scroller. */
const IN_VIEW_RATIO = 0.6;

interface Edges {
  /** False when every clip already fits, which is the case where controls are noise. */
  scrollable: boolean;
  atStart: boolean;
  atEnd: boolean;
}

const AT_REST: Edges = { scrollable: false, atStart: true, atEnd: true };

/**
 * Where the scroller is, in the only three terms the controls care about.
 *
 * The 1px tolerance is not defensive padding: a snapped scroll position is fractional at most
 * zoom levels and on any display with a non-integer device pixel ratio, so `scrollLeft +
 * clientWidth === scrollWidth` is false at the right-hand end about as often as it is true,
 * and the "next" control would stay enabled with nowhere to go.
 */
export function readEdges(el: {
  scrollLeft: number;
  clientWidth: number;
  scrollWidth: number;
}): Edges {
  const slack = el.scrollWidth - el.clientWidth;
  if (slack <= 1) return AT_REST;
  return {
    scrollable: true,
    atStart: el.scrollLeft <= 1,
    atEnd: el.scrollLeft >= slack - 1,
  };
}

/**
 * A media time as the control bar prints it.
 *
 * `m:ss`, with no hour field: the longest clip the shop owns is fifteen seconds, and an hours
 * segment that reads "0:00:02" on every card costs width in a 2:3 card's bar to describe a
 * case that does not exist. An hour-long clip would print "60:00", which is still readable.
 *
 * A media element reports `NaN` for duration until metadata arrives and `Infinity` for a live
 * stream, and both would render as "NaN:aN" — so anything not finite reads as zero, which is
 * also what the bar shows for the first moment of every card's life.
 */
export function formatClock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds <= 0) return '0:00';
  const whole = Math.floor(seconds);
  return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, '0')}`;
}

/** An explicit press on one card's own play/pause button. */
interface Override {
  id: string;
  play: boolean;
}

/**
 * Which single clip, if any, is allowed to run.
 *
 * `implicit` is where the viewer is — a pointer over a card, focus inside one, or the card the
 * rail has been scrolled to. On its own it is what the band has always done: point at a clip
 * and it plays, and under `prefers-reduced-motion` nothing does.
 *
 * `override` is the control bar's play/pause button, and it exists because a pause button that
 * a hover immediately undoes is not a pause button. It only ever speaks for the clip the
 * viewer is already on, so it cannot start a clip somewhere off screen: moving to another card
 * makes it inert rather than wrong, and no extra effect is needed to expire it.
 *
 * It is also the ONE thing that plays a clip for a reduced-motion visitor, because a press is
 * consent. Reduced motion means "do not move things at me", not "never let me watch a film".
 *
 * On touch, `click` arrives after the pointer has already left the card, so `implicit` at the
 * moment of a press is the card the rail is centred on — which on a phone is the card under
 * the thumb, the only one showing more than a sliver of itself. That is why the match holds
 * there without the press having to announce its own card.
 */
export function resolvePlaying({
  implicit,
  override,
  reducedMotion,
}: {
  implicit: string | null;
  override: Override | null;
  reducedMotion: boolean;
}): string | null {
  if (override && override.id === implicit) return override.play ? override.id : null;
  return reducedMotion ? null : implicit;
}

/**
 * Whether a fullscreen button is worth drawing at all.
 *
 * `fullscreenEnabled` is false inside an iframe that was not given `allowfullscreen`, which is
 * a real way this storefront gets embedded, and it is the only honest answer available before
 * the first press — a button that silently does nothing is worse than no button.
 * `webkitEnterFullscreen` is not legacy tidiness: it is the only fullscreen an iPhone has.
 *
 * Read through `useSyncExternalStore` rather than set from an effect, because the server has no
 * `document` and a hydration mismatch over a button is still a hydration mismatch. The server
 * snapshot is "no", the client's is the truth, and React reconciles the two itself. There is
 * nothing to subscribe to — the answer cannot change for the life of the document — so
 * subscribing hands back a no-op unsubscribe and is never called again.
 */
const SUBSCRIBE_NEVER = () => () => {};
const readFullscreenSupport = () =>
  document.fullscreenEnabled === true || 'webkitEnterFullscreen' in HTMLVideoElement.prototype;
const NO_FULLSCREEN_ON_SERVER = () => false;

/**
 * The small round glyph buttons drawn onto a card.
 *
 * White on the translucent black bar, so the focus ring is white too: `--wine` on 45% black is
 * nowhere near visible, and a ring nobody can see is not a ring.
 */
const GLYPH =
  'flex shrink-0 items-center justify-center rounded-full text-white/85 transition-colors duration-200 hover:text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white motion-reduce:transition-none';

interface SpotlightCardProps {
  clip: SpotlightClip;
  index: number;
  total: number;
  /** Hands the element to the band, which is what pauses every other clip. */
  register: (id: string, node: HTMLVideoElement | null) => void;
  onEnter: (id: string) => void;
  onLeave: (id: string) => void;
  onToggle: (id: string, play: boolean) => void;
  /** Decided once by the band; a button that cannot do anything should not be drawn. */
  canFullscreen: boolean;
}

/**
 * One portrait card: the clip, a mute toggle, and the bar along the bottom.
 *
 * THE CONTROLS ARE OURS RATHER THAN `controls`. Native chrome cannot be styled, so four cards
 * in a row would each wear whatever the visitor's browser draws — a different height, a
 * different palette and a different set of buttons in Chrome, Safari and Firefox — inside a
 * band whose whole point is that the four cards match. The cost is that every control here has
 * to carry its own accessible name and focus ring, which is why they are in one component
 * instead of four copies of the same markup.
 *
 * IT IS A COMPONENT, NOT MARKUP IN THE LOOP, so that `timeupdate` lands here. A playing clip
 * fires it several times a second; held in the band it would re-render all four cards, their
 * videos and the rail on every tick.
 */
function SpotlightCard({
  clip,
  index,
  total,
  register,
  onEnter,
  onLeave,
  onToggle,
  canFullscreen,
}: SpotlightCardProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [muted, setMuted] = useState(true);
  const [playing, setPlaying] = useState(false);
  const [time, setTime] = useState(0);
  const [duration, setDuration] = useState(0);

  /** The clock, read off the element rather than inferred. */
  const readTimes = useCallback((el: HTMLVideoElement) => {
    setDuration(el.duration);
    setTime(el.currentTime);
  }, []);

  /*
   * Memoised rather than written inline in the JSX: React detaches and reattaches a ref whose
   * callback identity changed, so an inline one would delete and re-add this clip's entry in
   * the band's map on every single `timeupdate`.
   *
   * THE readyState CHECK IS WHY THE BAR SHOWS A LENGTH AT ALL. This page is server-rendered,
   * so the browser parses `<video preload="metadata">` and starts fetching the header long
   * before React hydrates — on a warm cache `loadedmetadata` and `durationchange` have both
   * been and gone by the time there is a React listener to hear them, and the bar sat at
   * "0:07 / 0:00" with a progress line that could never fill. The element still knows; this
   * asks it. The handlers below cover the opposite race, where the metadata is still in
   * flight at hydration.
   */
  const attach = useCallback(
    (node: HTMLVideoElement | null) => {
      videoRef.current = node;
      register(clip.id, node);
      if (node && node.readyState >= HTMLMediaElement.HAVE_METADATA) readTimes(node);
    },
    [clip.id, readTimes, register]
  );

  const label = `spotlight film ${index + 1}`;
  const progress = duration > 0 ? Math.min(100, (time / duration) * 100) : 0;

  /*
   * Fullscreen is asked of the video, not of the card.
   *
   * Taking the card up would carry this bar along with it — and then a 2:3 card's 10px
   * timecode and 24px glyphs would be sitting in the middle of a 27-inch screen, with the
   * rounded corners and the gap still drawn around them. The video element's own fullscreen is
   * the one the browser furnishes, which is the one a visitor expects once the page is gone.
   *
   * `webkitEnterFullscreen` is not legacy tidiness: it is the only fullscreen an iPhone has.
   */
  const enterFullscreen = () => {
    const el = videoRef.current;
    if (!el) return;
    if (typeof el.requestFullscreen === 'function') {
      void el.requestFullscreen().catch(() => {});
      return;
    }
    (el as HTMLVideoElement & { webkitEnterFullscreen?: () => void }).webkitEnterFullscreen?.();
  };

  return (
    <div
      data-clip-id={clip.id}
      onPointerEnter={() => onEnter(clip.id)}
      onPointerLeave={() => onLeave(clip.id)}
      /* Focus is tracked on the card rather than on the video, because the card now contains
         three buttons: tabbing from the clip to its own pause button must not count as leaving
         it. `relatedTarget` is where focus is going, so the containment test is what tells a
         move inside the card from a move out of it. */
      onFocus={() => onEnter(clip.id)}
      onBlur={event => {
        if (!event.currentTarget.contains(event.relatedTarget as Node | null)) onLeave(clip.id);
      }}
      className="relative shrink-0 grow-0 basis-full snap-center overflow-hidden rounded-3xl bg-[var(--gold)]/10 shadow-[0_18px_40px_-28px_rgba(20,18,16,0.55)] lg:basis-[calc((100%-4.5rem)/4)]"
    >
      <video
        ref={attach}
        src={clip.src}
        poster={clip.poster}
        muted={muted}
        loop
        playsInline
        /* Enough of the file to paint a first frame and know its dimensions, and no more.
           `none` would leave four grey rectangles until something was pointed at — and it is
           the first frame that a reduced-motion visitor, for whom nothing ever plays, sees
           instead of the film. */
        preload="metadata"
        /* The element's own events, not our intentions: `play()` is a promise the browser is
           free to reject, so a button labelled from `activeId` would read "Pause" over a clip
           that never started. These are what actually happened. */
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onTimeUpdate={event => readTimes(event.currentTarget)}
        onLoadedMetadata={event => readTimes(event.currentTarget)}
        onDurationChange={event => readTimes(event.currentTarget)}
        aria-label={`Divyafal ${label} of ${total}`}
        className="aspect-2/3 w-full object-cover"
      />

      <button
        type="button"
        onClick={() => setMuted(current => !current)}
        aria-label={muted ? `Unmute ${label}` : `Mute ${label}`}
        className={cn(GLYPH, 'absolute top-3 right-3 h-8 w-8 bg-black/45 backdrop-blur-sm')}
      >
        {muted ? (
          <VolumeX className="h-4 w-4" aria-hidden="true" />
        ) : (
          <Volume2 className="h-4 w-4" aria-hidden="true" />
        )}
      </button>

      <div className="absolute inset-x-0 bottom-0 flex items-center gap-2.5 bg-black/45 px-3 py-2 backdrop-blur-sm">
        <button
          type="button"
          onClick={() => onToggle(clip.id, !playing)}
          aria-label={playing ? `Pause ${label}` : `Play ${label}`}
          className={cn(GLYPH, 'h-6 w-6')}
        >
          {playing ? (
            <Pause className="h-3.5 w-3.5" aria-hidden="true" />
          ) : (
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
          )}
        </button>

        <span className="shrink-0 text-[10px] tracking-wide text-white/85 tabular-nums">
          {formatClock(time)} / {formatClock(duration)}
        </span>

        {/* `min-w-0` on the one flex child that is allowed to take the slack. This repo has
            already shipped a 69px-wide page to a `flex-1` child with the default
            `min-width: auto`, and the guard costs nothing.

            The line reads out rather than being read: the clips are fifteen-second ambient
            loops, so it is an indicator, not a scrubber, and `aria-hidden` keeps a decoration
            that changes four times a second out of the accessibility tree — the timecode
            beside it already says the same thing in words. */}
        <div aria-hidden="true" className="relative h-0.5 min-w-0 flex-1 rounded-full bg-white/30">
          <div
            className="absolute inset-y-0 left-0 rounded-full bg-white"
            style={{ width: `${progress}%` }}
          />
        </div>

        {canFullscreen ? (
          <button
            type="button"
            onClick={enterFullscreen}
            aria-label={`View ${label} full screen`}
            className={cn(GLYPH, 'h-6 w-6')}
          >
            <Maximize2 className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        ) : null}
      </div>
    </div>
  );
}

const SpotlightCarousel = () => {
  const clips = SPOTLIGHT_FOOTAGE.slice(0, SPOTLIGHT_CAPACITY);

  const scrollerRef = useRef<HTMLDivElement>(null);
  const videoRefs = useRef(new Map<string, HTMLVideoElement>());
  const [edges, setEdges] = useState<Edges>(AT_REST);

  /*
   * Two sources of "where the viewer is", resolved in one place.
   *
   * A pointer (or focus) is the explicit signal and wins. `inViewId` is what covers touch,
   * where no pointer ever enters anything: without it a phone visitor would see four still
   * frames and conclude the band was broken. Collapsing both into a single id is also what
   * enforces the one-at-a-time rule — there is no state in which two clips are the active one.
   */
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [inViewId, setInViewId] = useState<string | null>(null);
  const [override, setOverride] = useState<Override | null>(null);

  const reducedMotion = useMedia('(prefers-reduced-motion: reduce)');
  const playingId = resolvePlaying({
    implicit: hoveredId ?? inViewId,
    override,
    reducedMotion,
  });

  const canFullscreen = useSyncExternalStore(
    SUBSCRIBE_NEVER,
    readFullscreenSupport,
    NO_FULLSCREEN_ON_SERVER
  );

  const register = useCallback((id: string, node: HTMLVideoElement | null) => {
    if (node) videoRefs.current.set(id, node);
    else videoRefs.current.delete(id);
  }, []);

  const handleEnter = useCallback((id: string) => setHoveredId(id), []);
  const handleLeave = useCallback(
    (id: string) => setHoveredId(current => (current === id ? null : current)),
    []
  );
  const handleToggle = useCallback((id: string, play: boolean) => setOverride({ id, play }), []);

  const syncEdges = useCallback(() => {
    const el = scrollerRef.current;
    if (el) setEdges(readEdges(el));
  }, []);

  useEffect(() => {
    const el = scrollerRef.current;
    if (!el) return;
    syncEdges();
    el.addEventListener('scroll', syncEdges, { passive: true });
    window.addEventListener('resize', syncEdges);
    return () => {
      el.removeEventListener('scroll', syncEdges);
      window.removeEventListener('resize', syncEdges);
    };
  }, [syncEdges]);

  /*
   * Which clip the viewer has actually scrolled to — the card in the middle of the phone
   * carousel, and the dash that is lit under it.
   *
   * The scroller is its own `root`, so the ratios are "how much of this clip is inside the
   * strip", not "inside the window" — the distinction matters because the whole strip can be on
   * screen while three of four clips are not. The 0.6 floor is what makes the peeking
   * neighbours lose: they show roughly a seventh of themselves, and the centred card shows all
   * of itself. The highest ratio wins so that the four-across desktop row, where every card is
   * fully visible at once, still plays one clip rather than four.
   */
  useEffect(() => {
    const el = scrollerRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;

    const ratios = new Map<string, number>();
    const observer = new IntersectionObserver(
      entries => {
        for (const entry of entries) {
          const id = (entry.target as HTMLElement).dataset.clipId;
          if (id) ratios.set(id, entry.intersectionRatio);
        }
        // Strictly greater, so a tie — which is the ordinary case on the desktop row, every
        // card being fully visible at once — goes to the first in reading order rather than
        // the last one the observer happened to report.
        let best: string | null = null;
        let bestRatio = 0;
        for (const [id, ratio] of ratios) {
          if (ratio >= IN_VIEW_RATIO && ratio > bestRatio) {
            best = id;
            bestRatio = ratio;
          }
        }
        setInViewId(best);
      },
      { root: el, threshold: [0, 0.25, IN_VIEW_RATIO, 0.9, 1] }
    );

    for (const item of el.querySelectorAll('[data-clip-id]')) observer.observe(item);
    return () => observer.disconnect();
  }, []);

  /*
   * Playback, driven entirely by `playingId`.
   *
   * Nothing here autoplays. Four 2:3 clips playing at once is four concurrent video decodes
   * and four open connections for a band most visitors scroll past, so at most one is ever
   * running, and the rest are paused on every pass — including the one the viewer has just
   * pressed pause on, which is how the control bar's button reaches the element.
   *
   * `play()` returns a promise that rejects whenever the browser declines (a power-saving
   * mode, an unsatisfied gesture requirement), and an unhandled rejection there is a console
   * error on a decorative video. Declining is a fine outcome: the still frame stays, and the
   * card's own `play`/`pause` events mean its button still reads the truth.
   */
  useEffect(() => {
    for (const [id, video] of videoRefs.current) {
      if (id === playingId) {
        void video.play?.()?.catch(() => {});
      } else {
        video.pause?.();
      }
    }
  }, [playingId]);

  const page = (direction: -1 | 1) => {
    const el = scrollerRef.current;
    if (!el) return;
    el.scrollBy({ left: direction * el.clientWidth * PAGE_FRACTION, behavior: 'smooth' });
  };

  // No footage at all would be a heading over an empty strip, which reads as a broken section.
  if (clips.length === 0) return null;

  // -1 before the observer has reported, which is the first paint and the whole of the desktop
  // row's life; the first dash is the right one to light in both cases.
  const railIndex = Math.max(
    0,
    clips.findIndex(clip => clip.id === inViewId)
  );

  return (
    <section className={cn('relative', BAND, SECTION)}>
      <Botanicals />

      <div className={cn(CONTAINER, 'relative')}>
        <SectionMasthead
          eyebrow="Featured in motion"
          title="Our Spotlight"
          /* No lotus here, unlike its neighbours: the eyebrow already carries flanking rules
             and a sentence follows it, so a third horizontal element is one too many. */
          rule={false}
          blurb="A closer look at our craft, collections and the stories behind them."
          className={HEADING_GAP}
        />

        {/* `min-w-0` is the fix for a bug this repo has already paid for once: a flex child
            defaults to `min-width: auto`, which refuses to shrink below its content, and a
            scroller's content is as wide as every clip in it. The wrapper is a block child
            today, but it is the element a future layout would make a column of — so the guard
            lives on it now rather than after the next 69px-wide page.

            `max-w-md` is what stops the phone carousel from following a tablet up. The card is
            a percentage of this element and 2:3 tall, so on a 768px screen an uncapped rail
            drew a 507x761 card — three quarters of the viewport's height for one clip. Capped,
            it settles at 323x484 and the band keeps its proportions from 390px to the point
            where the desktop row takes over. */}
        <div className="relative mx-auto min-w-0 max-w-md lg:max-w-none">
          {/*
           * One rail, two layouts.
           *
           * Below `lg` it is the phone carousel: one card centred with its neighbours peeking
           * in at both edges. The percentages are what make that exact rather than
           * approximate. Padding in percent resolves against the rail's containing block, W,
           * while `basis-full` resolves against the rail's own content box, W - 2×14% — so the
           * card's centre sits at 0.14W + (0.72W)/2 = 0.5W, dead centre of the rail, for any
           * padding we choose. The padding is also what lets the FIRST card be centred at all:
           * without it `scrollLeft: 0` pins card one to the left edge and there is nothing
           * peeking on its left.
           *
           * At `lg` the padding goes and the basis becomes a quarter of the row minus its
           * three gaps: four across, no overflow, and so — correctly — no prev/next controls.
           *
           * `py-3` because `overflow-x: auto` forces `overflow-y` to compute to auto as well,
           * and without it the cards' drop shadow is sheared off top and bottom.
           */}
          <div
            ref={scrollerRef}
            role="group"
            aria-label="Spotlight videos"
            tabIndex={0}
            className="flex snap-x snap-mandatory gap-4 overflow-x-auto scroll-smooth px-[14%] py-3 scrollbar-hide focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] lg:gap-6 lg:px-0"
          >
            {clips.map((clip, index) => (
              <SpotlightCard
                key={clip.id}
                clip={clip}
                index={index}
                total={clips.length}
                register={register}
                onEnter={handleEnter}
                onLeave={handleLeave}
                onToggle={handleToggle}
                canFullscreen={canFullscreen}
              />
            ))}
          </div>
        </div>

        {/*
         * Prev, the dashes, next — one row under the rail, as the mock-up draws it.
         *
         * `hidden` as the attribute rather than the class: when the clips all fit there is
         * nothing to page through, and the attribute takes the whole row out of the
         * accessibility tree instead of only off the screen. It MUST NOT share an element with
         * a display utility — author `.flex { display: flex }` beats the user agent's
         * `[hidden] { display: none }` whatever the specificity, and the row would stay on
         * screen — so the attribute sits on this wrapper and the flex row is inside it.
         */}
        <div hidden={!edges.scrollable} className="mt-8">
          <div className="flex items-center justify-center gap-5">
            <button
              type="button"
              onClick={() => page(-1)}
              disabled={edges.atStart}
              aria-label="Show previous spotlight videos"
              className={CAROUSEL_ARROW}
            >
              <ChevronLeft className="h-5 w-5" aria-hidden="true" />
            </button>

            {/* The dashes mirror the rail; they do not drive it. A visitor who wants a
                particular clip has the arrows and the rail itself, both of which are already
                reachable, and four more tab stops that duplicate them is not a kindness. */}
            <div aria-hidden="true" className="flex items-center gap-2">
              {clips.map((clip, index) => (
                <span key={clip.id} className={carouselDash(index === railIndex)} />
              ))}
            </div>

            <button
              type="button"
              onClick={() => page(1)}
              disabled={edges.atEnd}
              aria-label="Show next spotlight videos"
              className={CAROUSEL_ARROW}
            >
              <ChevronRight className="h-5 w-5" aria-hidden="true" />
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};

export default SpotlightCarousel;

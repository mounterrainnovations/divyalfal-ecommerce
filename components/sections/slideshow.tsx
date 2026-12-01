'use client';

import Image from 'next/image';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight, MapPin } from 'lucide-react';
import {
  BAND,
  Botanicals,
  CAROUSEL_ARROW,
  CONTAINER,
  HEADING_GAP,
  SECTION,
  SIZES,
  SectionMasthead,
  carouselDash,
} from '@/components/sections/section-shell';
import { hasCaption, type EventHighlight } from '@/lib/content/events';
import { useEvents } from '@/lib/hooks/useEvents';
import { cn } from '@/lib/utils';

/**
 * EVENT HIGHLIGHTS — the wide banner of photographs from the shop's shows.
 *
 * This was the homepage's gallery slideshow: a grey band, a drop-shadowed box, white circular
 * buttons and a row of white pills. It is now the section the owner drew — ivory ground, gold
 * botanicals in the corners, the shared masthead ("Past events" / Event *Highlights*), one wide
 * rounded banner, outlined arrows at its vertical centre and dashes at its corner.
 *
 * WHAT IT LOOKS LIKE WITH NO CAPTIONS CONFIGURED, WHICH IS THE STATE TODAY. The mock-up draws a
 * caption over the photograph — a title, the kind of event, a city. The site has no such data:
 * `GET /api/slideshow` reads two folders off disk and answers a flat list of paths, with no
 * titles, no event names and no places anywhere. So the caption is copy the owner drew, not a
 * fact this code holds, and hard-coding it would print a claim about a real show over a
 * photograph of real people on the strength of a mock-up.
 *
 * The honest version, and the one that is live until the owner writes a caption: the banner
 * shows the gallery photographs exactly as before, in the new frame, with NO caption plate at
 * all — no dark gradient, no maroon bar, no empty plate waiting to be filled. Arrows and dashes
 * work, the masthead reads the same, and the section looks finished rather than unfinished.
 * Captions are added per photograph in the portal (Events), and each panel grows its plate the
 * moment it has something true to say. A panel the owner has picked but not yet described also
 * shows no plate — see `hasCaption`.
 *
 * THE RAIL IS LINEAR AND THE OLD AUTO-ADVANCE IS GONE. The ends disable rather than wrap, which
 * is what the shared `CAROUSEL_ARROW` is built for and what lets a visitor tell how far along a
 * short sequence they are. Autoplay cannot survive that honestly — it would either stall on the
 * last panel or need the wrap the disabled arrows say does not exist — and it was the wrong
 * behaviour for this content anyway: a captioned banner is something to read, the page already
 * has one self-advancing slideshow in the hero, and a second one lower down competes with it.
 */

/** The one frame the banner draws, whatever is feeding it. */
interface Panel {
  key: string;
  image: string;
  title: string;
  kind: string;
  place: string;
  /** Whether this panel has a caption to draw. False for every gallery photograph. */
  captioned: boolean;
}

/**
 * The gallery folder is read at request time, so an empty answer is a real possibility (a
 * misnamed folder in a fresh checkout, a deploy that dropped `public/slideshow`). One file that
 * is known to exist beats a section that vanishes.
 */
const FALLBACK_IMAGES = ['/slideshow/fallback.jpg'];

/**
 * What the banner shows: the owner's captioned highlights if there are any, otherwise the
 * gallery photographs.
 *
 * Not a merge of the two. A captioned highlight and a gallery file are the same photograph
 * reached two ways, so showing both would put the same picture in the rail twice — once with
 * its caption and once without. The highlights are a deliberate, ordered selection; the gallery
 * is everything on disk in whatever order the filesystem returns. Once the owner has made a
 * selection, that is the section.
 */
function buildPanels(events: EventHighlight[], gallery: string[]): Panel[] {
  if (events.length > 0) {
    return events.map(event => ({
      key: event.id,
      image: event.image,
      title: event.title,
      kind: event.kind,
      place: event.place,
      captioned: hasCaption(event),
    }));
  }

  return gallery.map(image => ({
    key: image,
    image,
    title: '',
    kind: '',
    place: '',
    captioned: false,
  }));
}

export default function Slideshow() {
  const { events } = useEvents();
  const [gallery, setGallery] = useState<string[]>([]);
  const [loadingGallery, setLoadingGallery] = useState(true);
  const [broken, setBroken] = useState<Set<string>>(new Set());
  const [index, setIndex] = useState(0);

  /*
   * The gallery is fetched unconditionally, in parallel with the captions, even though it is
   * only used when there are no captions. Which of the two feeds the banner is not known until
   * both have answered, and waiting for the captions before asking for the photographs would
   * serialise two requests to show the frame that is most often the one on screen. The read is
   * a `readdir` of two folders.
   */
  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        const response = await fetch('/api/slideshow', { signal: controller.signal });
        if (!response.ok) throw new Error(`The gallery answered ${response.status}`);
        const body: unknown = await response.json();
        const images = (body as { images?: unknown })?.images;
        const paths = Array.isArray(images)
          ? images.filter((item): item is string => typeof item === 'string' && item !== '')
          : [];
        setGallery(paths.length > 0 ? paths : FALLBACK_IMAGES);
      } catch (error) {
        if (controller.signal.aborted) return;
        console.error('Error fetching slideshow images:', error);
        setGallery(FALLBACK_IMAGES);
      } finally {
        if (!controller.signal.aborted) setLoadingGallery(false);
      }
    })();

    return () => controller.abort();
  }, []);

  /*
   * A file that 404s is dropped rather than drawn. The gallery is a directory listing, so a
   * file removed between the read and the render is ordinary, and the browser's broken-image
   * box in a 3:1 banner is the most conspicuous failure on the page.
   */
  const panels = useMemo(
    () => buildPanels(events, gallery).filter(panel => !broken.has(panel.image)),
    [events, gallery, broken]
  );

  /*
   * Clamped in render rather than reset in an effect. The panel list changes under the visitor
   * at least once (the captions arrive after the first paint, and a broken file leaves mid-
   * sequence), and an effect that corrects the index would paint one frame of an empty banner
   * first. `Math.min` cannot.
   */
  const current = Math.min(index, Math.max(panels.length - 1, 0));
  const panel = panels[current];

  const go = useCallback(
    (to: number) => setIndex(Math.max(0, Math.min(to, panels.length - 1))),
    [panels.length]
  );

  // What the controls are moving through, in words, so their labels are true in both states:
  // "Next highlight" over a captioned selection the owner made, "Next photograph" over the
  // gallery folder, which is not a selection and not an event.
  const noun = events.length > 0 ? 'highlight' : 'photograph';
  const Noun = events.length > 0 ? 'Highlight' : 'Photograph';

  if (panels.length === 0) {
    // Nothing to show and the listing has not come back yet: hold the banner's place rather
    // than let the page reflow by a third of a screen when it does.
    if (loadingGallery) {
      return (
        <section className={cn(SECTION, BAND, 'relative')} aria-busy="true">
          <Botanicals />
          <div className={cn(CONTAINER, 'relative')}>
            <SectionMasthead
              eyebrow="Past events"
              title="Event"
              accent="Highlights"
              className={HEADING_GAP}
            />
            <div className="sm:px-14 lg:px-16">
              <div className="aspect-[4/5] w-full animate-pulse rounded-3xl bg-[var(--gold)]/10 motion-reduce:animate-none sm:aspect-[16/9] lg:aspect-[3/1]" />
            </div>
          </div>
        </section>
      );
    }
    // No photographs at all. A masthead over an empty frame says less than nothing.
    return null;
  }

  return (
    <section className={cn(SECTION, BAND, 'relative')}>
      <Botanicals />

      <div className={cn(CONTAINER, 'relative')}>
        <SectionMasthead
          eyebrow="Past events"
          title="Event"
          accent="Highlights"
          className={HEADING_GAP}
        />

        {/* A: the arrow gutters. The padding is what the arrows sit in at `sm` and up, so they
            can stand outside the banner as drawn without reaching past the container and
            giving the page a horizontal scrollbar. */}
        <div
          role="group"
          aria-roledescription="carousel"
          aria-label="Event highlights"
          className="sm:px-14 lg:px-16"
        >
          {/* B: the banner box. The dash row is in its flow on a phone and absolutely placed
              in its corner from `sm` up, which is the one difference between the two mock-ups
              and the reason this element exists. */}
          <div className="relative">
            {/* C: the frame. It carries the aspect ratio and the arrows, and deliberately does
                NOT clip — the arrows hang outside it at `sm` and up. The clipping is one level
                in, on D, which is what gives the photograph its rounded corners. */}
            <div className="relative aspect-[4/5] w-full sm:aspect-[16/9] lg:aspect-[3/1]">
              <div className="absolute inset-0 overflow-hidden rounded-3xl bg-[var(--ink)]/[0.06] shadow-[0_18px_50px_-30px_rgba(20,18,16,0.55)]">
                {panels.map((item, position) => {
                  // Only the current panel and its two neighbours are mounted. Mounting all of
                  // them is what the old version did, and with ten files in the gallery that is
                  // ten full-width images in the document at once; three keeps a click in
                  // either direction instant without asking the browser for the whole folder.
                  if (Math.abs(position - current) > 1) return null;
                  const showing = position === current;

                  return (
                    <div
                      key={item.key}
                      aria-hidden={showing ? undefined : 'true'}
                      className={cn(
                        'absolute inset-0 transition-opacity duration-500 motion-reduce:transition-none',
                        showing ? 'opacity-100' : 'pointer-events-none opacity-0'
                      )}
                    >
                      <Image
                        src={item.image}
                        /*
                         * Empty on purpose, in both states. A captioned panel prints its title
                         * and place in real text directly below, so alt text would read the
                         * caption out twice. An uncaptioned gallery photograph has no
                         * description anywhere in this codebase, and the old
                         * "Slideshow image 4" was not one — it told a screen reader the
                         * position it already gets from the labelled controls, dressed up as a
                         * description. Silence is the honest answer until there is a caption.
                         */
                        alt=""
                        fill
                        sizes={SIZES.full}
                        className="object-cover object-center"
                        onError={() =>
                          setBroken(previous => new Set(previous).add(item.image))
                        }
                      />

                      {item.captioned ? <Caption panel={item} /> : null}
                    </div>
                  );
                })}
              </div>

              <button
                type="button"
                onClick={() => go(current - 1)}
                disabled={current === 0}
                aria-label={`Previous ${noun}`}
                className={cn(
                  CAROUSEL_ARROW,
                  'absolute top-1/2 left-2 z-20 -translate-y-1/2 sm:-left-12 lg:-left-14'
                )}
              >
                <ChevronLeft size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={() => go(current + 1)}
                disabled={current === panels.length - 1}
                aria-label={`Next ${noun}`}
                className={cn(
                  CAROUSEL_ARROW,
                  'absolute top-1/2 right-2 z-20 -translate-y-1/2 sm:-right-12 lg:-right-14'
                )}
              >
                <ChevronRight size={18} strokeWidth={1.5} aria-hidden="true" />
              </button>
            </div>

            {/* The dashes: centred under the banner on a phone, in its bottom-right corner from
                `sm` up. One row rather than two, so there is one set of buttons in the
                accessibility tree instead of two identically named ones. `flex-wrap` because
                the count is the number of files in a folder, not the three the mock-up drew. */}
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2 sm:absolute sm:right-5 sm:bottom-5 sm:z-20 sm:mt-0 sm:justify-end">
              {panels.map((item, position) => (
                <button
                  key={item.key}
                  type="button"
                  onClick={() => go(position)}
                  aria-label={`Show ${noun} ${position + 1} of ${panels.length}`}
                  aria-current={position === current ? 'true' : undefined}
                  className={cn(
                    carouselDash(position === current),
                    // The dashes sit on the photograph from `sm` up, where the gold of an
                    // inactive dash can land on anything, so they take a dark halo there.
                    'cursor-pointer sm:shadow-[0_0_0_1px_rgba(20,18,16,0.25)]',
                    'focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)]'
                  )}
                />
              ))}
            </div>
          </div>

          {/* Position, for a reader who cannot see which dash is filled. Polite, so it is
              announced after whatever the button press itself said. */}
          <p className="sr-only" aria-live="polite">
            {panel?.captioned && panel.title
              ? `${panel.title}. ${Noun} ${current + 1} of ${panels.length}.`
              : `${Noun} ${current + 1} of ${panels.length}.`}
          </p>
        </div>
      </div>
    </section>
  );
}

/**
 * The caption plate: a dark gradient fading up from the bottom of the photograph, a short
 * maroon bar, the title, and the kind and place under it.
 *
 * The gradient is on the plate rather than on the whole frame because it is what makes white
 * type legible over an unknown photograph — a runway shot can be pale at the bottom — and a
 * panel with nothing to say must not be darkened for no reason. Which is why this component is
 * rendered conditionally rather than rendered empty.
 */
function Caption({ panel }: { panel: Panel }) {
  const meta = [panel.kind, panel.place].filter(part => part !== '');

  return (
    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/80 via-black/40 to-transparent p-5 pt-16 sm:p-7 sm:pt-24 lg:p-9 lg:pt-28">
      <div className="flex max-w-xl items-stretch gap-4">
        <span aria-hidden="true" className="w-[3px] shrink-0 rounded-full bg-[var(--wine)]" />
        <div className="min-w-0">
          {panel.title ? (
            <p className="font-serif text-2xl leading-tight font-normal text-white sm:text-3xl lg:text-4xl">
              {panel.title}
            </p>
          ) : null}

          {meta.length > 0 ? (
            <p
              className={cn(
                'flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-white/85 sm:text-sm',
                panel.title && 'mt-2'
              )}
            >
              {panel.kind ? <span>{panel.kind}</span> : null}
              {panel.kind && panel.place ? (
                <span aria-hidden="true" className="h-3 w-px bg-white/40" />
              ) : null}
              {panel.place ? (
                <span className="inline-flex items-center gap-1.5">
                  <MapPin size={13} strokeWidth={1.75} aria-hidden="true" />
                  {panel.place}
                </span>
              ) : null}
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}

'use client';

import { useEffect, useState } from 'react';
import {
  DEFAULT_EVENTS,
  parseEvents,
  visibleEvents,
  type EventHighlight,
} from '@/lib/content/events';

/**
 * The captions for the homepage's Event Highlights banner.
 *
 * THE EMPTY DEFAULT IS THE INITIAL STATE, AND THE SECTION IS BUILT FOR IT. The hook starts
 * with no highlights, which is the state the site is actually in: nobody has written a caption
 * yet. The server render and the first paint are therefore the uncaptioned banner — gallery
 * photographs, no plate — and the fetch can only ever *add* captions to it. A database that is
 * down, a 500, a slow connection, a visitor who leaves before it resolves: every one of those
 * leaves a section that looks finished rather than a heading over a blank strip.
 *
 * That is the same safety property `useShowcase` has, arrived at from the opposite direction.
 * There the default is the content that is live today and the stored value can only replace it;
 * here there is no content live today, so the default is nothing and the stored value can only
 * supply some.
 *
 * SEPARATE FROM `useShowcase` RATHER THAN A THIRD KEY ON IT. `useShowcase` fetches two lists
 * in one request because both of its sections are unconditionally on the homepage. This one is
 * a different setting behind a different public route with its own cache entry, and folding it
 * in would mean every page that wants a testimonial also waits on, and re-fetches, the event
 * captions. One round trip each, cached for thirty seconds, is the cheaper arrangement.
 *
 * NO LOADING STATE IS EXPOSED, deliberately: there is nothing to spin. The banner has real
 * photographs from the first frame, and a caption appearing a moment later is not an event the
 * visitor needs told about.
 */
export function useEvents(): { events: EventHighlight[] } {
  const [events, setEvents] = useState<EventHighlight[]>(DEFAULT_EVENTS);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      try {
        // `no-store` is about the *browser's* copy only; the CDN still caches the response for
        // everyone (see the route's Cache-Control). Without it a tab left open across an edit
        // keeps drawing the captions it fetched when it loaded.
        const response = await fetch('/api/events', {
          signal: controller.signal,
          cache: 'no-store',
        });
        if (!response.ok) return;
        const body: unknown = await response.json();
        if (!body || typeof body !== 'object') return;

        // Re-parsed on this side too. The endpoint is ours, but a cached response from an
        // older deploy is a real shape to defend against and the parser is already written.
        const parsed = parseEvents((body as { events?: unknown }).events);
        // Filtered again as well: the route already drops the hidden ones, and a response
        // cached from a deploy that did not would otherwise publish a panel the owner had
        // taken down. Two cheap filters are worth more than one assumption.
        if (parsed) setEvents(visibleEvents(parsed));
      } catch {
        // Keep the empty default. See above: this is the designed outcome, not a swallowed bug.
      }
    })();

    return () => controller.abort();
  }, []);

  return { events };
}

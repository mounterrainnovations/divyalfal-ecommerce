import { NextResponse } from 'next/server';
import { DEFAULT_EVENTS, readEvents, visibleEvents } from '@/lib/repositories/events';

/**
 * GET /api/events -> `{ events, source }`
 *
 * The public read behind the homepage's Event Highlights banner: the captions the owner has
 * written for the photographs on it, in the order they should appear.
 *
 * IT NEVER FAILS, like `/api/showcase`. A database that is down, a missing `SiteSetting` table,
 * a malformed row — each answers 200 with `DEFAULT_EVENTS`, which is empty, and an empty list
 * is a complete and honest answer here: the section falls back to the gallery photographs with
 * no caption plate, which is exactly what it shows today. A homepage section must not be able
 * to break because a query timed out, and this one cannot even look degraded when it does.
 *
 * `source` is for diagnosis, not for branching — with an empty default, `stored` and `default`
 * are indistinguishable from the markup, so the only way to tell a failed read from an
 * unconfigured section is this field and the server log beside it.
 *
 * HIDDEN HIGHLIGHTS DO NOT LEAVE THE SERVER. `visible: false` is the owner taking a panel down
 * — a caption they are still drafting, a show they would rather not lead with — so this
 * filters rather than letting the client decide. The storefront never needs the hidden ones,
 * and a draft caption sitting in a public JSON response would be published in all but name.
 *
 * `force-dynamic` because the point of the screen behind it is that an edit shows up.
 */
export const dynamic = 'force-dynamic';

export async function GET() {
  try {
    const events = visibleEvents(await readEvents());
    return NextResponse.json(
      { events, source: 'stored' },
      {
        // The same two numbers as `/api/showcase`, and the same promise: the portal tells the
        // owner an edit shows "within a minute", so 30 seconds of CDN cache plus 30 of
        // stale-while-revalidate is the longest a visitor can be served the old captions.
        // `must-revalidate` keeps a browser's own copy from outliving that, which is how the
        // number got shortened on the showcase route in the first place.
        headers: {
          'Cache-Control':
            'public, max-age=0, must-revalidate, s-maxage=30, stale-while-revalidate=30',
        },
      }
    );
  } catch (error) {
    console.error('[API] GET /api/events fell back to defaults:', error);
    return NextResponse.json({ events: DEFAULT_EVENTS, source: 'default' });
  }
}

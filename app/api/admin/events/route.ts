import { NextResponse } from 'next/server';
import { requireAdmin, unauthorizedResponse } from '@/lib/auth-guard';
import { isMissingTable, notSetUpResponse } from '@/lib/admin/not-set-up';
import { readEvents, saveEvents } from '@/lib/repositories/events';

/**
 * The portal's end of the homepage's event highlights.
 *
 * GET  /api/admin/events -> `{ events }`
 * PUT  /api/admin/events with `{ events }` -> `{ events }`, as stored
 *
 * UNLIKE THE PUBLIC ROUTE, THIS ONE REPORTS FAILURE. `/api/events` answers 200 with an empty
 * list whatever happens, because a visitor cannot act on an error and a homepage must not
 * break. An admin is the opposite case: someone who has just pressed Save needs to know
 * whether it landed, and "it worked" after a failed write is the one answer that would cost
 * them real work. So a read error is a 500 here, and the expected not-yet-migrated state is
 * the shared 503 every other admin route uses.
 *
 * THE RESPONSE IS WHAT WAS STORED, not what was sent. `saveEvents` re-parses before writing —
 * dropping an entry with no photograph, trimming the captions, making the ids unique — so
 * echoing the stored list back lets the screen replace its state with the truth rather than
 * keep showing a row the server quietly discarded.
 */

export async function GET(request: Request) {
  try {
    await requireAdmin(request);
  } catch {
    return unauthorizedResponse();
  }

  try {
    return NextResponse.json({ events: await readEvents() });
  } catch (error) {
    if (isMissingTable(error)) return notSetUpResponse();
    console.error('[API] GET /api/admin/events failed', error);
    return NextResponse.json({ error: 'Failed to load the event highlights' }, { status: 500 });
  }
}

export async function PUT(request: Request) {
  try {
    await requireAdmin(request);
  } catch {
    return unauthorizedResponse();
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: 'Invalid JSON body' }, { status: 400 });
  }

  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return NextResponse.json({ error: 'Expected an object' }, { status: 400 });
  }

  const patch = body as { events?: unknown };
  if (patch.events === undefined) {
    return NextResponse.json({ error: 'Nothing to save: expected `events`' }, { status: 400 });
  }

  try {
    return NextResponse.json({ events: await saveEvents(patch.events) });
  } catch (error) {
    // `saveEvents` throws a TypeError, and only a TypeError, for a body it will not store.
    // Its message is written for this reader, so it is passed through as the 400.
    if (error instanceof TypeError) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    if (isMissingTable(error)) return notSetUpResponse();
    console.error('[API] PUT /api/admin/events failed', error);
    return NextResponse.json({ error: 'Failed to save the event highlights' }, { status: 500 });
  }
}

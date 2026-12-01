import { Prisma } from '@prisma/client';
import { prisma } from '@/lib/db';
import {
  DEFAULT_EVENTS,
  EVENTS_KEY,
  hasCaption,
  parseEvents,
  visibleEvents,
  type EventHighlight,
} from '@/lib/content/events';

/**
 * The database half of the homepage's event highlights.
 *
 * WHY THE SPLIT. Exactly as in `lib/repositories/showcase.ts`: the types, the defaults and the
 * parser are pure and are imported by a `'use client'` hook on the public site, so they live in
 * `lib/content/events.ts`, a module with no `@prisma/client` import. Without the split, a
 * client component importing `DEFAULT_EVENTS` would pull the Prisma client into the browser
 * bundle.
 *
 * The pure half is re-exported here so a server-side caller has one import rather than two.
 */

export type { EventHighlight };
export { DEFAULT_EVENTS, EVENTS_KEY, hasCaption, parseEvents, visibleEvents };

/**
 * Every configured highlight, hidden ones included.
 *
 * Falls back to `DEFAULT_EVENTS`, which is empty — so an absent row, an unreadable one and a
 * deliberately emptied one all land in the same place, and that place is the honest one: the
 * section draws the gallery photographs with no caption over them. This is the one setting in
 * the codebase whose fallback is *not* the content the site shows today, because the content
 * the site shows today has no captions at all.
 */
export async function readEvents(): Promise<EventHighlight[]> {
  const row = await prisma.siteSetting.findUnique({ where: { key: EVENTS_KEY } });
  return parseEvents(row ? row.value : null) ?? DEFAULT_EVENTS;
}

/**
 * Replace the highlight list wholesale.
 *
 * Wholesale rather than per-entry for the same reason as the testimonials: the list is short
 * and its order is content, so the screen sends what the owner is looking at and there is no
 * merge to get wrong. The value is re-parsed before it is written, so an entry with no
 * photograph cannot reach the column even if a caller skipped validation — and what is stored
 * is therefore always what a read will return.
 */
export async function saveEvents(value: unknown): Promise<EventHighlight[]> {
  const list = parseEvents(value);
  if (!list) throw new TypeError('Expected an array of event highlights');

  await prisma.siteSetting.upsert({
    where: { key: EVENTS_KEY },
    create: { key: EVENTS_KEY, value: list as unknown as Prisma.InputJsonValue },
    update: { value: list as unknown as Prisma.InputJsonValue },
  });
  return list;
}

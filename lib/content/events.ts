/**
 * The captions on the homepage's Event Highlights banner.
 *
 * WHY THIS EXISTS. The owner's mock-up of that section draws a caption over the photograph —
 * a title, the kind of event, and a city ("Divyafal Showcase / Collection Launch · Bhopal").
 * The site has no such data. The banner is fed by `GET /api/slideshow`, which reads two folders
 * off disk and answers a flat list of paths: no titles, no event names, no places, nothing but
 * file names. So the caption in the mock-up is copy the owner drew, not a fact the site holds.
 *
 * WHICH LEAVES TWO OPTIONS, AND ONLY ONE OF THEM IS HONEST. Hard-coding that caption would
 * print "Collection Launch · Bhopal" over a photograph of real people at a real show, on the
 * shop's public homepage, on the strength of a mock-up. Either that show happened in Bhopal or
 * it did not, and this repository has no way to know which. A sentence like that is a claim the
 * shop is making, in its own voice, about its own history — not decoration a developer gets to
 * fill in to make a layout look finished. So the captions are editable instead, and until the
 * owner writes one there is no caption: the section shows the gallery photographs plain.
 *
 * WHY `SiteSetting` AND NOT A TABLE. Same reasoning as `lib/content/showcase.ts`, which this
 * file deliberately mirrors: one short ordered list, already-existing key/value JSON store, no
 * migration against a live database. An `Event` table would also imply more than is true — the
 * shop is not running an events calendar, it is captioning a photograph.
 *
 * This module is PURE: types, defaults and parsers, with no `@prisma/client` import, because
 * client components on the public site import it (see `lib/hooks/useEvents.ts`). Everything
 * that touches the database is in `lib/repositories/events.ts`.
 */

export const EVENTS_KEY = 'showcase.events';

export interface EventHighlight {
  id: string;
  /**
   * The photograph: a root-relative path (`/slideshow/dmw-136.jpg`) or a storage URL from the
   * media library. Required — an entry with no picture is not a banner panel, so it is dropped
   * rather than drawn as an empty frame.
   */
  image: string;
  /** The large line in the caption plate. Blank is allowed: see `hasCaption`. */
  title: string;
  /** What kind of event it was — "Collection Launch", "Trunk Show". Free text, not an enum. */
  kind: string;
  /** Where it happened. A city, as the mock-up draws it beside a pin. */
  place: string;
  /** Hidden rather than deleted, so a panel can be taken down without losing its caption. */
  visible: boolean;
}

/* ------------------------------------------------------------------------------------------ */
/* Defaults                                                                                    */
/* ------------------------------------------------------------------------------------------ */

/**
 * EMPTY, AND THAT IS THE WHOLE POINT OF THIS FILE.
 *
 * Every other default in `lib/content/` is the content that is live on the site today, lifted
 * out of source so a fallback renders exactly what the visitor saw before the setting existed.
 * There is no such content here. No event name, kind or city has ever been published beside
 * these photographs, so there is nothing to lift — and the one thing this array must not
 * contain is a plausible-sounding invention.
 *
 * Seeding it with the mock-up's own words would caption a real photograph of real people with
 * an event name and a city that nobody at the shop has confirmed: putting words in the shop's
 * mouth about something that either happened or did not. The section is built to look right
 * with this array empty (gallery photographs, no caption plate at all — see
 * `components/sections/slideshow.tsx`), and the portal gives the owner the fields to fill in.
 */
export const DEFAULT_EVENTS: EventHighlight[] = [];

/* ------------------------------------------------------------------------------------------ */
/* Parsing                                                                                     */
/* ------------------------------------------------------------------------------------------ */

const text = (value: unknown): string => (typeof value === 'string' ? value.trim() : '');

/**
 * Whether a highlight has anything to say, and therefore whether the banner draws its caption
 * plate at all.
 *
 * A panel whose three caption fields are blank is a photograph the owner picked but has not
 * described yet. Drawing the plate for it would put an empty dark gradient and a maroon bar
 * over the picture with nothing in them, which reads as a rendering fault. So the plate is
 * driven by this, per panel, rather than by whether any events are configured.
 */
export function hasCaption(event: EventHighlight): boolean {
  return event.title !== '' || event.kind !== '' || event.place !== '';
}

/**
 * A stored highlight list, or null when the stored value is not a list at all.
 *
 * Defensive in the same shape as `parseTestimonials`, and for the same reason: this stands
 * between a JSON column and the shop's front page, so one bad entry must not cost the owner
 * the other five. The rules, and why each one is the way it is:
 *
 *  - NOT AN ARRAY -> null, so the caller falls back to `DEFAULT_EVENTS` rather than rendering
 *    half a thought. A null is "there is no list here"; an empty array is "the owner's list is
 *    empty", and those are different answers the caller is entitled to tell apart.
 *  - NO IMAGE -> the entry is dropped. It is the one field with no sensible coercion: a banner
 *    panel is a photograph, and `<Image src="">` requests the current page, which Next logs as
 *    a failed image and the browser draws as a broken box.
 *  - EVERYTHING ELSE IS COERCED, NEVER REFUSED. A number where a title should be, a missing
 *    `visible`, whitespace for a place — each becomes the nearest sane value. Refusing the
 *    whole list over one of those would silently discard every other edit the owner had made.
 *  - IDS ARE MADE UNIQUE. They are React keys and the handle the admin screen edits by, so two
 *    panels sharing one id means edits landing on the wrong card and a key collision warning.
 *    A duplicate is re-keyed rather than dropped: the owner chose that photograph, and losing
 *    it to fix a key would be the worse trade.
 *
 * It cannot invent a caption. Nothing here supplies a default title, kind or place; a stored
 * entry that says only "this photograph" comes back saying only that.
 */
export function parseEvents(value: unknown): EventHighlight[] | null {
  if (!Array.isArray(value)) return null;

  const list: EventHighlight[] = [];
  const taken = new Set<string>();

  for (const [index, raw] of value.entries()) {
    if (!raw || typeof raw !== 'object') continue;
    const item = raw as Record<string, unknown>;

    const image = text(item.image);
    if (!image) continue;

    // `e${index}` is the fallback and also the collision breaker, so the id of a given entry
    // is a function of its position and nothing else — stable across reads of the same row.
    let id = text(item.id) || `e${index}`;
    if (taken.has(id)) id = `e${index}`;
    for (let suffix = 2; taken.has(id); suffix += 1) id = `e${index}-${suffix}`;
    taken.add(id);

    list.push({
      id,
      image,
      title: text(item.title),
      kind: text(item.kind),
      place: text(item.place),
      // Absent means shown. A row written before this field existed, or by a caller that
      // omitted it, should keep appearing rather than quietly vanish from the homepage.
      visible: typeof item.visible === 'boolean' ? item.visible : true,
    });
  }

  return list;
}

/** The ones the storefront draws, in order. Hidden entries are kept in storage, not shown. */
export function visibleEvents(events: EventHighlight[]): EventHighlight[] {
  return events.filter(event => event.visible);
}

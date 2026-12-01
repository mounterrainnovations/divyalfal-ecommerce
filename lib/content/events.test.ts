import { describe, expect, it } from 'vitest';
import {
  DEFAULT_EVENTS,
  hasCaption,
  parseEvents,
  visibleEvents,
  type EventHighlight,
} from './events';

/**
 * `parseEvents` stands between a JSON column and a caption printed over a photograph on the
 * shop's public homepage, so the cases that matter are the ones that would be visible there:
 * a banner panel with no picture in it, a caption the site invented, two panels fighting over
 * one React key, or a whole list refused because one entry was written badly.
 *
 * The last group is the reason this file exists at all. The section was asked for with a
 * caption the site has no data for, and the answer was to make it editable and show nothing
 * until it is edited. "Shows nothing until it is edited" is only true if the defaults really
 * are empty and the parser really cannot fill them in, so both are asserted here.
 */

// `Record<string, unknown>` rather than `Partial<EventHighlight>`: half the cases below are
// about what the parser does with a field of the wrong type, and a helper that only accepts
// the right ones could not express them.
const panel = (over: Record<string, unknown> = {}): Record<string, unknown> => ({
  image: '/slideshow/dmw-136.jpg',
  ...over,
});

describe('DEFAULT_EVENTS', () => {
  it('is empty, because the site has never published an event name, kind or place', () => {
    expect(DEFAULT_EVENTS).toEqual([]);
  });
});

describe('parseEvents', () => {
  it('refuses anything that is not an array, so the caller can fall back to the defaults', () => {
    expect(parseEvents(null)).toBeNull();
    expect(parseEvents(undefined)).toBeNull();
    expect(parseEvents('[]')).toBeNull();
    expect(parseEvents({ 0: panel() })).toBeNull();
    expect(parseEvents(42)).toBeNull();
  });

  it('tells an empty stored list apart from no stored list at all', () => {
    // The difference matters: one is "the owner removed every highlight", the other is "there
    // is no row yet". Both end up showing no captions, but only the second may be overwritten
    // by a default, and the repository decides that on the null.
    expect(parseEvents([])).toEqual([]);
    expect(parseEvents(null)).toBeNull();
  });

  it('keeps a well-formed entry exactly as written', () => {
    const parsed = parseEvents([
      {
        id: 'a',
        image: '/slideshow/dmw-136.jpg',
        title: 'Divyafal Showcase',
        kind: 'Collection Launch',
        place: 'Bhopal',
        visible: true,
      },
    ]);
    expect(parsed).toEqual([
      {
        id: 'a',
        image: '/slideshow/dmw-136.jpg',
        title: 'Divyafal Showcase',
        kind: 'Collection Launch',
        place: 'Bhopal',
        visible: true,
      },
    ]);
  });

  it('drops an entry with no photograph rather than drawing an empty banner', () => {
    const parsed = parseEvents([
      { title: 'A show with no picture' },
      { image: '   ', title: 'Whitespace is not a path' },
      { image: 42, title: 'Nor is a number' },
      panel({ title: 'Real' }),
    ]);
    expect(parsed).toHaveLength(1);
    expect(parsed?.[0].title).toBe('Real');
  });

  it('ignores an entry that is not an object at all', () => {
    const parsed = parseEvents(['/slideshow/dmw-136.jpg', null, 7, panel()]);
    expect(parsed).toHaveLength(1);
  });

  it('cannot invent a caption: a panel with only a picture stays uncaptioned', () => {
    const parsed = parseEvents([panel()]);
    expect(parsed?.[0]).toMatchObject({ title: '', kind: '', place: '' });
    expect(hasCaption(parsed![0])).toBe(false);
  });

  it('coerces a non-string caption field to blank instead of refusing the entry', () => {
    const parsed = parseEvents([panel({ title: 99, kind: null, place: { city: 'Bhopal' } })]);
    expect(parsed).toHaveLength(1);
    expect(parsed?.[0]).toMatchObject({ title: '', kind: '', place: '' });
  });

  it('trims the caption fields, so a stray space cannot pass for a caption', () => {
    const parsed = parseEvents([panel({ title: '  Divyafal Showcase  ', place: '   ' })]);
    expect(parsed?.[0].title).toBe('Divyafal Showcase');
    expect(parsed?.[0].place).toBe('');
  });

  it('treats a missing `visible` as shown, so an older row does not vanish', () => {
    const parsed = parseEvents([panel(), panel({ visible: 'yes' }), panel({ visible: false })]);
    expect(parsed?.map(event => event.visible)).toEqual([true, true, false]);
  });

  it('gives an entry an id when the stored one is missing, so React keys stay stable', () => {
    const parsed = parseEvents([panel(), panel()]);
    expect(parsed?.map(event => event.id)).toEqual(['e0', 'e1']);
  });

  it('re-keys a duplicate id rather than dropping the photograph it belongs to', () => {
    const parsed = parseEvents([panel({ id: 'same' }), panel({ id: 'same' }), panel({ id: 'same' })]);
    expect(parsed).toHaveLength(3);
    expect(new Set(parsed?.map(event => event.id)).size).toBe(3);
    expect(parsed?.[0].id).toBe('same');
  });

  it('breaks a collision with the generated id as well', () => {
    // The second entry's stored id is exactly the fallback the third would be given.
    const parsed = parseEvents([panel(), panel({ id: 'e0' }), panel({ id: 'e1' })]);
    expect(new Set(parsed?.map(event => event.id)).size).toBe(3);
  });

  it('keeps the owner’s order, because the banner is a sequence', () => {
    const parsed = parseEvents([
      panel({ id: 'one', title: 'One' }),
      panel({ id: 'two', title: 'Two' }),
      panel({ id: 'three', title: 'Three' }),
    ]);
    expect(parsed?.map(event => event.title)).toEqual(['One', 'Two', 'Three']);
  });

  it('round-trips its own defaults unchanged', () => {
    expect(parseEvents(DEFAULT_EVENTS)).toEqual(DEFAULT_EVENTS);
  });

  it('round-trips what it returns, so a save followed by a read is a fixed point', () => {
    const once = parseEvents([panel({ id: 'a', title: 'Showcase', visible: false }), panel()]);
    expect(parseEvents(once)).toEqual(once);
  });
});

describe('hasCaption', () => {
  const base: EventHighlight = {
    id: 'a',
    image: '/x.jpg',
    title: '',
    kind: '',
    place: '',
    visible: true,
  };

  it('is false when the owner has written nothing, so no plate is drawn', () => {
    expect(hasCaption(base)).toBe(false);
  });

  it('is true on any one field, because a kind or a place alone is still a caption', () => {
    expect(hasCaption({ ...base, title: 'Divyafal Showcase' })).toBe(true);
    expect(hasCaption({ ...base, kind: 'Collection Launch' })).toBe(true);
    expect(hasCaption({ ...base, place: 'Bhopal' })).toBe(true);
  });
});

describe('visibleEvents', () => {
  it('keeps the hidden ones in storage and out of the banner', () => {
    const events = parseEvents([
      panel({ id: 'a', visible: true }),
      panel({ id: 'b', visible: false }),
      panel({ id: 'c' }),
    ])!;
    expect(visibleEvents(events).map(event => event.id)).toEqual(['a', 'c']);
    expect(events).toHaveLength(3);
  });
});

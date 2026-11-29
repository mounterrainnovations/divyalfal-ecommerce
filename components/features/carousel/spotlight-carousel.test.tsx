/**
 * The spotlight band.
 *
 * What is worth a test here is what would be invisible until a visitor hit it: that the band
 * draws the footage that exists and nothing else, that it never plays more than one clip at a
 * time — or any clip at all when the visitor has asked for reduced motion, unless they press
 * play themselves — that the control bar reports and changes the real element, and that the
 * prev/next/dashes row tracks the rail and disappears when the rail cannot move.
 *
 * Nothing here asserts on a class string it made up. The layout is two breakpoints of
 * percentages that jsdom does not compute, so a test of them would only restate the source;
 * the centring and the absence of page overflow were measured in a browser instead. Where a
 * dash's state can only be seen in its classes, the expectation is `carouselDash`'s own
 * output, so restyling the furniture cannot make this file lie.
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { carouselDash } from '@/components/sections/section-shell';
import SpotlightCarousel, {
  formatClock,
  readEdges,
  resolvePlaying,
  SPOTLIGHT_CAPACITY,
  SPOTLIGHT_FOOTAGE,
} from './spotlight-carousel';

/**
 * jsdom has no `matchMedia`, and `useMedia` calls it on mount, so without this the component
 * cannot render at all. `reduce` is what the reduced-motion tests flip.
 */
function stubMatchMedia(reduce = false) {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: reduce && query.includes('prefers-reduced-motion'),
    media: query,
    onchange: null,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => false,
  }));
}

interface FakeObserver {
  callback: IntersectionObserverCallback;
  targets: Element[];
}

let observers: FakeObserver[] = [];

/**
 * jsdom has no IntersectionObserver, and the band skips the whole in-view path without one —
 * which is the path that carries the phone carousel. This keeps the instances so a test can
 * report ratios of its own and watch the dashes and the playback follow.
 */
function stubIntersectionObserver() {
  observers = [];
  vi.stubGlobal(
    'IntersectionObserver',
    class {
      callback: IntersectionObserverCallback;
      targets: Element[] = [];
      root = null;
      rootMargin = '';
      thresholds: number[] = [];
      constructor(callback: IntersectionObserverCallback) {
        this.callback = callback;
        observers.push(this);
      }
      observe(target: Element) {
        this.targets.push(target);
      }
      unobserve() {}
      disconnect() {}
      takeRecords(): IntersectionObserverEntry[] {
        return [];
      }
    }
  );
}

/** How much of each clip is inside the rail, keyed by clip id; anything unnamed is none of it. */
function reportInView(ratios: Record<string, number>) {
  const observer = observers[observers.length - 1];
  const entries = observer.targets.map(target => ({
    target,
    intersectionRatio: ratios[(target as HTMLElement).dataset.clipId ?? ''] ?? 0,
  })) as unknown as IntersectionObserverEntry[];
  act(() => {
    observer.callback(entries, observer as unknown as IntersectionObserver);
  });
}

/** jsdom's media element is a stub that logs "Not implemented"; these keep the console quiet. */
let play: ReturnType<typeof vi.fn>;
let pause: ReturnType<typeof vi.fn>;

beforeEach(() => {
  stubMatchMedia();
  stubIntersectionObserver();
  play = vi.fn(() => Promise.resolve());
  pause = vi.fn(() => {});
  vi.spyOn(HTMLMediaElement.prototype, 'play').mockImplementation(play);
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(pause);
  // jsdom implements neither fullscreen API, so the band would decide — correctly — not to
  // draw the button at all and there would be nothing to test. This is the Chrome answer.
  Object.defineProperty(document, 'fullscreenEnabled', { value: true, configurable: true });
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/**
 * Per-element spies, because WHICH clip was asked to play is the whole assertion.
 *
 * A spy on `HTMLMediaElement.prototype` records that something played but not dependably what;
 * an own property on each element is unambiguous. Installed after render, which is safe
 * because nothing is playing at that point — the band autoplays nothing.
 */
function watchPlayback(videos: HTMLVideoElement[]) {
  const plays = videos.map(video => {
    const spy = vi.fn(() => Promise.resolve());
    video.play = spy;
    return spy;
  });
  const pauses = videos.map(video => {
    const spy = vi.fn(() => {});
    video.pause = spy;
    return spy;
  });
  const called = (spies: ReturnType<typeof vi.fn>[]) =>
    videos.filter((_, index) => spies[index].mock.calls.length > 0);
  return {
    played: () => called(plays),
    paused: () => called(pauses),
    reset: () => [...plays, ...pauses].forEach(spy => spy.mockClear()),
  };
}

/**
 * jsdom has no layout, so a scroller is 0x0 and permanently "at rest". These are the numbers a
 * real one would report; `scroll` is dispatched because that is what the component listens to.
 */
function fakeScrollGeometry(
  el: HTMLElement,
  { scrollLeft, clientWidth, scrollWidth }: Record<string, number>
) {
  for (const [prop, value] of Object.entries({ scrollLeft, clientWidth, scrollWidth })) {
    Object.defineProperty(el, prop, { value, configurable: true, writable: true });
  }
  act(() => {
    fireEvent.scroll(el);
  });
}

/**
 * The bar learns a clip's length and position from the element's own events, which jsdom never
 * fires because nothing is decoding. This is one tick of a real player.
 */
function fakeMediaTime(video: HTMLVideoElement, currentTime: number, duration: number) {
  Object.defineProperty(video, 'duration', { value: duration, configurable: true });
  Object.defineProperty(video, 'currentTime', { value: currentTime, configurable: true });
  act(() => {
    fireEvent.loadedMetadata(video);
    fireEvent.timeUpdate(video);
  });
}

/**
 * The control names on card `n`, counting from one as the band labels them.
 *
 * Every name is the ACTION, not the state, which is why a clip that ships muted wears a button
 * called "Unmute": a control named after the condition it is already in tells a screen-reader
 * user nothing about what pressing it will do.
 */
const nameFor = (n: number) => ({
  play: `Play spotlight film ${n}`,
  pause: `Pause spotlight film ${n}`,
  unmute: `Unmute spotlight film ${n}`,
  mute: `Mute spotlight film ${n}`,
  fullscreen: `View spotlight film ${n} full screen`,
});

const videosIn = (container: HTMLElement) => Array.from(container.querySelectorAll('video'));

/** The dashes, found by the furniture that draws them rather than by a selector. */
const dashesIn = (container: HTMLElement) =>
  Array.from(container.querySelectorAll('span')).filter(
    span => span.className === carouselDash(true) || span.className === carouselDash(false)
  );

describe('readEdges', () => {
  it('reports nothing to scroll when the clips already fit', () => {
    expect(readEdges({ scrollLeft: 0, clientWidth: 1200, scrollWidth: 1200 })).toEqual({
      scrollable: false,
      atStart: true,
      atEnd: true,
    });
  });

  it('reports both ends and the middle', () => {
    const geometry = { clientWidth: 400, scrollWidth: 1200 };
    expect(readEdges({ ...geometry, scrollLeft: 0 })).toMatchObject({
      scrollable: true,
      atStart: true,
      atEnd: false,
    });
    expect(readEdges({ ...geometry, scrollLeft: 400 })).toMatchObject({
      atStart: false,
      atEnd: false,
    });
    expect(readEdges({ ...geometry, scrollLeft: 800 })).toMatchObject({
      atStart: false,
      atEnd: true,
    });
  });

  /**
   * The reason the comparison is not `===`. A snapped scroll position is fractional at most
   * zoom levels, so the last pixel of the strip is routinely unreachable by exact arithmetic
   * and the "next" control would never disable.
   */
  it('treats a sub-pixel shortfall at either end as the end', () => {
    expect(readEdges({ scrollLeft: 0.4, clientWidth: 400, scrollWidth: 1200 })).toMatchObject({
      atStart: true,
    });
    expect(readEdges({ scrollLeft: 799.6, clientWidth: 400, scrollWidth: 1200 })).toMatchObject({
      atEnd: true,
    });
  });
});

describe('formatClock', () => {
  it('prints m:ss with a padded seconds field', () => {
    expect(formatClock(0)).toBe('0:00');
    expect(formatClock(2)).toBe('0:02');
    expect(formatClock(15.8)).toBe('0:15');
    expect(formatClock(75)).toBe('1:15');
  });

  /** What a media element reports before metadata arrives, and for an endless stream. */
  it('reads an unknown or endless duration as zero rather than printing NaN', () => {
    expect(formatClock(Number.NaN)).toBe('0:00');
    expect(formatClock(Number.POSITIVE_INFINITY)).toBe('0:00');
    expect(formatClock(-1)).toBe('0:00');
  });
});

describe('resolvePlaying', () => {
  it('plays where the viewer is, and nothing when they are nowhere', () => {
    expect(resolvePlaying({ implicit: 'sp01', override: null, reducedMotion: false })).toBe('sp01');
    expect(resolvePlaying({ implicit: null, override: null, reducedMotion: false })).toBeNull();
  });

  it('plays nothing under reduced motion unless the viewer pressed play', () => {
    expect(resolvePlaying({ implicit: 'sp01', override: null, reducedMotion: true })).toBeNull();
    expect(
      resolvePlaying({ implicit: 'sp01', override: { id: 'sp01', play: true }, reducedMotion: true })
    ).toBe('sp01');
  });

  it('lets a press on pause hold against the pointer still sitting on the card', () => {
    expect(
      resolvePlaying({
        implicit: 'sp01',
        override: { id: 'sp01', play: false },
        reducedMotion: false,
      })
    ).toBeNull();
  });

  /** The reason the override carries an id: it has to expire rather than follow the viewer. */
  it('ignores a press once the viewer has moved to another clip', () => {
    for (const pressed of [true, false]) {
      expect(
        resolvePlaying({
          implicit: 'sp02',
          override: { id: 'sp01', play: pressed },
          reducedMotion: false,
        })
      ).toBe('sp02');
    }
  });
});

describe('SpotlightCarousel', () => {
  it('has room for six clips and draws only the ones that exist', () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);

    expect(SPOTLIGHT_CAPACITY).toBe(6);
    expect(SPOTLIGHT_FOOTAGE.length).toBeLessThanOrEqual(SPOTLIGHT_CAPACITY);
    expect(videos).toHaveLength(SPOTLIGHT_FOOTAGE.length);
    expect(videos.map(v => v.getAttribute('src'))).toEqual(SPOTLIGHT_FOOTAGE.map(c => c.src));
  });

  /**
   * Every src must be a file that is actually in the bucket. The guard is the point: the next
   * person to add a fifth clip gets a failure here if they add a name and no upload.
   */
  it('points only at the four clips the shop owns', () => {
    const { container } = render(<SpotlightCarousel />);
    expect(videosIn(container).map(v => v.getAttribute('src'))).toEqual([
      'https://duwwgyobnpuqsqdromzj.supabase.co/storage/v1/object/public/product-images/bg_video.webm',
      'https://duwwgyobnpuqsqdromzj.supabase.co/storage/v1/object/public/product-images/sp01.webm',
      'https://duwwgyobnpuqsqdromzj.supabase.co/storage/v1/object/public/product-images/sp02.webm',
      'https://duwwgyobnpuqsqdromzj.supabase.co/storage/v1/object/public/product-images/sp03.webm',
    ]);
  });

  it('ships every clip muted, looping, inline and metadata-only, and none of them autoplaying', () => {
    const { container } = render(<SpotlightCarousel />);
    for (const video of videosIn(container)) {
      expect(video).toHaveAttribute('preload', 'metadata');
      expect(video.muted).toBe(true);
      expect(video.loop).toBe(true);
      expect(video.autoplay).toBe(false);
      expect(video.hasAttribute('playsinline')).toBe(true);
    }
  });

  /** There are no poster assets, and none were invented to fill the prop. */
  it('ships no poster, because the shop owns none', () => {
    const { container } = render(<SpotlightCarousel />);
    for (const video of videosIn(container)) {
      expect(video.hasAttribute('poster')).toBe(false);
    }
  });

  it('draws the mock-up masthead, and no lotus rule under it', () => {
    const { container } = render(<SpotlightCarousel />);

    expect(screen.getByRole('heading', { name: 'Our Spotlight' })).toBeInTheDocument();
    expect(screen.getByText('Featured in motion')).toBeInTheDocument();
    expect(
      screen.getByText('A closer look at our craft, collections and the stories behind them.')
    ).toBeInTheDocument();
    // The lotus is the only thing drawn on that viewBox, so its absence is visible from here
    // without reaching into class names.
    expect(container.querySelector('svg[viewBox="0 0 32 20"]')).toBeNull();
  });

  /**
   * Queried through the DOM rather than by role and name: the row carries `hidden`, so it is
   * out of the accessibility tree and its buttons have no accessible name to match on — which
   * is the whole point of using the attribute. Four clips four-across is the desktop row, and
   * a row that cannot move has no business offering a way to move it.
   */
  it('hides the prev/next row while every clip fits', () => {
    const { container } = render(<SpotlightCarousel />);
    for (const label of ['Show previous spotlight videos', 'Show next spotlight videos']) {
      const control = container.querySelector(`[aria-label="${label}"]`);
      expect(control).not.toBeNull();
      expect(control).not.toBeVisible();
    }
    for (const dash of dashesIn(container)) expect(dash).not.toBeVisible();
  });

  it('disables the control that has nowhere to go and enables the other', () => {
    render(<SpotlightCarousel />);
    const scroller = screen.getByRole('group', { name: 'Spotlight videos' });

    fakeScrollGeometry(scroller, { scrollLeft: 0, clientWidth: 400, scrollWidth: 1600 });
    const previous = screen.getByRole('button', { name: 'Show previous spotlight videos' });
    const next = screen.getByRole('button', { name: 'Show next spotlight videos' });
    expect(previous).toBeDisabled();
    expect(next).toBeEnabled();

    fakeScrollGeometry(scroller, { scrollLeft: 600, clientWidth: 400, scrollWidth: 1600 });
    expect(previous).toBeEnabled();
    expect(next).toBeEnabled();

    fakeScrollGeometry(scroller, { scrollLeft: 1200, clientWidth: 400, scrollWidth: 1600 });
    expect(previous).toBeEnabled();
    expect(next).toBeDisabled();
  });

  it('pages the rail by most of a screenful in the direction pressed', async () => {
    render(<SpotlightCarousel />);
    const scroller = screen.getByRole('group', { name: 'Spotlight videos' });
    const scrollBy = vi.fn();
    scroller.scrollBy = scrollBy;

    fakeScrollGeometry(scroller, { scrollLeft: 600, clientWidth: 400, scrollWidth: 1600 });

    await userEvent.click(screen.getByRole('button', { name: 'Show next spotlight videos' }));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: 320, behavior: 'smooth' });

    await userEvent.click(screen.getByRole('button', { name: 'Show previous spotlight videos' }));
    expect(scrollBy).toHaveBeenLastCalledWith({ left: -320, behavior: 'smooth' });
  });

  it('shows one dash per clip, with the first lit before the rail has moved', () => {
    const { container } = render(<SpotlightCarousel />);
    const dashes = dashesIn(container);

    expect(dashes).toHaveLength(SPOTLIGHT_FOOTAGE.length);
    expect(dashes.map(dash => dash.className === carouselDash(true))).toEqual([
      true,
      false,
      false,
      false,
    ]);
  });

  /**
   * The phone carousel's whole mechanism: the card in the middle is the one the dash points at
   * and the only one playing, and the slivers of its neighbours at either edge are not it.
   */
  it('follows the rail: the centred card lights its dash and is the one that plays', () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    reportInView({ sp01: 0.14, sp02: 1, sp03: 0.14 });

    expect(dashesIn(container).map(dash => dash.className === carouselDash(true))).toEqual([
      false,
      false,
      true,
      false,
    ]);
    expect(watch.played()).toEqual([videos[2]]);
  });

  it('plays one clip on hover and stops it again on leave', async () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    await userEvent.hover(videos[1]);
    expect(watch.played()).toEqual([videos[1]]);

    watch.reset();
    await userEvent.unhover(videos[1]);
    expect(watch.played()).toEqual([]);
    expect(watch.paused()).toEqual(videos);
  });

  it('pauses every other clip whenever one starts, so only one ever runs', async () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    await userEvent.hover(videos[2]);
    watch.reset();
    await userEvent.hover(videos[0]);

    expect(watch.played()).toEqual([videos[0]]);
    expect(watch.paused()).toEqual([videos[1], videos[2], videos[3]]);
  });

  it('plays the clip whose controls are focused, so a keyboard reaches the footage too', () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    act(() => {
      fireEvent.focus(screen.getByRole('button', { name: nameFor(3).unmute }));
    });
    expect(watch.played()).toEqual([videos[2]]);
  });

  it('never plays anything under prefers-reduced-motion', async () => {
    stubMatchMedia(true);
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    await userEvent.hover(videos[0]);
    reportInView({ bg_video: 1 });

    expect(watch.played()).toEqual([]);
  });
});

describe("SpotlightCarousel's control bar", () => {
  it('gives every control on every card its own accessible name', () => {
    render(<SpotlightCarousel />);
    for (let n = 1; n <= SPOTLIGHT_FOOTAGE.length; n += 1) {
      const names = nameFor(n);
      expect(screen.getByRole('button', { name: names.play })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: names.unmute })).toBeInTheDocument();
      expect(screen.getByRole('button', { name: names.fullscreen })).toBeInTheDocument();
    }
  });

  it('pauses the clip the viewer is on, and resumes it on the next press', async () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    await userEvent.hover(videos[0]);
    // The element's own event is what flips the button's label; the band never assumes the
    // browser honoured `play()`.
    act(() => {
      fireEvent.play(videos[0]);
    });
    watch.reset();

    await userEvent.click(screen.getByRole('button', { name: nameFor(1).pause }));
    expect(watch.paused()).toContain(videos[0]);
    expect(watch.played()).toEqual([]);

    act(() => {
      fireEvent.pause(videos[0]);
    });
    watch.reset();
    await userEvent.click(screen.getByRole('button', { name: nameFor(1).play }));
    expect(watch.played()).toEqual([videos[0]]);
  });

  it('frees the next clip the viewer points at after a pause', async () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    await userEvent.hover(videos[0]);
    act(() => {
      fireEvent.play(videos[0]);
    });
    await userEvent.click(screen.getByRole('button', { name: nameFor(1).pause }));
    act(() => {
      fireEvent.pause(videos[0]);
    });
    watch.reset();

    await userEvent.hover(videos[1]);
    expect(watch.played()).toEqual([videos[1]]);
  });

  /** A press is consent, and it is the only thing that overrules reduced motion. */
  it('still plays a clip a reduced-motion visitor presses play on', async () => {
    stubMatchMedia(true);
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    const watch = watchPlayback(videos);

    await userEvent.click(screen.getByRole('button', { name: nameFor(2).play }));
    expect(watch.played()).toEqual([videos[1]]);
  });

  it('mutes and unmutes the clip it was pressed on, and only that clip', async () => {
    const { container } = render(<SpotlightCarousel />);
    const videos = videosIn(container);
    expect(videos.every(video => video.muted)).toBe(true);

    await userEvent.click(screen.getByRole('button', { name: nameFor(2).unmute }));
    expect(videos.map(video => video.muted)).toEqual([true, false, true, true]);

    await userEvent.click(screen.getByRole('button', { name: nameFor(2).mute }));
    expect(videos.map(video => video.muted)).toEqual([true, true, true, true]);
  });

  it('prints the elapsed and total time the element reports', () => {
    const { container } = render(<SpotlightCarousel />);

    expect(screen.getAllByText('0:00 / 0:00')).toHaveLength(SPOTLIGHT_FOOTAGE.length);
    fakeMediaTime(videosIn(container)[0], 2.4, 15.2);
    expect(screen.getByText('0:02 / 0:15')).toBeInTheDocument();
  });

  /**
   * The bug this covers shipped once and was visible on the homepage: "0:07 / 0:00" with a
   * progress line that could never fill. The page is server-rendered, so the browser parses
   * `<video preload="metadata">` and fetches the header before React hydrates — on a warm
   * cache `loadedmetadata` has been and gone before there is a listener, and no event will
   * ever announce the length again. The element itself still knows.
   */
  it('takes the length off the element when the metadata beat hydration to it', () => {
    const prototype = HTMLMediaElement.prototype;
    const original = (['readyState', 'duration'] as const).map(
      key => [key, Object.getOwnPropertyDescriptor(prototype, key)] as const
    );
    Object.defineProperty(prototype, 'readyState', {
      value: HTMLMediaElement.HAVE_METADATA,
      configurable: true,
    });
    Object.defineProperty(prototype, 'duration', { value: 12, configurable: true });

    try {
      render(<SpotlightCarousel />);
      expect(screen.getAllByText('0:00 / 0:12')).toHaveLength(SPOTLIGHT_FOOTAGE.length);
    } finally {
      for (const [key, descriptor] of original) {
        if (descriptor) Object.defineProperty(prototype, key, descriptor);
      }
    }
  });

  it('fills the progress line in proportion to the elapsed time', () => {
    const { container } = render(<SpotlightCarousel />);
    const card = container.querySelectorAll<HTMLElement>('[data-clip-id]')[0];
    const fill = card.querySelector<HTMLElement>('[aria-hidden="true"] > div');

    expect(fill?.style.width).toBe('0%');
    fakeMediaTime(videosIn(container)[0], 5, 20);
    expect(fill?.style.width).toBe('25%');
  });

  it('asks the element itself for fullscreen', async () => {
    const { container } = render(<SpotlightCarousel />);
    const requestFullscreen = vi.fn(() => Promise.resolve());
    videosIn(container)[2].requestFullscreen = requestFullscreen;

    await userEvent.click(screen.getByRole('button', { name: nameFor(3).fullscreen }));
    expect(requestFullscreen).toHaveBeenCalledTimes(1);
  });

  /** A control that cannot do anything — an iframe with no `allowfullscreen` — is not drawn. */
  it('omits the fullscreen control where the browser has no fullscreen', () => {
    Object.defineProperty(document, 'fullscreenEnabled', { value: false, configurable: true });
    render(<SpotlightCarousel />);

    expect(screen.queryByRole('button', { name: nameFor(1).fullscreen })).toBeNull();
    expect(screen.getByRole('button', { name: nameFor(1).play })).toBeInTheDocument();
  });
});

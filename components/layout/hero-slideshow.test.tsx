// The hero's plate changer. What is worth pinning here is the part you cannot see by looking
// at it: that the index wraps instead of running off the end, that the thing stops advancing
// when someone is hovering or reading it, and — the one a designer will never catch in a
// browser — that a visitor who has asked for reduced motion gets no auto-advance at all.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { act, cleanup, createEvent, fireEvent, render, screen } from '@testing-library/react';
import HeroSlideshow, { advanceIndex, type HeroSlide } from './hero-slideshow';

const SLIDES: HeroSlide[] = [
  { src: '/slideshow/a.jpg', alt: 'First plate', position: '50% 50%' },
  { src: '/slideshow/b.jpg', alt: 'Second plate', position: '50% 50%' },
  { src: '/slideshow/c.jpg', alt: 'Third plate', position: '50% 50%' },
];

/**
 * jsdom has no `matchMedia`, and `useMedia` is the only thing between this component and the
 * reduced-motion setting, so the stub is the test fixture.
 */
function stubMatchMedia(reduceMotion: boolean) {
  vi.stubGlobal(
    'matchMedia',
    vi.fn((query: string) => ({
      matches: query.includes('prefers-reduced-motion') ? reduceMotion : false,
      media: query,
      addEventListener: vi.fn(),
      removeEventListener: vi.fn(),
      addListener: vi.fn(),
      removeListener: vi.fn(),
      onchange: null,
      dispatchEvent: vi.fn(),
    }))
  );
}

/** The slide whose wrapper is not `aria-hidden` is the one on screen. */
function visibleSlideAlt(): string | null {
  for (const slide of SLIDES) {
    const image = screen.getByAltText(slide.alt);
    if (image.parentElement?.getAttribute('aria-hidden') === 'false') return slide.alt;
  }
  return null;
}

beforeEach(() => {
  stubMatchMedia(false);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

/**
 * Firing a pointer event that React will actually route, carrying a `pointerType`.
 *
 * Two separate traps here, and the first draft of this helper fell into both. jsdom does not
 * implement `PointerEvent`, so `fireEvent.pointerEnter(el, { pointerType })` builds a plain
 * `Event` and drops the property the component branches on. And a hand-rolled
 * `new Event('pointerenter')` never reaches React's handler at all — which made the touch
 * test pass for the wrong reason, since "did not pause" is also what you get when the event
 * is never delivered.
 *
 * `createEvent` builds the object `fireEvent` would, so React routes it; the property is then
 * defined on that instance.
 */
function pointerEnterWith(element: Element, pointerType: string) {
  // `pointerenter` does not bubble, and React derives `onPointerEnter` from the bubbling
  // `pointerover` at its root container. Dispatching the enter event directly therefore
  // reaches nothing — which is what made the first two versions of this helper useless.
  const event = createEvent.pointerOver(element);
  Object.defineProperty(event, 'pointerType', { value: pointerType });
  fireEvent(element, event);
}

describe('advanceIndex', () => {
  it('steps forward and wraps past the last slide', () => {
    expect(advanceIndex(0, 4)).toBe(1);
    expect(advanceIndex(2, 4)).toBe(3);
    expect(advanceIndex(3, 4)).toBe(0);
  });

  // `-1 % 4` is -1 in JavaScript, so a naive modulo hands back a negative index and the hero
  // renders nothing the first time anyone steps back from the first slide.
  it('wraps backwards without producing a negative index', () => {
    expect(advanceIndex(0, 4, -1)).toBe(3);
    expect(advanceIndex(2, 4, -1)).toBe(1);
  });

  it('is 0 for an empty set rather than NaN', () => {
    expect(advanceIndex(0, 0)).toBe(0);
  });
});

describe('HeroSlideshow', () => {
  /*
   * A class assertion, which this suite otherwise avoids — and the exception is deliberate,
   * because here the class IS the fix.
   *
   * The root was `relative h-full w-full`. A percentage height does not resolve against a
   * parent sized only by `min-height`, which is exactly how the hero is sized below `lg`
   * (above it an aspect ratio makes the height definite, which is why the desktop was fine).
   * So on a phone this element collapsed to zero pixels and took all four `fill` photographs
   * with it: the hero box still measured 375x544 and every overflow check still passed, but
   * the section was empty. It shipped.
   *
   * jsdom has no layout engine, so no test here can measure the collapse. Pinning the rule
   * that prevents it is the honest second best, and a reviewer who sees this fail will find
   * the reasoning in `hero-slideshow.tsx`.
   */
  /*
   * The hover-pause used to apply to every pointer type. On a phone that stopped the hero for
   * good: a touch fires `pointerenter`, and `pointerleave` frequently never arrives, so one tap
   * — or a scroll that began on the photograph — left the slideshow paused for the rest of the
   * visit. The owner reported it as "the photo doesn't auto scroll".
   */
  it('does not pause when a finger touches it, because a touch is not a hover', () => {
    vi.useFakeTimers();
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" intervalMs={1000} />);
    const region = screen.getByRole('region', { name: 'Runway photographs' });

    // A touch arrives and — as on a real device — no matching leave ever follows.
    pointerEnterWith(region, 'touch');
    act(() => void vi.advanceTimersByTime(1000));

    expect(visibleSlideAlt()).toBe('Second plate');
  });

  it('still pauses for anything that is not a touch, which is a deliberate look', () => {
    vi.useFakeTimers();
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" intervalMs={1000} />);
    const region = screen.getByRole('region', { name: 'Runway photographs' });

    pointerEnterWith(region, 'mouse');
    act(() => void vi.advanceTimersByTime(5000));

    expect(visibleSlideAlt()).toBe('First plate');
  });

  it('fills its parent by absolute positioning, never by a percentage height', () => {
    const { container } = render(<HeroSlideshow slides={SLIDES} label="Runway photographs" />);
    const root = container.firstElementChild;

    expect(root).toHaveClass('absolute', 'inset-0');
    expect(root?.className).not.toContain('h-full');
  });

  it('shows the first slide, and gives only it loading priority', () => {
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" />);

    expect(visibleSlideAlt()).toBe('First plate');
    // next/image omits `loading` entirely on a priority image and sets `lazy` on every other
    // one, so the absence of the attribute on the first plate *is* the priority.
    expect(screen.getByAltText('First plate')).not.toHaveAttribute('loading');
    expect(screen.getByAltText('Second plate')).toHaveAttribute('loading', 'lazy');
    expect(screen.getByAltText('Third plate')).toHaveAttribute('loading', 'lazy');
  });

  it('auto-advances and wraps back to the first slide', () => {
    vi.useFakeTimers();
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" intervalMs={1000} />);

    act(() => void vi.advanceTimersByTime(1000));
    expect(visibleSlideAlt()).toBe('Second plate');

    act(() => void vi.advanceTimersByTime(1000));
    expect(visibleSlideAlt()).toBe('Third plate');

    act(() => void vi.advanceTimersByTime(1000));
    expect(visibleSlideAlt()).toBe('First plate');
  });

  it('pauses while the pointer is over it and resumes when it leaves', () => {
    vi.useFakeTimers();
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" intervalMs={1000} />);
    const region = screen.getByRole('region', { name: 'Runway photographs' });

    // `pointerType` is now load-bearing: only a mouse pauses. A bare event has no type and
    // is therefore not a hover, which is the whole point of the fix this guards.
    fireEvent.pointerEnter(region, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(5000));
    expect(visibleSlideAlt()).toBe('First plate');

    fireEvent.pointerLeave(region, { pointerType: 'mouse' });
    act(() => void vi.advanceTimersByTime(1000));
    expect(visibleSlideAlt()).toBe('Second plate');
  });

  it('pauses while something inside it has focus', () => {
    vi.useFakeTimers();
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" intervalMs={1000} />);

    act(() => screen.getByRole('button', { name: 'Show slide 2 of 3' }).focus());
    act(() => void vi.advanceTimersByTime(5000));
    // Focusing a dot does not select it; it only stops the hero moving under the reader.
    expect(visibleSlideAlt()).toBe('First plate');
  });

  it('does not auto-advance when reduced motion is preferred', () => {
    stubMatchMedia(true);
    vi.useFakeTimers();
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" intervalMs={1000} />);

    act(() => void vi.advanceTimersByTime(10_000));
    expect(visibleSlideAlt()).toBe('First plate');
  });

  it('still lets a reduced-motion visitor choose a slide with the dots', () => {
    stubMatchMedia(true);
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" />);

    fireEvent.click(screen.getByRole('button', { name: 'Show slide 3 of 3' }));
    expect(visibleSlideAlt()).toBe('Third plate');
  });

  it('names every dot and marks the current one', () => {
    render(<HeroSlideshow slides={SLIDES} label="Runway photographs" />);

    const dots = screen.getAllByRole('button');
    expect(dots.map(dot => dot.getAttribute('aria-label'))).toEqual([
      'Show slide 1 of 3',
      'Show slide 2 of 3',
      'Show slide 3 of 3',
    ]);
    expect(dots[0]).toHaveAttribute('aria-current', 'true');
    expect(dots[1]).not.toHaveAttribute('aria-current');
  });

  it('draws no dots for a single slide, and nothing at all for none', () => {
    const { container } = render(
      <HeroSlideshow slides={[SLIDES[0]]} label="Runway photographs" />
    );
    expect(screen.queryByRole('button')).toBeNull();
    expect(container.querySelector('img')).not.toBeNull();

    cleanup();
    const empty = render(<HeroSlideshow slides={[]} label="Runway photographs" />);
    expect(empty.container).toBeEmptyDOMElement();
  });
});

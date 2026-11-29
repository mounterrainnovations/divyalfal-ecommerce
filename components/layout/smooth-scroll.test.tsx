import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * What is worth pinning about smooth scrolling is not that it scrolls smoothly — that is the
 * library's job and it has its own tests. It is the three rules wrapped around it, each of
 * which is a silent regression waiting to happen:
 *
 *   1. it must not run at all under `prefers-reduced-motion: reduce`;
 *   2. it must stop while a dialog has locked the body, and start again afterwards;
 *   3. it must never be constructed on a portal route.
 *
 * Lenis is mocked rather than exercised: jsdom has no layout, so a real instance would measure
 * a zero-height document and tell us nothing. What matters here is *whether and when* it is
 * constructed, started, stopped and destroyed.
 */

const instances: Array<{
  start: ReturnType<typeof vi.fn>;
  stop: ReturnType<typeof vi.fn>;
  destroy: ReturnType<typeof vi.fn>;
  raf: ReturnType<typeof vi.fn>;
}> = [];

vi.mock('lenis', () => ({
  default: class {
    start = vi.fn();
    stop = vi.fn();
    destroy = vi.fn();
    raf = vi.fn();
    constructor() {
      instances.push(this);
    }
  },
}));

/** Drives `matchMedia`, including the `change` listeners the component registers. */
let reduced = false;
const listeners = new Set<() => void>();

beforeEach(() => {
  instances.length = 0;
  listeners.clear();
  reduced = false;
  document.body.style.overflow = '';

  /*
   * `matches` is a GETTER, not a value. The component calls `matchMedia` once and then reads
   * `motion.matches` later, inside the change handler — so a plain property would freeze the
   * answer at construction and the two live-toggle tests below could never pass. That is a
   * faithful model of the real `MediaQueryList`, whose `matches` is live.
   */
  vi.stubGlobal('matchMedia', (query: string) => ({
    get matches() {
      return query.includes('prefers-reduced-motion') ? reduced : false;
    },
    media: query,
    addEventListener: (_: string, fn: () => void) => listeners.add(fn),
    removeEventListener: (_: string, fn: () => void) => listeners.delete(fn),
  }));

  /*
   * The stub must NOT invoke its callback. The component's rAF callback re-schedules itself,
   * so a stub that calls through synchronously recurses until the stack blows — which is
   * exactly what happened the first time this file ran. Recording the handle is enough: what
   * these tests assert is whether Lenis exists, not that it animated.
   */
  vi.stubGlobal('requestAnimationFrame', () => 1);
  vi.stubGlobal('cancelAnimationFrame', vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.resetModules();
});

async function renderSmoothScroll() {
  const { default: SmoothScroll } = await import('./smooth-scroll');
  return render(<SmoothScroll />);
}

describe('SmoothScroll', () => {
  it('starts Lenis on an ordinary visit', async () => {
    await renderSmoothScroll();
    expect(instances).toHaveLength(1);
  });

  it('renders nothing, because it is a behaviour rather than a box', async () => {
    const { container } = await renderSmoothScroll();
    expect(container).toBeEmptyDOMElement();
  });

  it('does not construct Lenis at all under prefers-reduced-motion', async () => {
    reduced = true;
    await renderSmoothScroll();
    // Not "constructed then stopped" — never constructed. Scrolling stays the browser's.
    expect(instances).toHaveLength(0);
  });

  it('tears Lenis down when the visitor turns reduced motion on mid-session', async () => {
    await renderSmoothScroll();
    expect(instances).toHaveLength(1);

    reduced = true;
    listeners.forEach(fn => fn());

    expect(instances[0].destroy).toHaveBeenCalled();
  });

  it('builds a fresh instance when reduced motion is turned back off', async () => {
    reduced = true;
    await renderSmoothScroll();
    expect(instances).toHaveLength(0);

    reduced = false;
    listeners.forEach(fn => fn());

    expect(instances).toHaveLength(1);
  });

  it('destroys Lenis on unmount, so a route change cannot leak a rAF loop', async () => {
    const { unmount } = await renderSmoothScroll();
    const lenis = instances[0];
    unmount();
    expect(lenis.destroy).toHaveBeenCalled();
  });
});

describe('SmoothScroll and anything that locks the body', () => {
  /**
   * The component watches `document.body` for `overflow: hidden` rather than exposing an API
   * for dialogs to call. jsdom runs MutationObserver callbacks as microtasks, so each
   * assertion waits a tick.
   */
  const tick = () => new Promise(resolve => setTimeout(resolve, 0));

  it('stops while a dialog has locked the page', async () => {
    await renderSmoothScroll();
    const lenis = instances[0];

    document.body.style.overflow = 'hidden';
    await tick();

    expect(lenis.stop).toHaveBeenCalled();
  });

  it('starts again when the dialog gives the page back', async () => {
    await renderSmoothScroll();
    const lenis = instances[0];

    document.body.style.overflow = 'hidden';
    await tick();
    document.body.style.overflow = '';
    await tick();

    expect(lenis.start).toHaveBeenCalled();
  });
});

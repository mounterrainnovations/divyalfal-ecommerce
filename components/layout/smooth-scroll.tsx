'use client';

import { useEffect } from 'react';
import Lenis from 'lenis';

/**
 * Lenis smooth scrolling, for the storefront only.
 *
 * ## What it actually does, and why that matters for everything else on the page
 *
 * Lenis does not transform a wrapper. It intercepts wheel and touch input, eases a target
 * value, and drives the window's real scroll position every frame. Everything that depends on
 * that position therefore keeps working untouched: the fixed header, `position: sticky` on the
 * product page, every `IntersectionObserver` on the homepage, and `scrollIntoView`. That is the
 * whole reason this is safe to add to a page already carrying four carousels and a scroll-
 * condensing navigation bar.
 *
 * It also only governs the *page*. The carousels scroll `overflow-x-auto` elements, which Lenis
 * leaves alone, so the spotlight rail and the category strip behave exactly as they did.
 *
 * ## Three things it must not do
 *
 * **1. It must not run for someone who asked for less motion.** Smooth scrolling is the single
 * most motion-heavy thing a site can do to a person: it takes the one interaction they control
 * directly and adds inertia to it, which for a vestibular disorder is not a flourish but a
 * symptom trigger. `prefers-reduced-motion: reduce` therefore does not merely shorten the
 * easing — it destroys the instance and hands scrolling back to the browser. The listener is
 * live, so toggling the OS setting takes effect without a reload.
 *
 * **2. It must not run in the portal.** `SiteChrome` already decides storefront vs `/dashboard`
 * and renders this only on the former. An admin screen is a working tool with sticky table
 * heads, sheets that lock the body, and people scanning long lists — inertia there is friction,
 * not polish.
 *
 * **3. It must not keep scrolling underneath a dialog.** Everything that opens over the page
 * locks the body with `overflow: hidden`, and Lenis would happily go on scrolling the document
 * behind it, because wheel events still reach the window. Rather than making every dialog in
 * the codebase reach in here — there are several, and the next one would forget — this watches
 * `document.body` for exactly that style landing and stops itself while it is there. Zero
 * coupling, and it covers dialogs that do not exist yet.
 *
 * ## The feel
 *
 * `lerp: 0.1` with the default easing is roughly a 300ms settle: enough to read as considered
 * on a couture site, short enough that a flick still lands where the hand expected. Anything
 * slower and the page starts arguing with the person scrolling it.
 */
export default function SmoothScroll() {
  useEffect(() => {
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');

    let lenis: Lenis | null = null;
    let frame = 0;
    let bodyWatcher: MutationObserver | null = null;

    function start() {
      if (lenis || motion.matches) return;

      lenis = new Lenis({
        lerp: 0.1,
        // Wheel input is eased; a touch drag is not. A finger on glass already *is* the
        // scroll position, and interposing inertia there feels like lag rather than polish.
        smoothWheel: true,
        syncTouch: false,
      });

      const raf = (time: number) => {
        lenis?.raf(time);
        frame = requestAnimationFrame(raf);
      };
      frame = requestAnimationFrame(raf);

      // See note 3 above: stop while anything has locked the body, start again when it lets go.
      bodyWatcher = new MutationObserver(() => {
        if (!lenis) return;
        if (document.body.style.overflow === 'hidden') lenis.stop();
        else lenis.start();
      });
      bodyWatcher.observe(document.body, { attributes: true, attributeFilter: ['style'] });
    }

    function stop() {
      cancelAnimationFrame(frame);
      bodyWatcher?.disconnect();
      bodyWatcher = null;
      lenis?.destroy();
      lenis = null;
    }

    // `change` rather than the deprecated `addListener`, and the handler is the whole
    // start/stop pair so the setting can be toggled either way at any time.
    const onMotionChange = () => (motion.matches ? stop() : start());
    motion.addEventListener('change', onMotionChange);

    start();

    return () => {
      motion.removeEventListener('change', onMotionChange);
      stop();
    };
  }, []);

  // Nothing is rendered. This is a behaviour, not a box, and giving it a wrapper element would
  // put a div between the layout and its children for no reason.
  return null;
}

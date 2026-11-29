'use client';

import { useEffect, useState, useSyncExternalStore } from 'react';
import { Check, Share2 } from 'lucide-react';

/**
 * The share control beside the garment's name.
 *
 * WHY IT RENDERS NOTHING UNTIL IT KNOWS IT CAN WORK. Both ways of sharing a URL are
 * capabilities of the visitor's browser, not of this page: `navigator.share` exists on phones
 * and on Safari but not in most desktop Chrome installs, and `navigator.clipboard` is absent
 * (or throws) outside a secure context. A control that is always drawn and sometimes does
 * nothing is worse than no control — the visitor taps it, nothing happens, and they have
 * learned the site is broken. So the button is `null` in the server's HTML and through
 * hydration, and appears a frame later once the capability has been read, which is a fair
 * price for never being dead.
 *
 * WHY `useSyncExternalStore` AND NOT A `useState` SET FROM AN EFFECT. The capability has to be
 * read on the client only — reading `navigator` while rendering on the server throws, and
 * rendering the button on the server would hydrate against a client that may not have the
 * API. `useSyncExternalStore` is the hook built for exactly that: `getServerSnapshot` returns
 * 'unknown' and is also what hydration uses, so the server's HTML and the first client render
 * agree, and the real value arrives in the commit afterwards. The obvious alternative — a
 * `useState` assigned inside `useEffect(…, [])` — is a cascading render that React's own lint
 * rule (`react-hooks/set-state-in-effect`) rejects, and it would re-render this component
 * twice on every product page for a value that never changes. `subscribe` is a no-op because
 * a browser does not gain `navigator.share` while the page is open; there is nothing to
 * subscribe to.
 *
 * WHY THE FALLBACK IS CONFIRMED VISIBLY. The native share sheet confirms itself: the visitor
 * watches it open. Copying to the clipboard has no such feedback, so the icon becomes a tick
 * and a line of text appears in a live region for two seconds. Without it, the only signal a
 * copy succeeded is pasting somewhere else to check.
 *
 * `title` is the garment's name, used as the share sheet's title. The URL is read from
 * `window.location.href` rather than rebuilt from the product id: what the visitor shares is
 * the address they are actually looking at, including anything they arrived with.
 */
type ShareMode = 'unknown' | 'share' | 'copy' | 'none';

/** Nothing to subscribe to: a browser does not grow a share API while the page is open. */
const subscribe = () => () => {};

/**
 * Which mechanism this browser has, preferring the native sheet.
 *
 * A plain string, so `useSyncExternalStore`'s identity check is a value comparison and this
 * cannot loop. `navigator.clipboard` is read defensively: it is `undefined` outside a secure
 * context rather than throwing, but older embedded webviews have been known to expose the
 * object without `writeText`.
 */
function currentMode(): ShareMode {
  if (typeof navigator === 'undefined') return 'none';
  if (typeof navigator.share === 'function') return 'share';
  if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') return 'copy';
  return 'none';
}

const unknownMode = (): ShareMode => 'unknown';

export default function ShareButton({ title }: { title: string }) {
  const mode = useSyncExternalStore(subscribe, currentMode, unknownMode);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!copied) return;
    const timer = window.setTimeout(() => setCopied(false), 2000);
    return () => window.clearTimeout(timer);
  }, [copied]);

  if (mode === 'unknown' || mode === 'none') return null;

  const share = async () => {
    const url = window.location.href;
    try {
      if (mode === 'share') {
        await navigator.share({ title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      /*
       * Swallowed on purpose, and this is the one branch where silence is right. The dominant
       * rejection here is `AbortError` — the visitor opened the share sheet and dismissed it —
       * which is not a failure and must not raise a message. A genuine clipboard refusal
       * (permission denied) is indistinguishable from it without inspecting error names across
       * browsers that disagree about them, and the worst case is the tick not appearing.
       */
    }
  };

  return (
    <div className="flex items-center gap-2">
      {/* The live region sits outside the button so its text is announced as a status rather
          than renaming the control mid-interaction. */}
      <span role="status" aria-live="polite" className="text-xs text-[var(--ink-soft)]">
        {copied ? 'Link copied' : ''}
      </span>
      <button
        type="button"
        onClick={share}
        aria-label={mode === 'share' ? `Share ${title}` : `Copy the link to ${title}`}
        title={mode === 'share' ? 'Share' : 'Copy link'}
        className="flex h-9 w-9 items-center justify-center rounded-full border border-[var(--gold)]/35 bg-white text-gray-500 transition-colors duration-200 hover:text-[var(--wine)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--wine)] motion-reduce:transition-none"
      >
        {copied ? (
          <Check size={16} strokeWidth={1.75} aria-hidden="true" />
        ) : (
          <Share2 size={16} strokeWidth={1.75} aria-hidden="true" />
        )}
      </button>
    </div>
  );
}

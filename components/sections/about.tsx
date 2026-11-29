/**
 * "Meet Alpa Rawal" -- the owner's About band.
 *
 * The section this replaces was a white two-column block with a rounded photograph, a plain
 * "About Divyafal" heading and two grey stat tiles, and every string in it was typed into the
 * markup. Three things changed, each for its own reason.
 *
 * ## The copy comes from `siteCopy`, not from here
 *
 * `lib/content/site-copy.ts` is the one transcription of the owner's words, and the CMS seed
 * reads the same object, so a sentence written twice is a sentence that will disagree with the
 * database the first time the owner edits it. Nothing in this file is a string the visitor
 * reads except the eyebrow, which is masthead furniture the mock-up draws rather than copy the
 * owner supplied.
 *
 * ## The heading really did change
 *
 * It was "About Divyafal"; the mock-up says "Meet *Alpa Rawal*", the second half in maroon
 * italic. That is an approved copy change, so it was made in `siteCopy` -- `heading` plus
 * `headingAccent` -- and not quietly here. `SectionMasthead` owns the two-tone rendering: this
 * file only hands it the two halves.
 *
 * ## There is no floating owner card
 *
 * The old file carried one commented out, with a name and a "Founder & Designer" line. It is
 * deleted rather than left in place: commented-out markup is not published content, the
 * mock-up does not draw the card, and reviving it would put a job title on the page that the
 * owner never approved. If she wants one, it goes through `siteCopy` like every other string.
 *
 * This is a server component -- it holds no state and no handler, so the `use client` the old
 * file carried only sent its markup to the browser a second time.
 */
import Image from 'next/image';
import { Gem, Users, type LucideIcon } from 'lucide-react';
import { siteCopy } from '@/lib/content/site-copy';
import {
  BAND,
  Botanicals,
  CONTAINER,
  SECTION,
  SIZES,
  SectionMasthead,
} from '@/components/sections/section-shell';
import { cn } from '@/lib/utils';

const about = siteCopy.home.about;

/**
 * The sentence the mock-up's second paragraph opens with.
 *
 * `about.body` is one string, because that is how the owner's page read when it was transcribed
 * and because the CMS stores one editable block per leaf -- splitting it in `siteCopy` would
 * turn `home.about.body` into `home.about.body[0]` and `[1]`, renaming a key the seeded
 * database already holds and asking the owner to edit two boxes where she wrote one paragraph.
 * So the split is a display decision and lives here, keyed on the sentence the mock-up opens
 * its second paragraph with.
 *
 * If the owner later rewrites the body and that sentence goes, `aboutParagraphs` returns the
 * whole thing as a single paragraph: one long paragraph is a styling regression, whereas
 * anything cleverer -- a sentence count, a character midpoint -- risks cutting her copy in an
 * arbitrary place.
 */
const SECOND_PARAGRAPH_OPENS = 'Today, Divyafal stands as a testament';

/** Splits the stored body into the mock-up's two paragraphs, verbatim. */
export function aboutParagraphs(body: string): string[] {
  const at = body.indexOf(SECOND_PARAGRAPH_OPENS);
  if (at <= 0) return [body];
  return [body.slice(0, at).trimEnd(), body.slice(at)];
}

/**
 * The words the mock-up sets in bold inside the paragraphs: the founder and the house.
 *
 * Only `Divyafal` actually occurs in today's copy -- the body says "our founder", not her name
 * -- and that is deliberately left alone, because inserting "Alpa Rawal" into her sentence
 * would be writing copy nobody approved. The name stays in the pattern so the emphasis follows
 * if she ever names herself there.
 */
const EMPHASIS = /(Alpa Rawal|Divyafal)/;

/** One body paragraph, with the emphasised words picked out. */
function BodyParagraph({ text }: { text: string }) {
  return (
    <p className="text-[15px] leading-[1.85] text-[var(--ink-soft)] sm:text-base">
      {/* `split` on a pattern with one capture group alternates plain text and match, so the
          odd indices are exactly the words to emphasise. */}
      {text.split(EMPHASIS).map((piece, i) =>
        i % 2 === 1 ? (
          <strong key={i} className="font-medium text-[var(--ink)]">
            {piece}
          </strong>
        ) : (
          piece
        )
      )}
    </p>
  );
}

/**
 * The stat icons, by position.
 *
 * `siteCopy.home.about.stats` carries a value and a label and no icon, which is right: an icon
 * is not copy, and the owner should not have to type a lucide name in the portal. The mock-up
 * draws a gem beside the years and a group of people beside the clients, so the drawing lives
 * here while the card renders whatever the array holds -- a third stat gets the gem again
 * rather than crashing or rendering nothing. Every icon is `aria-hidden`, so repeating one
 * loses no information.
 */
const STAT_ICONS: readonly LucideIcon[] = [Gem, Users];

const About = () => {
  const paragraphs = aboutParagraphs(about.body);

  return (
    <section className={cn('relative', BAND, SECTION)}>
      <Botanicals />

      <div className={cn(CONTAINER, 'relative')}>
        <div className="grid items-center gap-10 lg:grid-cols-2 lg:gap-14">
          {/*
           * The portrait, and the maroon block behind it.
           *
           * The obvious way to offset the block -- `absolute` with negative `left`/`bottom` --
           * paints pixels outside this column, where at 390px the only thing between them and
           * the viewport edge is the container's 16px of padding. That is the classic cause of
           * the horizontal scrollbar this page has had before, and `overflow-hidden` on the
           * section would only hide the symptom.
           *
           * So the block is inset rather than outset: this wrapper carries the offset as
           * padding, the block fills the wrapper (`inset-0`), and the photograph sits in the
           * content box -- up and to the right of the block by exactly that padding. The maroon
           * shows as a band down the left edge and along the bottom, as drawn, and not one
           * pixel of it is outside a box the grid has already measured. Verified
           * `scrollWidth - clientWidth === 0` at 390, 768 and 1440.
           *
           * Below `sm` the block is dropped and the padding with it: at phone width the
           * portrait is full width inside the container, and a 16px maroon margin on a
           * 358px-wide photograph reads as a misprint rather than a device.
           *
           * `max-w-md` applies only while the two columns are stacked, which is everything
           * below `lg`. The photograph is a 5:6 portrait, so at 768px unconstrained it renders
           * 720x864 and fills a tablet screen on its own, pushing the heading it is meant to
           * introduce below the fold. 448px wide and centred, it reads as a portrait again. At
           * `lg` the cap is released and the column's own half of the grid governs.
           */}
          <div className="relative mx-auto w-full max-w-md sm:pb-4 sm:pl-4 lg:max-w-none lg:pb-6 lg:pl-6">
            <div
              aria-hidden="true"
              className="absolute inset-0 hidden rounded-[1.75rem] bg-[var(--wine)] sm:block"
            />
            <div className="relative overflow-hidden rounded-3xl shadow-[0_18px_40px_-28px_rgba(20,18,16,0.55)]">
              <Image
                src={about.image}
                alt={about.imageAlt}
                width={500}
                height={600}
                sizes={SIZES.half}
                className="h-full w-full object-cover"
              />
            </div>
          </div>

          <div>
            {/* The eyebrow is passed in sentence case: `SectionMasthead` upper-cases and
                letterspaces it in CSS, so the string stays readable and a screen reader is not
                handed shouted capitals. */}
            <SectionMasthead
              eyebrow="About the owner"
              title={about.heading}
              accent={about.headingAccent}
              align="left"
              rule={false}
            />

            <div className="mt-6 space-y-4 sm:mt-7">
              {paragraphs.map(text => (
                <BodyParagraph key={text.slice(0, 32)} text={text} />
              ))}
            </div>

            {/*
             * The stats card.
             *
             * One pale panel with a hairline, divided, rather than two tiles with a gap: the
             * mock-up's rule runs the full height between the halves, which a gap cannot draw.
             * `divide-x` only paints between siblings, so a third stat would get its own rule
             * and a lone stat none at all.
             *
             * The halves are `flex-1 min-w-0`, and the `min-w-0` is load-bearing rather than
             * tidiness: a flex child's default `min-width: auto` refuses to shrink below its
             * content, and "Years of Excellence" beside a 4xl numeral is wide enough to push
             * the row -- and with it the page -- past a phone's viewport. Below `sm` the halves
             * stack and the rule turns horizontal, because side by side each would be ~160px.
             */}
            <div className="mt-8 rounded-2xl border border-[var(--gold)]/30 bg-white/70 sm:mt-10">
              <div className="flex flex-col divide-y divide-[var(--gold)]/25 sm:flex-row sm:divide-x sm:divide-y-0">
                {about.stats.map((stat, i) => {
                  const Icon = STAT_ICONS[i] ?? STAT_ICONS[0];
                  return (
                    <div
                      key={stat.label}
                      className="flex min-w-0 flex-1 items-center gap-4 px-5 py-5 sm:px-6"
                    >
                      <Icon
                        aria-hidden="true"
                        strokeWidth={1.2}
                        className="h-7 w-7 shrink-0 text-[var(--wine)]"
                      />
                      <div className="min-w-0">
                        <p className="font-serif text-3xl leading-none text-[var(--ink)] sm:text-4xl">
                          {stat.value}
                        </p>
                        <p className="mt-1.5 text-xs text-[var(--ink-soft)] sm:text-sm">
                          {stat.label}
                        </p>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
};

export default About;

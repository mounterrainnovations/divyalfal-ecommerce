/**
 * The About band, "Meet Alpa Rawal".
 *
 * What is worth pinning here is not the look -- jsdom cannot see the offset maroon block -- but
 * the two ways this section has been wrong before and could be again:
 *
 *   1. Its copy used to be typed into the markup, where it could drift from `siteCopy` and from
 *      the CMS seeded out of it. Every assertion below reads its expected string FROM
 *      `siteCopy`, so a string copied back into the component passes only while the two agree
 *      and fails the moment someone edits one of them.
 *   2. It carried a commented-out "floating owner card" naming the founder and giving her a job
 *      title the owner never approved. It is deleted; this file fails if it comes back.
 */
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/react';
import About, { aboutParagraphs } from './about';
import { siteCopy } from '@/lib/content/site-copy';

const about = siteCopy.home.about;

afterEach(cleanup);

describe('aboutParagraphs', () => {
  it('splits the stored body into the mock-up two paragraphs without altering a character', () => {
    const [first, second] = aboutParagraphs(about.body);
    expect(second.startsWith('Today, Divyafal stands as a testament')).toBe(true);
    // Verbatim: the two halves rejoin into exactly the stored string, so the split can only
    // ever move a space, never a word.
    expect(`${first} ${second}`).toBe(about.body);
  });

  it('keeps copy that no longer has that sentence as one paragraph rather than guessing', () => {
    expect(aboutParagraphs('A rewritten body with no such sentence.')).toEqual([
      'A rewritten body with no such sentence.',
    ]);
    // The sentence at position 0 would otherwise produce an empty first paragraph.
    expect(aboutParagraphs('Today, Divyafal stands as a testament to it.')).toHaveLength(1);
  });
});

describe('About', () => {
  it('renders the heading as an h2, two-tone, from siteCopy', () => {
    render(<About />);
    // The page's h1 is the hero wordmark, so every section heading is an h2.
    const heading = screen.getByRole('heading', { level: 2 });
    expect(heading).toHaveTextContent(`${about.heading} ${about.headingAccent}`);
    // The accent is the maroon italic half of the mock-up heading, and it is the founder's
    // name -- the spelling the owner confirmed.
    expect(heading.textContent).toContain('Alpa Rawal');
    expect(heading.textContent).not.toContain('Alpa Rawat');
  });

  it('renders both paragraphs of the stored body, verbatim', () => {
    const { container } = render(<About />);
    const paragraphs = aboutParagraphs(about.body);
    expect(paragraphs).toHaveLength(2);
    // Emphasis splits the copy across several text nodes, so the comparison is on the rendered
    // text of each paragraph element rather than on a text-node match.
    const rendered = [...container.querySelectorAll('p')].map(p => p.textContent);
    for (const paragraph of paragraphs) expect(rendered).toContain(paragraph);
  });

  it('bolds the house name inside the copy without inserting any', () => {
    const { container } = render(<About />);
    const bolded = [...container.querySelectorAll('strong')].map(s => s.textContent);
    expect(bolded).toContain('Divyafal');
    // The body says "our founder", not her name, and the section must not write it in.
    expect(container.textContent).toContain('our founder embarked');
  });

  it('renders every stat in the array, not a hard-coded pair', () => {
    render(<About />);
    expect(about.stats.length).toBeGreaterThan(0);
    for (const stat of about.stats) {
      expect(screen.getByText(stat.value)).toBeInTheDocument();
      expect(screen.getByText(stat.label)).toBeInTheDocument();
    }
  });

  it('shows the owner portrait from siteCopy, and only that one image', () => {
    const { container } = render(<About />);
    const images = [...container.querySelectorAll('img')];
    expect(images).toHaveLength(1);
    expect(images[0]).toHaveAttribute('alt', about.imageAlt);
    // next/image rewrites `src` through the optimiser, so the stored path is asserted inside it.
    expect(images[0].getAttribute('src')).toContain(encodeURIComponent(about.image));
  });

  it('does not render the retired floating owner card', () => {
    const { container } = render(<About />);
    expect(screen.queryByText(/Founder & Designer/i)).not.toBeInTheDocument();
    // The card was a second copy of the portrait with a name under it; the band draws one.
    expect(container.querySelectorAll('img')).toHaveLength(1);
  });
});

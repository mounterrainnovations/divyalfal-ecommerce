/**
 * The enquiry the contact form arrives pre-written with.
 *
 * This is the far end of the product page's "Enquire about this piece" button, and the message
 * is the only place the garment and the chosen size are recorded: `Enquiry` has no product
 * column and no size column, so anything dropped from this string is lost to the shop.
 *
 * The function is tested rather than the component because the component needs an app-router
 * context for `useSearchParams`, and what is worth pinning is the sentence, not the wiring.
 */
import { describe, expect, it } from 'vitest';
import { enquiryOpening } from './contact-form';
import { MADE_TO_ORDER_SIZE } from '@/components/features/products/variant-sizes';

const GARMENT = { name: 'Banarasi Red Silk Saree', id: '713011fb-667f-4f54-a867-3334aa815f7c' };

describe('enquiryOpening', () => {
  it('writes nothing for a visitor who came to the contact page by themselves', () => {
    expect(enquiryOpening({ name: '', id: '', size: '' })).toBe('');
    // No garment means no message, even if other parameters are somehow present.
    expect(enquiryOpening({ name: '', id: GARMENT.id, size: 'M' })).toBe('');
  });

  it('names the garment and carries a short reference to it', () => {
    const message = enquiryOpening({ ...GARMENT, size: '' });
    expect(message).toContain('"Banarasi Red Silk Saree"');
    // Eight characters is enough to tell two identically named garments apart, which is the
    // whole job: the shop needs to know *which* one.
    expect(message).toContain('(ref 713011fb)');
    expect(message).not.toMatch(/size/i);
  });

  it('mentions the size the visitor chose on the product page', () => {
    expect(enquiryOpening({ ...GARMENT, size: 'M' })).toContain('I am interested in size M.');
  });

  it('turns the Custom row into a sentence a person would write', () => {
    // The URL carries the stored word so the studio sees its own vocabulary; "I am interested
    // in size Custom" is not a sentence anyone would type, so it is translated here.
    const message = enquiryOpening({ ...GARMENT, size: MADE_TO_ORDER_SIZE });
    expect(message).toContain('I would like it made to my measurements.');
    expect(message).not.toContain(MADE_TO_ORDER_SIZE);
  });

  it('leaves the visitor a blank line to write their own question in', () => {
    expect(enquiryOpening({ ...GARMENT, size: 'L' }).endsWith('\n\n')).toBe(true);
  });

  it('still works for a garment reached without a reference', () => {
    expect(enquiryOpening({ name: GARMENT.name, id: '', size: 'S' })).toBe(
      'I would like to enquire about "Banarasi Red Silk Saree". I am interested in size S.\n\n'
    );
  });
});

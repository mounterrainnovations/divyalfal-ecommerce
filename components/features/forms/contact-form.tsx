'use client';

import Image from 'next/image';
import { useState } from 'react';
import { useSearchParams } from 'next/navigation';
import { postEnquiry } from '@/lib/enquiries/submit';
import { MADE_TO_ORDER_SIZE } from '@/components/features/products/variant-sizes';

/**
 * The opening line of an enquiry that arrived from a garment, or '' for a visitor who came to
 * the contact page by themselves.
 *
 * Exported so the shape of the message is pinned by a test rather than by reading the markup.
 * The size is a late addition and the reason it needs its own branch is `Custom`: it is a real
 * `ProductVariant` row meaning "made to your measurements", and "I am interested in size
 * Custom" is not a sentence anyone would write. The stored word still arrives in the URL —
 * `product-details.tsx` sends the row's own spelling so the studio sees its own vocabulary —
 * and it is translated into English here, once, at the only place it is read by a person.
 */
export function enquiryOpening({
  name,
  id,
  size,
}: {
  name: string;
  id: string;
  size: string;
}): string {
  if (!name) return '';
  const reference = id ? ` (ref ${id.slice(0, 8)})` : '';
  const sized =
    size.length === 0
      ? ''
      : size.toLowerCase() === MADE_TO_ORDER_SIZE.toLowerCase()
        ? ' I would like it made to my measurements.'
        : ` I am interested in size ${size}.`;
  return `I would like to enquire about "${name}"${reference}.${sized}

`;
}

const ContactForm = () => {
  /*
   * A garment named in the URL.
   *
   * The bag button on every product card links here as
   * `/contact-us?product=<id>&name=<name>` — see `components/features/products/card-actions.tsx`
   * for why that button is an enquiry rather than a basket. The product page's full-width
   * "Enquire about this piece" button adds `&size=<size>` when the visitor has chosen one.
   * This is the other end of all of it: the message arrives already written, so the visitor's
   * only job is to say what they want to know. An enquiry form that made them retype the name
   * of the dress they just tapped — or the size they just picked — would be the kind of thing
   * that loses the enquiry.
   *
   * The id rides along in the message too, because `Enquiry` has no product column and the
   * shop needs to know *which* "Ochre Indo-Western Pleated Set" if there are ever two. The
   * size is in the message for the same reason: there is nowhere else in the record to put it.
   */
  const params = useSearchParams();
  const askedAbout = params.get('name')?.trim() ?? '';
  const askedAboutId = params.get('product')?.trim() ?? '';
  const askedAboutSize = params.get('size')?.trim() ?? '';

  const [formData, setFormData] = useState({
    name: '',
    email: '',
    phone: '',
    message: enquiryOpening({ name: askedAbout, id: askedAboutId, size: askedAboutSize }),
  });

  const handleChange = (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value,
    });
  };

  /**
   * This handler used to be a `// TODO` that did nothing, so every enquiry the old site
   * collected was dropped on the floor. The form's markup is restored as it was, but the
   * submit is not: it posts to `/api/enquiries`, which is what fills the Enquiries screen in
   * the admin portal. Losing that on the way back to this design would have quietly broken a
   * feature the client is meant to work in daily.
   *
   * `postEnquiry` never rejects — a failure is logged and nothing is shown to the visitor —
   * so the only states this has to carry are "sending" and "sent".
   */
  const [status, setStatus] = useState<'idle' | 'sending' | 'sent'>('idle');

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (status === 'sending') return;
    setStatus('sending');
    await postEnquiry({
      name: formData.name,
      email: formData.email || undefined,
      phone: formData.phone || undefined,
      message: formData.message,
      source: 'contact',
    });
    setStatus('sent');
    setFormData({ name: '', email: '', phone: '', message: '' });
  };

  return (
    <section id="contact-section" className="py-16 md:py-24 lg:py-32">
      <div className="container mx-auto px-4">
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-0 max-w-7xl mx-auto overflow-hidden rounded-2xl shadow-2xl">
          {/* Left: Contact Info with Image */}
          <div className="relative min-h-[500px] lg:min-h-[700px] overflow-hidden group">
            <Image
              src="/photo.jpg"
              alt="Contact Us"
              fill
              className="object-cover transition-transform duration-700 ease-in-out group-hover:scale-110"
              style={{ objectPosition: 'center top' }}
            />
            {/* Overlay with contact info */}
            <div className="absolute inset-0 bg-black/40 flex flex-col justify-end p-8 md:p-12 text-white">
              <h2 className="text-4xl md:text-5xl font-serif mb-8">Contact Us</h2>

              <div className="space-y-4 mb-6">
                <p className="text-base md:text-lg leading-relaxed">
                  A-41, Bawadiya Kalan, Pallavi Nagar, Bhopal, Madhya Pradesh 462039
                </p>
                <p className="text-base md:text-lg">
                  Mon - Sat, 11:00am - 8:00pm,
                  <br />
                  Sunday- Closed
                </p>
              </div>

              <div className="space-y-2">
                <p className="text-lg md:text-xl font-semibold">Phone: 9977057045</p>
                <p className="text-lg md:text-xl font-semibold">
                  Gmail: divyafalthecreations@gmail.com
                </p>
              </div>
            </div>
          </div>

          {/* Right: Contact Form */}
          <div className="bg-[#F3EEEA] p-8 md:p-12 lg:p-16 flex flex-col justify-center">
            <h2 className="text-4xl md:text-5xl font-serif text-center mb-8 md:mb-12">
              Get in Touch
            </h2>

            <form onSubmit={handleSubmit} className="space-y-6">
              {/* Name and Email Row */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div>
                  <label htmlFor="name" className="block text-sm font-medium mb-2">
                    Name
                  </label>
                  <input
                    type="text"
                    id="name"
                    name="name"
                    value={formData.name}
                    onChange={handleChange}
                    placeholder="Name"
                    required
                    className="w-full px-4 py-3 rounded-lg bg-white border border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-400 transition"
                  />
                </div>
                <div>
                  <label htmlFor="email" className="block text-sm font-medium mb-2">
                    Email *
                  </label>
                  <input
                    type="email"
                    id="email"
                    name="email"
                    value={formData.email}
                    onChange={handleChange}
                    placeholder="Email"
                    required
                    className="w-full px-4 py-3 rounded-lg bg-white border border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-400 transition"
                  />
                </div>
              </div>

              {/* Phone */}
              <div>
                <label htmlFor="phone" className="block text-sm font-medium mb-2">
                  Phone
                </label>
                <input
                  type="tel"
                  id="phone"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  placeholder="Phone No."
                  className="w-full px-4 py-3 rounded-lg bg-white border border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-400 transition"
                />
              </div>

              {/* Message */}
              <div>
                <label htmlFor="message" className="block text-sm font-medium mb-2">
                  Your message
                </label>
                <textarea
                  id="message"
                  name="message"
                  value={formData.message}
                  onChange={handleChange}
                  placeholder="Your message"
                  rows={5}
                  className="w-full px-4 py-3 rounded-lg bg-white border border-gray-300 focus:outline-none focus:ring-2 focus:ring-gray-400 transition resize-none"
                />
              </div>

              {/* Submit Button */}
              <div className="flex justify-center pt-4">
                <button
                  type="submit"
                  disabled={status === 'sending'}
                  className="px-12 py-3 bg-black text-white rounded-full font-semibold transition-colors duration-300 hover:bg-gray-800 disabled:cursor-not-allowed disabled:opacity-60"
                >
                  {status === 'sending' ? 'Sending…' : status === 'sent' ? 'Thank you' : 'Submit Now'}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    </section>
  );
};

export default ContactForm;

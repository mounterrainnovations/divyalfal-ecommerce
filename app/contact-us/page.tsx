import ContactUsHero from '@/components/layout/contact-us-hero';
import StoreLocationMap from '@/components/features/maps/store-location-map';
import { Suspense } from 'react';
import ContactForm from '@/components/features/forms/contact-form';
import Footer from '@/components/layout/footer';

export default function ContactUsPage() {
  return (
    <>
      <ContactUsHero />
      <StoreLocationMap />
      {/*
        The form reads `?product=` so the bag button on a product card can name the garment it
        came from. `useSearchParams` makes whatever renders it client-only at request time, and
        this page is otherwise statically prerendered — without this boundary the build fails
        outright ("useSearchParams() should be wrapped in a suspense boundary"), which is how
        this comment came to be written. The boundary keeps the rest of the page static and
        lets the form alone wait for the URL.
      */}
      <Suspense fallback={null}>
        <ContactForm />
      </Suspense>
      <Footer />
    </>
  );
}

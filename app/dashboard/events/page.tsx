'use client';

import { useCallback, useEffect, useState } from 'react';
import Image from 'next/image';
import { ArrowDown, ArrowUp, EyeOff, Plus, Trash2 } from 'lucide-react';
import ScreenHead from '@/components/admin/ScreenHead';
import Notice from '@/components/admin/Notice';
import Toast, { type ToastMessage } from '@/components/admin/Toast';
import Field, { CheckboxField, TextInput } from '@/components/admin/Field';
import AssetPicker from '@/components/admin/AssetPicker';
import { request } from '@/lib/admin/api';
import type { EventHighlight } from '@/lib/repositories/events';
import {
  ACTION,
  ACTION_GRAVE,
  ACTION_QUIET,
  ACTION_SOFT,
  CARD,
  CARD_BODY,
  CARD_HEAD,
  META,
  SCREEN,
  SECTION_TITLE,
  badge,
} from '@/components/admin/styles';
import { cn } from '@/lib/utils';

/**
 * Events: the captioned banner in the homepage's Event Highlights section.
 *
 * WHY THIS SCREEN EXISTS, AND WHY IT IS THE ONLY WAY THAT CAPTION GETS WRITTEN. The owner's
 * mock-up of that section draws a title, an event kind and a city over the photograph. The
 * site holds none of that: the banner is fed by a folder listing, which is paths and nothing
 * else. Printing the mock-up's own words over a photograph of a real show would be the site
 * asserting something about the shop's history that nobody at the shop has confirmed. So the
 * caption is a field here instead, and until it is filled in the homepage shows the gallery
 * photographs with no caption plate at all — which is a finished-looking section, not a
 * broken one.
 *
 * NOTHING IS PREFILLED, for the same reason. A new highlight arrives blank. The screen offers
 * the fields; it does not guess at a plausible-sounding show.
 *
 * SAVING IS WHOLESALE. The list is short and its order is content, so the screen sends what
 * the owner is looking at and the server replaces the row. There is no per-item save to leave
 * half a list written, and no merge to get wrong.
 */
export default function EventsPage() {
  const [items, setItems] = useState<EventHighlight[]>([]);
  const [loading, setLoading] = useState(true);
  const [failure, setFailure] = useState('');
  const [notSetUp, setNotSetUp] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [toast, setToast] = useState<ToastMessage | null>(null);

  useEffect(() => {
    const controller = new AbortController();

    (async () => {
      const answer = await request<{ events: EventHighlight[] }>('/api/admin/events', {
        signal: controller.signal,
      });
      if (answer.aborted) return;
      if (answer.notSetUp) setNotSetUp(true);
      else if (!answer.ok) setFailure(answer.message);
      else if (answer.data) setItems(answer.data.events);
      setLoading(false);
    })();

    return () => controller.abort();
  }, []);

  const patch = useCallback((id: string, change: Partial<EventHighlight>) => {
    setItems(current => current.map(item => (item.id === id ? { ...item, ...change } : item)));
    setDirty(true);
  }, []);

  function move(from: number, to: number) {
    if (to < 0 || to >= items.length || from === to) return;
    setItems(current => {
      const next = [...current];
      const [moved] = next.splice(from, 1);
      next.splice(to, 0, moved);
      return next;
    });
    setDirty(true);
  }

  function add() {
    setItems(current => [
      ...current,
      {
        // Stable enough for a list key and for the id the server stores; the parser re-keys
        // anything that collides and fills in anything missing.
        id: `e-${Date.now().toString(36)}`,
        image: '',
        title: '',
        kind: '',
        place: '',
        visible: true,
      },
    ]);
    setDirty(true);
  }

  function remove(id: string) {
    setItems(current => current.filter(item => item.id !== id));
    setDirty(true);
  }

  async function save() {
    // The server drops an entry with no photograph, which would silently delete a highlight
    // the owner had just added and not yet finished. Better to say so and save nothing.
    const unpictured = items.filter(item => item.image.trim() === '').length;
    if (unpictured > 0) {
      setToast({
        tone: 'error',
        text:
          unpictured === 1
            ? 'One highlight has no photograph in it. Choose one or remove the card, then save.'
            : `${unpictured} highlights have no photograph in them. Choose them or remove the cards, then save.`,
      });
      return;
    }

    setSaving(true);
    const answer = await request<{ events: EventHighlight[] }>('/api/admin/events', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ events: items }),
    });
    setSaving(false);

    if (!answer.ok) {
      setToast({ tone: 'error', text: answer.message });
      return;
    }
    // The stored list, not the sent one: the parser trims the captions and may re-key an id,
    // so this is the screen catching up with what is actually in the database.
    if (answer.data) setItems(answer.data.events);
    setDirty(false);
    setToast({ tone: 'ok', text: 'Saved. The homepage shows these within a minute.' });
  }

  return (
    <div className={SCREEN}>
      <ScreenHead
        title="Events"
        note="The banner in the homepage's Event Highlights section. Each photograph can carry a caption; one with no caption shows plain."
        actions={
          <>
            <button type="button" onClick={add} className={ACTION_SOFT} disabled={notSetUp}>
              <Plus size={15} strokeWidth={1.75} aria-hidden="true" />
              Add highlight
            </button>
            <button
              type="button"
              onClick={save}
              className={ACTION}
              disabled={!dirty || saving || notSetUp}
            >
              {saving ? 'Saving…' : 'Save changes'}
            </button>
          </>
        }
      />

      {notSetUp ? (
        <Notice label="Not set up yet">
          The settings table is not in this database yet, so captions cannot be stored. The
          homepage keeps showing the gallery photographs with no caption over them.
        </Notice>
      ) : failure ? (
        <Notice label="Problem" tone="problem">
          {failure}
        </Notice>
      ) : loading ? (
        <Notice label="Loading" tone="working">
          Reading the event highlights.
        </Notice>
      ) : items.length === 0 ? (
        <Notice label="Nothing yet">
          No highlights have been set up, so the homepage banner shows the gallery photographs
          from <code>public/slideshow</code> with no caption on them. Add a highlight to choose
          which photographs appear, in what order, and what each one says.
        </Notice>
      ) : (
        <div className="space-y-4">
          {items.map((item, index) => (
            <div key={item.id} className={CARD}>
              <div className={CARD_HEAD}>
                <div className="flex min-w-0 items-center gap-2.5">
                  <h2 className={SECTION_TITLE}>
                    {item.title.trim() || `Highlight ${index + 1}`}
                  </h2>
                  {/* Stated in words as well as by the dimmed card, so the condition survives
                      a greyscale print and a colour-blind reader. */}
                  {!item.visible ? (
                    <span className={badge('neutral')}>
                      <EyeOff size={11} strokeWidth={2} aria-hidden="true" />
                      Hidden
                    </span>
                  ) : null}
                </div>

                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => move(index, index - 1)}
                    disabled={index === 0}
                    aria-label={`Move highlight ${index + 1} up`}
                    className={ACTION_QUIET}
                  >
                    <ArrowUp size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => move(index, index + 1)}
                    disabled={index === items.length - 1}
                    aria-label={`Move highlight ${index + 1} down`}
                    className={ACTION_QUIET}
                  >
                    <ArrowDown size={15} strokeWidth={1.75} aria-hidden="true" />
                  </button>
                  <button
                    type="button"
                    onClick={() => remove(item.id)}
                    className={ACTION_GRAVE}
                    aria-label={`Remove highlight ${index + 1}`}
                  >
                    <Trash2 size={15} strokeWidth={1.75} aria-hidden="true" />
                    Remove
                  </button>
                </div>
              </div>

              <div className={cn(CARD_BODY, 'grid gap-4 lg:grid-cols-[240px_1fr]')}>
                <div>
                  <p className={cn(META, 'mb-1.5')}>Photograph</p>
                  {item.image ? (
                    // A 16:9 crop rather than a square: it is the closest this screen can get
                    // to the wide banner the photograph will actually be shown in, which is
                    // what tells the owner whether the subject survives the crop.
                    <div className="relative mb-2 aspect-video w-full overflow-hidden rounded-md border border-[var(--ds-line)]">
                      <Image
                        src={item.image}
                        alt=""
                        fill
                        unoptimized
                        sizes="240px"
                        className="object-cover"
                      />
                    </div>
                  ) : null}
                  <AssetPicker
                    value={item.image ? [item.image] : []}
                    onChange={urls => patch(item.id, { image: urls[0] ?? '' })}
                    label="photograph"
                  />
                </div>

                <div className="min-w-0 space-y-4">
                  <Field
                    id={`title-${item.id}`}
                    label="Title"
                    hint="The large line over the photograph. Leave every caption field blank to show the photograph on its own."
                  >
                    <TextInput
                      id={`title-${item.id}`}
                      value={item.title}
                      placeholder="What the show was called"
                      onChange={event => patch(item.id, { title: event.target.value })}
                    />
                  </Field>

                  <div className="grid gap-4 sm:grid-cols-2">
                    <Field id={`kind-${item.id}`} label="Kind of event" hint="Optional.">
                      <TextInput
                        id={`kind-${item.id}`}
                        value={item.kind}
                        placeholder="Collection launch, trunk show…"
                        onChange={event => patch(item.id, { kind: event.target.value })}
                      />
                    </Field>

                    <Field id={`place-${item.id}`} label="Place" hint="Optional. A city.">
                      <TextInput
                        id={`place-${item.id}`}
                        value={item.place}
                        placeholder="Where it was held"
                        onChange={event => patch(item.id, { place: event.target.value })}
                      />
                    </Field>
                  </div>

                  <CheckboxField
                    id={`visible-${item.id}`}
                    label="Show this highlight on the homepage"
                    checked={item.visible}
                    hint="Unticked keeps the caption here and takes the panel off the banner."
                    onChange={visible => patch(item.id, { visible })}
                  />
                </div>
              </div>
            </div>
          ))}

          <p className={cn(META, 'max-w-[68ch]')}>
            Only write what the shop can stand behind: the caption appears over the photograph
            on the public homepage, so a title, kind or city that has not been confirmed is
            better left blank than guessed at.
          </p>
        </div>
      )}

      <Toast message={toast} onDismiss={() => setToast(null)} />
    </div>
  );
}

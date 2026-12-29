import { Injectable, computed, effect, signal } from '@angular/core';
import { TOPICS, type NewsItem, type TopicId } from '../../../shared/model';

type Numbers = Partial<Record<TopicId, number>>;
export type Theme = 'auto' | 'light' | 'dark';

interface Stored {
  /** Interest set by hand, 0 to 5. */
  weights: Numbers;
  /** Adjustment learned from what is opened, saved and hidden, -3 to 3. */
  learned: Numbers;
  read: string[];
  hidden: string[];
  saved: NewsItem[];
  /** Task id to the local date it was finished. */
  done: Record<string, string>;
  drafts: Record<string, string>;
  theme: Theme;
}

const KEY = 'dev-daily.profile';
const EMPTY: Stored = { weights: {}, learned: {}, read: [], hidden: [], saved: [], done: {}, drafts: {}, theme: 'auto' };
const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function localDate(date = new Date()): string {
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
}
function daysAgo(count: number): string {
  const date = new Date();
  date.setDate(date.getDate() - count);
  return localDate(date);
}

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** Everything personal. It lives in this browser only. */
@Injectable({ providedIn: 'root' })
export class Profile {
  private readonly store = signal<Stored>(this.load());

  readonly theme = computed(() => this.store().theme);
  readonly saved = computed(() => this.store().saved);
  readonly done = computed(() => this.store().done);
  readonly learned = computed(() => this.store().learned);
  readonly read = computed(() => new Set(this.store().read));
  readonly hidden = computed(() => new Set(this.store().hidden));

  readonly weights = computed(
    () => Object.fromEntries(TOPICS.map((t) => [t.id, this.store().weights[t.id] ?? t.weight])) as Record<TopicId, number>,
  );
  /** Chosen interest plus what was learned. A topic set to 0 stays off. */
  readonly interest = computed(() => {
    const { learned } = this.store();
    const weights = this.weights();
    return Object.fromEntries(
      TOPICS.map((t) => [t.id, weights[t.id] === 0 ? 0 : clamp(weights[t.id] + (learned[t.id] ?? 0), 0.2, 8)]),
    ) as Record<TopicId, number>;
  });

  /** Days in a row with a finished task. Today does not break the streak until it is over. */
  readonly streak = computed(() => {
    const dates = new Set(Object.values(this.done()));
    let count = 0;
    for (let i = dates.has(daysAgo(0)) ? 0 : 1; dates.has(daysAgo(i)); i++) count++;
    return count;
  });
  readonly week = computed(() => {
    const dates = new Set(Object.values(this.done()));
    return Array.from({ length: 7 }, (_, i) => daysAgo(6 - i)).map((date) => ({ date, done: dates.has(date) }));
  });

  constructor() {
    effect(() => {
      try {
        localStorage.setItem(KEY, JSON.stringify(this.store()));
      } catch {
        // Storage is full or blocked. The app still works for this visit.
      }
    });
    effect(() => {
      const theme = this.theme();
      if (theme === 'auto') delete document.documentElement.dataset['theme'];
      else document.documentElement.dataset['theme'] = theme;
    });
  }

  opened(item: NewsItem): void {
    if (this.read().has(item.id)) return;
    this.store.update((s) => ({ ...s, read: [item.id, ...s.read].slice(0, 3000) }));
    this.learn(item, 0.2);
  }
  toggleSaved(item: NewsItem): void {
    const isSaved = this.isSaved(item);
    this.store.update((s) => ({ ...s, saved: isSaved ? s.saved.filter((n) => n.id !== item.id) : [item, ...s.saved] }));
    this.learn(item, isSaved ? -0.4 : 0.4);
  }
  isSaved(item: NewsItem): boolean {
    return this.saved().some((n) => n.id === item.id);
  }
  hide(item: NewsItem): void {
    this.store.update((s) => ({ ...s, hidden: [item.id, ...s.hidden].slice(0, 3000) }));
    this.learn(item, -0.4);
  }

  setWeight(topic: TopicId, value: number): void {
    this.store.update((s) => ({ ...s, weights: { ...s.weights, [topic]: clamp(value, 0, 5) } }));
  }
  forgetLearned(): void {
    this.store.update((s) => ({ ...s, learned: {}, hidden: [] }));
  }
  setTheme(theme: Theme): void {
    this.store.update((s) => ({ ...s, theme }));
  }

  setDone(id: string, done: boolean): void {
    this.store.update((s) => {
      const { [id]: previous, ...rest } = s.done;
      return { ...s, done: done ? { ...rest, [id]: previous ?? localDate() } : rest };
    });
  }
  draft(id: string): string | undefined {
    return this.store().drafts[id];
  }
  setDraft(id: string, text: string | undefined): void {
    this.store.update((s) => {
      const { [id]: _, ...rest } = s.drafts;
      return { ...s, drafts: text === undefined ? rest : { ...rest, [id]: text } };
    });
  }

  export(): string {
    return JSON.stringify(this.store(), null, 2);
  }
  /** Returns false when the text is not a Dev Daily backup. */
  import(text: string): boolean {
    try {
      const value: unknown = JSON.parse(text);
      if (!isObject(value) || !isObject(value['weights']) || !isObject(value['done'])) return false;
      this.store.set(this.clean(value));
      return true;
    } catch {
      return false;
    }
  }

  private learn(item: NewsItem, amount: number): void {
    this.store.update((s) => {
      const learned = { ...s.learned };
      for (const t of item.topics) learned[t] = Math.round(clamp((learned[t] ?? 0) + amount, -3, 3) * 10) / 10;
      return { ...s, learned };
    });
  }

  private load(): Stored {
    try {
      const value: unknown = JSON.parse(localStorage.getItem(KEY) ?? '{}');
      return isObject(value) ? this.clean(value) : EMPTY;
    } catch {
      return EMPTY;
    }
  }

  private clean(value: Record<string, unknown>): Stored {
    const object = <T>(key: keyof Stored) => (isObject(value[key]) ? value[key] : {}) as T;
    const list = <T>(key: keyof Stored) => (Array.isArray(value[key]) ? value[key] : []) as T[];
    const theme = value['theme'];
    return {
      weights: object('weights'), learned: object('learned'), done: object('done'), drafts: object('drafts'),
      read: list('read'), hidden: list('hidden'),
      saved: list<NewsItem>('saved').filter((n) => isObject(n) && Array.isArray(n.topics) && /^https?:/.test(n.url)),
      theme: theme === 'light' || theme === 'dark' ? theme : 'auto',
    };
  }
}

import { Injectable, computed, signal } from '@angular/core';
import { CHECK_TEXT, type Auth, type Day, type DayIndex, type NewsItem } from '../../../shared/model';

type Bytes = Uint8Array<ArrayBuffer>;
const fromBase64 = (text: string): Bytes => Uint8Array.from(atob(text), (c) => c.charCodeAt(0));

async function deriveKey(password: string, auth: Auth): Promise<CryptoKey> {
  const material = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', hash: 'SHA-256', salt: fromBase64(auth.salt), iterations: auth.iterations },
    material, { name: 'AES-GCM', length: 256 }, false, ['decrypt'],
  );
}

async function decrypt(key: CryptoKey, data: Bytes): Promise<string> {
  const body = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12) }, key, data.slice(12));
  return new Response(new Blob([body]).stream().pipeThrough(new DecompressionStream('gzip'))).text();
}

/** The key is stored as a non-extractable CryptoKey, so the password itself is never saved. */
const keyStore = {
  async use<T>(mode: IDBTransactionMode, action: (store: IDBObjectStore) => IDBRequest<T>): Promise<T> {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const open = indexedDB.open('dev-daily', 1);
      open.onupgradeneeded = () => open.result.createObjectStore('keys');
      open.onsuccess = () => resolve(open.result);
      open.onerror = () => reject(open.error);
    });
    try {
      return await new Promise<T>((resolve, reject) => {
        const request = action(db.transaction('keys', mode).objectStore('keys'));
        request.onsuccess = () => resolve(request.result);
        request.onerror = () => reject(request.error);
      });
    } finally {
      db.close();
    }
  },
  load: () => keyStore.use<CryptoKey | undefined>('readonly', (s) => s.get('site')),
  save: (key: CryptoKey) => keyStore.use('readwrite', (s) => s.put(key, 'site')),
  clear: () => keyStore.use('readwrite', (s) => s.delete('site')),
};

/** Holds the decryption key and the days it has opened. */
@Injectable({ providedIn: 'root' })
export class Vault {
  readonly state = signal<'starting' | 'locked' | 'open' | 'empty' | 'offline'>('starting');
  /** Newest first. Older days load in the background. */
  readonly days = signal<Day[]>([]);
  readonly loadingOlder = signal(false);
  readonly latest = computed(() => this.days()[0]);
  readonly news = computed<NewsItem[]>(() => this.days().flatMap((d) => d.news));

  private auth?: Auth;
  private key?: CryptoKey;
  private loadedAt = 0;

  constructor() {
    void this.start();
  }

  async start(): Promise<void> {
    this.state.set('starting');
    try {
      const response = await fetch('data/auth.json', { cache: 'no-cache' });
      if (response.status === 404) return this.state.set('empty');
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      this.auth = (await response.json()) as Auth;
    } catch {
      return this.state.set('offline');
    }
    const saved = await keyStore.load().catch(() => undefined);
    if (saved && (await this.matches(saved))) await this.open(saved);
    else this.state.set('locked');
  }

  /** Returns false when the password is wrong. */
  async signIn(password: string, remember: boolean): Promise<boolean> {
    if (!this.auth) return false;
    const key = await deriveKey(password, this.auth);
    if (!(await this.matches(key))) return false;
    if (remember) await keyStore.save(key).catch(() => undefined);
    await this.open(key);
    return true;
  }

  async signOut(): Promise<void> {
    await keyStore.clear().catch(() => undefined);
    this.key = undefined;
    this.days.set([]);
    this.state.set('locked');
  }

  /** Picks up a new edition when the tab has been in the background for a while. */
  refreshIfStale(): void {
    if (document.visibilityState === 'visible' && this.key && Date.now() - this.loadedAt > 3_600_000) {
      void this.open(this.key);
    }
  }

  private async matches(key: CryptoKey): Promise<boolean> {
    try {
      return (await decrypt(key, fromBase64(this.auth!.check))) === CHECK_TEXT;
    } catch {
      return false;
    }
  }

  private async open(key: CryptoKey): Promise<void> {
    const refreshing = this.days().length > 0;
    try {
      const { days } = (await (await fetch('data/index.json', { cache: 'no-cache' })).json()) as DayIndex;
      if (!days.length) return this.state.set('empty');
      const newest = await this.read(key, days[0]);
      this.key = key;
      this.loadedAt = Date.now();
      const older = this.days().filter((d) => days.includes(d.date) && d.date !== newest.date);
      this.days.set([newest, ...older]);
      this.state.set('open');
      void this.loadOlder(key, days.slice(1).filter((d) => !older.some((o) => o.date === d)));
    } catch {
      if (!refreshing) this.state.set('offline');
    }
  }

  private async loadOlder(key: CryptoKey, dates: string[]): Promise<void> {
    this.loadingOlder.set(true);
    for (let i = 0; i < dates.length && this.key === key; i += 6) {
      const batch = await Promise.allSettled(dates.slice(i, i + 6).map((d) => this.read(key, d)));
      if (this.key !== key) break;
      const loaded = batch.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []));
      this.days.update((all) => [...all, ...loaded].sort((a, b) => b.date.localeCompare(a.date)));
    }
    this.loadingOlder.set(false);
  }

  private async read(key: CryptoKey, date: string): Promise<Day> {
    const response = await fetch(`data/days/${date}.bin`, { cache: 'no-cache' });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return JSON.parse(await decrypt(key, new Uint8Array(await response.arrayBuffer()))) as Day;
  }
}

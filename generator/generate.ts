/** Builds one encrypted file per day in data/. Run with: npm run generate */
import { existsSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import type { Auth, Day, DayIndex, NewsItem } from '../shared/model.ts';
import { claudeEnabled, writeBriefing, writeLesson, writePractice } from './claude.ts';
import { createAuth, decrypt, encrypt, openAuth } from './crypto.ts';
import { collect } from './feeds.ts';
import { pickFromLibrary } from './practice.ts';

const DATA = new URL('../data/', import.meta.url);
const DAYS = new URL('days/', DATA);
const AUTH = new URL('auth.json', DATA);
const KEEP_DAYS = 60;
const TIME_ZONE = process.env['SITE_TIME_ZONE'] || 'Europe/Zagreb';

const password = process.env['SITE_PASSWORD'] ?? '';
if (password.length < 14) {
  console.error('Set SITE_PASSWORD to at least 14 characters. The encrypted files are public, so a short password can be guessed.');
  process.exit(1);
}

mkdirSync(DAYS, { recursive: true });
let key = existsSync(AUTH) ? await openAuth(password, JSON.parse(readFileSync(AUTH, 'utf8')) as Auth) : null;
if (!key) {
  if (existsSync(AUTH) && process.env['ALLOW_PASSWORD_CHANGE'] !== 'true') {
    console.error('SITE_PASSWORD does not open the existing data. Set ALLOW_PASSWORD_CHANGE=true to start again with a new password.');
    process.exit(1);
  }
  rmSync(DAYS, { recursive: true, force: true });
  mkdirSync(DAYS, { recursive: true });
  const created = await createAuth(password);
  key = created.key;
  writeFileSync(AUTH, JSON.stringify(created.auth, null, 2) + '\n');
}

const fileOf = (date: string) => new URL(`${date}.bin`, DAYS);
const listDays = () => readdirSync(DAYS).filter((f) => /^\d{4}-\d\d-\d\d\.bin$/.test(f)).map((f) => f.slice(0, 10)).sort().reverse();

const now = new Date();
const today = new Intl.DateTimeFormat('en-CA', { timeZone: TIME_ZONE }).format(now);
const history: Day[] = [];
for (const date of listDays()) history.push(JSON.parse(await decrypt(key, readFileSync(fileOf(date)))) as Day);
const earlier = history.find((d) => d.date === today);
const past = history.filter((d) => d.date !== today);

// Look back past the last run for feeds that publish late. The first run fills the site with older engineering news.
const DAY = 86_400_000;
const lastRun = history[0] ? Date.parse(history[0].generatedAt) : undefined;
const { news, stack, failed, total } = await collect(
  new Date(lastRun ? lastRun - 2 * DAY : now.getTime() - 30 * DAY),
  new Date((lastRun ?? now.getTime()) - 2 * DAY),
);
if (failed.length > total / 2) {
  console.error(`${failed.length} of ${total} sources failed, so nothing was changed.`);
  process.exit(1);
}

const seen = new Set(past.flatMap((d) => d.news.map((n) => n.id)));
const merged = new Map<string, NewsItem>();
for (const item of [...(earlier?.news ?? []), ...news]) if (!seen.has(item.id)) merged.set(item.id, item);
const items = [...merged.values()].sort((a, b) => b.published.localeCompare(a.published));

let practice = earlier?.practice ?? pickFromLibrary(today);
let practiceBy: Day['practiceBy'] = earlier?.practiceBy ?? 'library';
let briefing = earlier?.briefing;
let lesson = earlier?.lesson;
if (claudeEnabled()) {
  if (practiceBy === 'library') {
    try {
      practice = await writePractice(today, past.slice(0, 14).flatMap((d) => d.practice.map((p) => p.title)), pickFromLibrary(today));
      practiceBy = practice.some((p) => p.id.startsWith(today)) ? 'claude' : 'library';
    } catch (error) {
      console.warn(`! Practice from Claude failed, using the library: ${(error as Error).message}`);
    }
  }
  if (!lesson) {
    try {
      lesson = await writeLesson(today, items, past.slice(0, 30).flatMap((d) => (d.lesson ? [d.lesson.title] : [])));
    } catch (error) {
      console.warn(`! Lesson failed: ${(error as Error).message}`);
    }
  }
  if (!briefing && items.length) {
    try {
      briefing = await writeBriefing(items);
    } catch (error) {
      console.warn(`! Briefing failed: ${(error as Error).message}`);
    }
  }
}

// Keep the last known version of anything whose feed failed today.
const known = history[0]?.stack ?? [];
const versions = [...stack, ...known.filter((k) => !stack.some((s) => s.name === k.name))];

const day: Day = {
  date: today, generatedAt: now.toISOString(), news: items, practice, practiceBy, briefing, lesson, stack: versions, failedSources: failed,
};
writeFileSync(fileOf(today), await encrypt(key, JSON.stringify(day)));

for (const old of listDays().slice(KEEP_DAYS)) rmSync(fileOf(old));
const index: DayIndex = { days: listDays() };
writeFileSync(new URL('index.json', DATA), JSON.stringify(index, null, 2) + '\n');
console.log(`${today}: ${items.length} stories, ${practice.length} tasks (${practiceBy}), ${total - failed.length}/${total} sources.`);

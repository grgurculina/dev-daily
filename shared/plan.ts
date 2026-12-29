/** Decides what to practise today from past results. Pure functions, so they are easy to test. */
import type { Exercise } from './model.ts';
import { SKILLS, skillOf, type Lesson, type SkillId } from './skills.ts';

export const RATINGS = { missed: 'Could not do it', hard: 'Hard', fine: 'Fine', easy: 'Easy' } as const;
export type Rating = keyof typeof RATINGS;
const POINTS: Record<Rating, number> = { missed: 0, hard: 40, fine: 75, easy: 100 };

export interface LogEntry { id: string; skill: SkillId; date: string; rating: Rating }
export interface PlanItem { kind: 'warmup' | 'lesson' | 'task'; id: string; minutes: number; reason: string }
export interface Plan { date: string; items: PlanItem[] }

export function addDays(date: string, days: number): string {
  return new Date(Date.parse(date) + days * 86_400_000).toISOString().slice(0, 10);
}

export interface Review { last: string; due: string; days: number; rating: Rating }

/** Spaced repetition: the better it went, the longer until it comes back. */
export function reviews(log: readonly LogEntry[]): Map<string, Review> {
  const result = new Map<string, Review>();
  for (const entry of [...log].sort((a, b) => a.date.localeCompare(b.date))) {
    const before = result.get(entry.id)?.days ?? 0;
    const days = {
      missed: 1,
      hard: Math.max(3, Math.round(before * 0.6)),
      fine: Math.max(7, Math.round(before * 2)),
      easy: Math.max(16, Math.round(before * 3)),
    }[entry.rating];
    const capped = Math.min(days, 180);
    result.set(entry.id, { last: entry.date, due: addDays(entry.date, capped), days: capped, rating: entry.rating });
  }
  return result;
}

/** 0 to 100, where recent results count most. Null when there are no results yet. */
export function skillScores(log: readonly LogEntry[]): Record<SkillId, number | null> {
  const scores = Object.fromEntries(Object.keys(SKILLS).map((s) => [s, null])) as Record<SkillId, number | null>;
  for (const { skill, rating } of [...log].sort((a, b) => a.date.localeCompare(b.date))) {
    if (!(skill in scores)) continue;
    const old = scores[skill];
    scores[skill] = old === null ? POINTS[rating] : Math.round(old * 0.6 + POINTS[rating] * 0.4);
  }
  return scores;
}

/** Same number for the same text, from 0 to 1. Varies the choice from day to day without being random. */
function mix(text: string): number {
  let hash = 2166136261;
  for (const char of text) hash = Math.imul(hash ^ char.charCodeAt(0), 16777619);
  hash = Math.imul(hash ^ (hash >>> 15), 2246822507);
  return ((hash ^ (hash >>> 13)) >>> 0) / 2 ** 32;
}

interface Candidate { id: string; skill: SkillId; minutes: number; value: number; reason: string }

export interface PlanInput {
  date: string;
  tasks: readonly Exercise[];
  lessons: readonly Lesson[];
  log: readonly LogEntry[];
  /** Ids written for this day, which are preferred over the library. */
  fresh?: ReadonlySet<string>;
}

export function buildPlan({ date, tasks, lessons, log, fresh = new Set() }: PlanInput): Plan {
  const past = log.filter((e) => e.date < date);
  const review = reviews(past);
  const scores = skillScores(past);
  const recent = new Set(past.filter((e) => e.date >= addDays(date, -2)).map((e) => e.skill));

  const rate = (id: string, skill: SkillId, minutes: number): Candidate => {
    const seen = review.get(id);
    const score = scores[skill];
    let value = mix(date + id) * 1.5;
    let reason = 'New for you';
    if (seen && seen.due > date) {
      value -= 100; // too soon, only used when nothing else is left
      reason = 'Extra practice';
    } else if (seen) {
      const weak = seen.rating === 'missed' || seen.rating === 'hard';
      value += weak ? 9 : 2;
      reason = weak ? 'Again, because it was hard last time' : 'Review, so that you remember it';
    } else {
      value += 2;
      if (score !== null && score < 60) reason = `New, to improve ${SKILLS[skill]}`;
      if (fresh.has(id)) value += 3;
    }
    value += score === null ? 0.8 : (100 - score) / 40;
    if (recent.has(skill) && !(seen && seen.due <= date)) value -= 1;
    return { id, skill, minutes, value, reason };
  };

  const best = (track: (t: Exercise) => boolean) => {
    // The two best of each length, so that every length can be combined to fit the hour.
    const lengths = new Map<number, number>();
    return tasks.filter(track).map((t) => rate(t.id, skillOf(t), t.minutes)).sort((a, b) => b.value - a.value).filter(({ minutes }) => {
      lengths.set(minutes, (lengths.get(minutes) ?? 0) + 1);
      return lengths.get(minutes)! <= 2;
    });
  };
  const evenDay = Math.floor(Date.parse(date) / 86_400_000) % 2 === 0;
  const slots: (Candidate | null)[][] = [
    best((t) => t.track === 'typescript' && skillOf(t) === 'algorithms'),
    best((t) => t.track === 'csharp' || t.track === 'sql'),
    // YAML one day, the TypeScript language the next. Left out when a long task needs the time.
    [null, ...best((t) => (evenDay ? t.track === 'yaml' : t.track === 'typescript' && skillOf(t) !== 'algorithms'))],
    best((t) => t.track === 'engineering'),
  ].filter((slot) => slot.length);

  // Best tasks together that fit in the time left after the warm-up and lesson.
  const combos = slots.reduce<Candidate[][]>((all, slot) => all.flatMap((c) => slot.map((x) => (x ? [...c, x] : c))), [[]]);
  const worth = (c: Candidate[]) => {
    const minutes = c.reduce((sum, x) => sum + x.minutes, 0);
    const repeats = c.length - new Set(c.map((x) => x.skill)).size;
    return c.reduce((sum, x) => sum + x.value, 0) - Math.max(0, minutes - 45) - Math.max(0, minutes - 50) * 100 - Math.max(0, 40 - minutes) * 0.1 - repeats;
  };
  const chosen = combos.reduce((a, b) => (worth(b) > worth(a) ? b : a));

  const lesson = lessons.map((l) => rate(l.id, l.skill, 10)).sort((a, b) => b.value - a.value)[0];
  return {
    date,
    items: [
      { kind: 'warmup', id: 'warmup', minutes: 5, reason: 'Wake up your brain' },
      ...(lesson ? [{ kind: 'lesson' as const, id: lesson.id, minutes: 10, reason: lesson.reason }] : []),
      ...chosen.map(({ id, minutes, reason }) => ({ kind: 'task' as const, id, minutes, reason })),
    ],
  };
}

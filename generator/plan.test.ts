import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LESSONS } from '../content/lessons.ts';
import { LIBRARY } from '../content/practice/index.ts';
import { addDays, buildPlan, reviews, skillScores, type LogEntry } from '../shared/plan.ts';
import { SKILLS, skillOf, type SkillId } from '../shared/skills.ts';
import { KINDS, makeQuestion, nextLevel, type Kind } from '../shared/warmup.ts';

const tasks = Object.values(LIBRARY).flat();
const byId = new Map(tasks.map((t) => [t.id, t]));
const lessonById = new Map(LESSONS.map((l) => [l.id, l]));
const plan = (date: string, log: LogEntry[], fresh?: Set<string>) => buildPlan({ date, tasks, lessons: LESSONS, log, fresh });

test('lessons are valid and every skill has something to practise', () => {
  assert.equal(lessonById.size, LESSONS.length);
  for (const l of LESSONS) {
    assert.equal(l.questions.length, 3, l.id);
    for (const q of l.questions) assert.ok(q.options[q.answer], `${l.id}: ${q.question}`);
  }
  const covered = new Set<SkillId>([...tasks.map(skillOf), ...LESSONS.map((l) => l.skill)]);
  assert.deepEqual(Object.keys(SKILLS).filter((s) => !covered.has(s as SkillId)), []);
});

test('correct quiz answers are not always in the same place', () => {
  const places = LESSONS.flatMap((l) => l.questions.map((q) => q.answer));
  for (const i of [0, 1, 2]) assert.ok(places.filter((p) => p === i).length < places.length * 0.75, `option ${i}`);
});

test('90 days of plans fit in an hour, and results shape them', () => {
  const log: LogEntry[] = [];
  let date = '2026-12-30';
  const seen = new Set<string>();
  for (let day = 0; day < 90; day++, date = addDays(date, 1)) {
    const { items } = plan(date, log);
    assert.deepEqual(items.map((i) => i.kind), ['warmup', 'lesson', ...Array(items.length - 2).fill('task')]);
    assert.ok(items.length === 5 || items.length === 6);
    const minutes = items.reduce((sum, i) => sum + i.minutes, 0);
    assert.ok(minutes >= 40 && minutes <= 65, `${date}: ${minutes} minutes`);
    for (const item of items.slice(1)) {
      seen.add(item.id);
      const skill = item.kind === 'lesson' ? lessonById.get(item.id)!.skill : skillOf(byId.get(item.id)!);
      log.push({ id: item.id, skill, date, rating: skill === 'sql' ? 'hard' : 'easy' });
    }
  }
  for (const [track, least] of [['yaml', 12], ['typescript', 60], ['engineering', 60]] as const) {
    const used = log.filter((e) => byId.get(e.id)?.track === track).length;
    assert.ok(used >= least, `${track} only ${used} times`);
  }
  assert.ok(seen.size >= tasks.length * 0.8, `only ${seen.size} different items`);
  const count = (s: SkillId) => log.filter((e) => e.skill === s).length;
  assert.ok(count('sql') > count('linq') + count('efcore'), 'weak skills should appear more often');
});

test('the same day always gives the same plan, and results from today do not change it', () => {
  const first = plan('2027-01-05', []);
  const today: LogEntry = { id: first.items[2].id, skill: 'algorithms', date: '2027-01-05', rating: 'missed' };
  assert.deepEqual(plan('2027-01-05', [today]), first);
});

test('a missed task comes back the next day', () => {
  const log: LogEntry[] = [{ id: 'sql-org-chart', skill: 'sql', date: '2027-01-05', rating: 'missed' }];
  const item = plan('2027-01-06', log).items.find((i) => i.id === 'sql-org-chart');
  assert.match(item?.reason ?? '', /hard last time/);
});

test('review gaps grow with success and reset after a miss', () => {
  const log = (...ratings: LogEntry['rating'][]) =>
    ratings.map((rating, i): LogEntry => ({ id: 'x', skill: 'sql', date: addDays('2027-01-01', i * 30), rating }));
  assert.equal(reviews(log('fine')).get('x')!.days, 7);
  assert.equal(reviews(log('fine', 'fine')).get('x')!.days, 14);
  assert.equal(reviews(log('fine', 'fine', 'missed')).get('x')!.days, 1);
  assert.equal(skillScores([]).sql, null);
  assert.ok(skillScores(log('missed', 'easy')).sql! < skillScores(log('easy', 'easy')).sql!);
});

test('tasks written for the day are preferred', () => {
  const extra = { ...tasks.find((t) => t.track === 'sql')!, id: '2027-01-05-sql', minutes: 15 };
  const result = buildPlan({ date: '2027-01-05', tasks: [...tasks, extra], lessons: LESSONS, log: [], fresh: new Set([extra.id]) });
  assert.ok(result.items.some((i) => i.id === extra.id));
});

test('warm-up questions always have one usable answer', () => {
  for (const kind of Object.keys(KINDS) as Kind[]) {
    for (let level = 1; level <= 5; level++) {
      for (let i = 0; i < 200; i++) {
        const q = makeQuestion(kind, level);
        assert.match(q.answer, kind === 'logic' ? /^\w+$/ : /^-?\d+$/, `${kind}: ${q.text} ${q.code} = ${q.answer}`);
        if (q.options) assert.equal(q.options.filter((o) => o === q.answer).length, 1);
        if (kind === 'focus') assert.equal(q.code!.split(q.text.split('`')[1]).length - 1, Number(q.answer));
      }
    }
  }
});

test('warm-up level follows the last result', () => {
  const result = (correct: number, total: number, level = 3) => ({ date: '', level, correct, total, byKind: {} });
  assert.equal(nextLevel(undefined), 1);
  assert.equal(nextLevel(result(9, 10)), 4);
  assert.equal(nextLevel(result(7, 10)), 3);
  assert.equal(nextLevel(result(2, 10)), 2);
  assert.equal(nextLevel(result(3, 3)), 3);
  assert.equal(nextLevel(result(10, 10, 5)), 5);
});

/**
 * Adds tasks and lessons from an inbox file to content/daily.json.
 *   node generator/inbox.ts check content/inbox.json   reports problems and changes nothing
 *   node generator/inbox.ts merge content/inbox.json   adds the valid items and skips the rest
 */
import { readFile, writeFile } from 'node:fs/promises';
import { z } from 'zod';
import { DAILY } from '../content/daily.ts';
import { LESSONS } from '../content/lessons.ts';
import { LIBRARY } from '../content/practice/index.ts';
import type { Exercise } from '../shared/model.ts';
import type { Lesson } from '../shared/skills.ts';
import { verify } from './practice.ts';
import { LessonSchema, TaskSchema } from './schema.ts';

const KEEP = { tasks: 500, lessons: 120 };
const MAX_PER_FILE = 10;
const MAX_SIZE = 12_000;
const id = z.string().regex(/^\d{4}-\d\d-\d\d-[a-z][a-z0-9]*(-[a-z0-9]+)+$/, 'must look like 2027-01-15-late-refunds');
const Task = TaskSchema.partial({ setup: true }).extend({
  id,
  tests: z.array(z.object({ label: z.string().optional(), call: z.string(), expected: z.string() }).strict()).max(8).optional(),
  minutes: z.number().int().min(5).max(30) }).strict();
const LessonItem = LessonSchema.extend({ id }).strict();

const same = (title: string) => title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const issues = (error: z.ZodError) => error.issues.map((i) => `${i.path.join('.')}: ${i.message}`).join('; ');

export interface Known { ids: Set<string>; titles: Set<string> }
export function known(): Known {
  const items = [...Object.values(LIBRARY).flat(), ...LESSONS, ...DAILY.tasks, ...DAILY.lessons];
  return { ids: new Set(items.map((i) => i.id)), titles: new Set(items.map((i) => same(i.title))) };
}

function common(item: { id: string; title: string }, seen: Known): string | null {
  if (JSON.stringify(item).length > MAX_SIZE) return 'too long';
  if (seen.ids.has(item.id)) return 'this id already exists';
  if (seen.titles.has(same(item.title))) return 'this title already exists';
  return null;
}

export async function checkTask(raw: unknown, seen: Known): Promise<{ task: Exercise } | { problem: string }> {
  const parsed = Task.safeParse(raw);
  if (!parsed.success) return { problem: issues(parsed.error) };
  const { setup, tests, ...rest } = parsed.data;
  const runs = rest.track === 'typescript' || rest.track === 'yaml';
  const task: Exercise = { ...rest, ...(rest.track === 'sql' && { setup }), ...(runs && { tests }) };
  if (runs && (tests?.length ?? 0) < 2) return { problem: 'needs at least 2 tests' };
  if (rest.track === 'yaml' && tests?.some((t) => !t.label)) return { problem: 'every YAML test needs a label' };
  if (rest.track === 'sql' && !setup) return { problem: 'needs setup' };
  if (!runs && rest.track !== 'sql' && rest.checklist.length < 3) return { problem: 'needs at least 3 checklist points' };
  const problem = common(task, seen) ?? (await verify(task));
  if (problem) return { problem };
  // A starter that already passes is not a task.
  if (runs && (await verify({ ...task, solution: task.starter })) === null) return { problem: 'the starter already passes every test' };
  return { task };
}

export function checkLesson(raw: unknown, seen: Known): { lesson: Lesson } | { problem: string } {
  const parsed = LessonItem.safeParse(raw);
  if (!parsed.success) return { problem: issues(parsed.error) };
  const { questions } = parsed.data;
  if (questions.length !== 3 || questions.some((q) => q.options.length < 3 || !q.options[q.answer])) {
    return { problem: 'needs 3 questions, each with 3 or more options and a valid answer' };
  }
  const problem = common(parsed.data, seen);
  return problem ? { problem } : { lesson: parsed.data };
}

async function main(mode: string, path: string): Promise<void> {
  const text = await readFile(path, 'utf8');
  if (text.length > MAX_PER_FILE * MAX_SIZE * 2) throw new Error('the file is too large');
  const input = z.object({ tasks: z.array(z.unknown()).max(MAX_PER_FILE), lessons: z.array(z.unknown()).max(MAX_PER_FILE) }).parse(JSON.parse(text));
  const seen = known();
  const added = { tasks: [] as Exercise[], lessons: [] as Lesson[] };
  let bad = 0;
  const report = (raw: unknown, problem?: string) => {
    const name = JSON.stringify((raw as { id?: unknown } | null)?.id ?? 'item without id');
    if (problem) bad++;
    console.log(problem ? `x ${name}: ${problem.replace(/\s+/g, ' ').slice(0, 400)}` : `+ ${name}`);
  };
  const remember = (item: { id: string; title: string }) => (seen.ids.add(item.id), seen.titles.add(same(item.title)));
  for (const raw of input.tasks) {
    const result = await checkTask(raw, seen);
    if ('task' in result) remember(added.tasks[added.tasks.push(result.task) - 1]);
    report(raw, 'problem' in result ? result.problem : undefined);
  }
  for (const raw of input.lessons) {
    const result = checkLesson(raw, seen);
    if ('lesson' in result) remember(added.lessons[added.lessons.push(result.lesson) - 1]);
    report(raw, 'problem' in result ? result.problem : undefined);
  }
  if (mode === 'check') {
    if (bad) process.exitCode = 1;
    return;
  }
  if (!added.tasks.length && !added.lessons.length) return;
  const next = {
    tasks: [...DAILY.tasks, ...added.tasks].slice(-KEEP.tasks),
    lessons: [...DAILY.lessons, ...added.lessons].slice(-KEEP.lessons),
  };
  await writeFile(new URL('../content/daily.json', import.meta.url), JSON.stringify(next, null, 1) + '\n');
}

if (import.meta.main) {
  const [mode, path] = process.argv.slice(2);
  if (!path || !['check', 'merge'].includes(mode)) throw new Error('usage: node generator/inbox.ts check|merge <file>');
  await main(mode, path);
}

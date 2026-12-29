/** Answer checking used by the browser and by the generator, so both always agree. */
import type { Exercise } from './model.ts';

export interface TestResult { call: string; expected: string; actual: string; ok: boolean }

/** Builds a script body that runs the answer against its tests and returns TestResult[]. */
export function testProgram(javascript: string, tests: NonNullable<Exercise['tests']>): string {
  const cases = tests
    .map((t) => `{ call: ${JSON.stringify(t.call)}, expected: ${JSON.stringify(t.expected)}, run: () => (${t.call}) }`)
    .join(',\n');
  return `${javascript}
;return (async () => {
  const sort = (v) => Array.isArray(v) ? v.map(sort)
    : v && typeof v === 'object' ? Object.fromEntries(Object.keys(v).sort().map((k) => [k, sort(v[k])])) : v;
  const text = (v) => v === undefined ? 'undefined' : JSON.stringify(sort(v));
  const results = [];
  for (const t of [${cases}]) {
    let actual;
    try { actual = text(await t.run()); } catch (e) { actual = 'Error: ' + (e && e.message || e); }
    const expected = text(JSON.parse(t.expected));
    results.push({ call: t.call, expected, actual, ok: actual === expected });
  }
  return results;
})();`;
}

export interface Table { columns: string[]; values: unknown[][] }
interface Db { exec(sql: string): Table[]; close(): void }
export interface SqlEngine { Database: new () => Db }

function run(engine: SqlEngine, setup: string, query: string): Table {
  const db = new engine.Database();
  try {
    db.exec(setup);
    return db.exec(query).at(-1) ?? { columns: [], values: [] };
  } finally {
    db.close();
  }
}

const cell = (v: unknown) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 : v);

export function checkSql(engine: SqlEngine, exercise: Exercise, query: string) {
  const expected = run(engine, exercise.setup ?? '', exercise.solution);
  const actual = run(engine, exercise.setup ?? '', query);
  const shape = (t: Table) => JSON.stringify([t.columns.map((c) => c.toLowerCase()), t.values.map((r) => r.map(cell))]);
  return { expected, actual, ok: shape(expected) === shape(actual) };
}

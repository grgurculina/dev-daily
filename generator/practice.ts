import { spawnSync } from 'node:child_process';
import initSqlJs from 'sql.js';
import { transform } from 'sucrase';
import { LIBRARY } from '../content/practice/index.ts';
import { checkSql, testProgram, type SqlEngine, type TestResult } from '../shared/check.ts';
import type { Exercise, Track } from '../shared/model.ts';

/** One task per track. Each day moves every track one step, so nothing repeats until a track is used up. */
export function pickFromLibrary(date: string): Exercise[] {
  const day = Math.floor(Date.parse(date) / 86_400_000);
  return (Object.keys(LIBRARY) as Track[]).map((track) => {
    const tasks = LIBRARY[track];
    return tasks[day % tasks.length];
  });
}

let engine: Promise<SqlEngine> | undefined;

/** Runs the reference solution. Returns null when it passes, otherwise the reason. */
export async function verify(task: Exercise): Promise<string | null> {
  try {
    if (task.track === 'sql') {
      engine ??= initSqlJs() as unknown as Promise<SqlEngine>;
      const { expected } = checkSql(await engine, task, task.solution);
      return expected.values.length ? null : 'the solution returns no rows';
    }
    if (task.track === 'typescript') {
      if (!task.tests?.length) return 'no tests';
      const js = transform(task.solution, { transforms: ['typescript'] }).code;
      const script = `const results = await (new Function(${JSON.stringify(testProgram(js, task.tests))}))();
process.stdout.write(JSON.stringify(results));`;
      // Separate process with no environment, files or child processes, as the code may be generated.
      const child = spawnSync(process.execPath, ['--permission', '--input-type=module', '-e', script], {
        env: {}, timeout: 10_000, encoding: 'utf8', maxBuffer: 1_000_000,
      });
      if (child.status !== 0) return child.stderr.slice(0, 300) || 'timed out';
      const bad = (JSON.parse(child.stdout) as TestResult[]).find((r) => !r.ok);
      return bad ? `${bad.call} gave ${bad.actual}, expected ${bad.expected}` : null;
    }
    return null;
  } catch (error) {
    return (error as Error).message;
  }
}

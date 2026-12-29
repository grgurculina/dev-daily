/// <reference lib="webworker" />
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import { checkSql, compile, testProgram, type SqlEngine, type TestResult } from '../../../shared/check';
import type { RunRequest, RunResult } from './runner';

addEventListener('message', async ({ data }: MessageEvent<RunRequest>) => {
  postMessage(await run(data).catch((error: Error): RunResult => ({ kind: 'error', message: error.message })));
});

async function run({ task, answer, wasmUrl }: RunRequest): Promise<RunResult> {
  if (task.track === 'sql') {
    const engine = (await initSqlJs({ locateFile: () => wasmUrl })) as unknown as SqlEngine;
    return { kind: 'sql', ...checkSql(engine, task, answer) };
  }
  const tests = (await new Function(testProgram(compile(task.track, answer), task.tests ?? []))()) as TestResult[];
  return { kind: 'tests', tests, ok: tests.every((t) => t.ok) };
}

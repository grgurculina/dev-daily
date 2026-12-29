/// <reference lib="webworker" />
import initSqlJs from 'sql.js/dist/sql-wasm-browser.js';
import { transform } from 'sucrase';
import { checkSql, testProgram, type SqlEngine, type TestResult } from '../../../shared/check';
import type { RunRequest, RunResult } from './runner';

addEventListener('message', async ({ data }: MessageEvent<RunRequest>) => {
  postMessage(await run(data).catch((error: Error): RunResult => ({ kind: 'error', message: error.message })));
});

async function run({ task, answer, wasmUrl }: RunRequest): Promise<RunResult> {
  if (task.track === 'sql') {
    const engine = (await initSqlJs({ locateFile: () => wasmUrl })) as unknown as SqlEngine;
    return { kind: 'sql', ...checkSql(engine, task, answer) };
  }
  const { code } = transform(answer, { transforms: ['typescript'] });
  const tests = (await new Function(testProgram(code, task.tests ?? []))()) as TestResult[];
  return { kind: 'tests', tests, ok: tests.every((t) => t.ok) };
}

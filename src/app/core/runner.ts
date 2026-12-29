import type { Table, TestResult } from '../../../shared/check';
import type { Exercise } from '../../../shared/model';

export interface RunRequest { task: Exercise; answer: string; wasmUrl: string }
export type RunResult =
  | { kind: 'sql'; ok: boolean; expected: Table; actual: Table }
  | { kind: 'tests'; ok: boolean; tests: TestResult[] }
  | { kind: 'error'; message: string };

/** Runs an answer in its own worker, so an endless loop cannot freeze the page. */
export function runAnswer(task: Exercise, answer: string): Promise<RunResult> {
  return new Promise((resolve) => {
    const worker = new Worker(new URL('./runner.worker', import.meta.url), { type: 'module' });
    const finish = (result: RunResult) => {
      clearTimeout(timer);
      worker.terminate();
      resolve(result);
    };
    const timer = setTimeout(
      () => finish({ kind: 'error', message: 'Stopped after 10 seconds. Check for a loop that never ends.' }),
      10_000,
    );
    worker.onmessage = ({ data }: MessageEvent<RunResult>) => finish(data);
    worker.onerror = (event) => finish({ kind: 'error', message: event.message || 'The answer could not run.' });
    const wasmUrl = new URL('vendor/sql-wasm-browser.wasm', document.baseURI).href;
    worker.postMessage({ task, answer, wasmUrl } satisfies RunRequest);
  });
}

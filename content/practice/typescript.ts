import type { Exercise } from '../../shared/model.ts';

type Ts = Omit<Exercise, 'track' | 'checklist' | 'tests'> & { tests: [call: string, expected: unknown][] };
const ts = ({ tests, ...e }: Ts): Exercise => ({
  ...e, track: 'typescript', checklist: [],
  tests: tests.map(([call, expected]) => ({ call, expected: JSON.stringify(expected) })),
});

export const TYPESCRIPT_TASKS: Exercise[] = [
  ts({
    id: 'ts-group-by', subject: 'Generics', title: 'Write a typed groupBy', difficulty: 'easy', industry: 'General', minutes: 10,
    prompt: 'Write `groupBy(items, keyOf)`, which returns an object whose keys come from `keyOf` and whose values are arrays in the original order.\n\nThe key type should be inferred from the callback.',
    starter: `function groupBy<T, K extends string>(
  items: readonly T[],
  keyOf: (item: T) => K,
): Partial<Record<K, T[]>> {
  // your code
  return {};
}`,
    hints: ['Create the array the first time you see a key.', '`(result[key] ??= []).push(item)` does it in one line.'],
    solution: `function groupBy<T, K extends string>(
  items: readonly T[],
  keyOf: (item: T) => K,
): Partial<Record<K, T[]>> {
  const result: Partial<Record<K, T[]>> = {};
  for (const item of items) {
    (result[keyOf(item)] ??= []).push(item);
  }
  return result;
}`,
    explanation: '`Partial<Record<...>>` is honest: a key may have no items, so the compiler makes callers check. Modern runtimes also ship `Object.groupBy`.',
    tests: [
      ["groupBy(['ab','c','de'], s => String(s.length))", { 1: ['c'], 2: ['ab', 'de'] }],
      ["groupBy([], () => 'x')", {}],
    ],
  }),
  ts({
    id: 'ts-merge-ranges', subject: 'Algorithms', title: 'Merge booked date ranges', difficulty: 'medium', industry: 'Booking', minutes: 20,
    prompt: 'A calendar shows blocked days as ranges `[start, end]` using day numbers. Merge ranges that overlap or touch, and return them sorted by start.\n\nDo not change the input.',
    starter: `type Range = [start: number, end: number];

function mergeRanges(ranges: readonly Range[]): Range[] {
  // your code
  return [];
}`,
    hints: ['Sort a copy by start first.', 'Compare each range only with the last merged one.'],
    solution: `type Range = [start: number, end: number];

function mergeRanges(ranges: readonly Range[]): Range[] {
  const merged: Range[] = [];
  for (const [start, end] of [...ranges].sort((a, b) => a[0] - b[0])) {
    const last = merged.at(-1);
    if (last && start <= last[1]) last[1] = Math.max(last[1], end);
    else merged.push([start, end]);
  }
  return merged;
}`,
    explanation: 'Sorting takes O(n log n), then one pass is enough. `Math.max` handles a range that sits entirely inside another.',
    tests: [
      ['mergeRanges([[8,10],[1,3],[2,6]])', [[1, 6], [8, 10]]],
      ['mergeRanges([[1,10],[2,3]])', [[1, 10]]],
      ['mergeRanges([[1,2],[2,4]])', [[1, 4]]],
      ['mergeRanges([])', []],
    ],
  }),
  ts({
    id: 'ts-retry', subject: 'Async', title: 'Retry a flaky call', difficulty: 'medium', industry: 'Fintech', minutes: 15,
    prompt: 'Write `retry(action, attempts)`. Call `action` until it succeeds, at most `attempts` times. If every attempt fails, throw the last error.',
    starter: `async function retry<T>(
  action: (attempt: number) => Promise<T>,
  attempts: number,
): Promise<T> {
  // your code
  return action(1);
}`,
    hints: ['Use `await` inside `try`, or the rejection escapes.', 'Remember the last error outside the loop.'],
    solution: `async function retry<T>(
  action: (attempt: number) => Promise<T>,
  attempts: number,
): Promise<T> {
  let lastError: unknown;
  for (let attempt = 1; attempt <= attempts; attempt++) {
    try {
      return await action(attempt);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}`,
    explanation: '`return await` matters here: without it, a rejected promise leaves the `try` block uncaught. In production, add backoff with jitter, and only retry operations that are safe to repeat.',
    tests: [
      ["retry(async n => { if (n < 3) throw new Error('no'); return n; }, 5)", 3],
      ["retry(async n => { throw new Error('fail ' + n); }, 2).catch(e => e.message)", 'fail 2'],
    ],
  }),
  ts({
    id: 'ts-two-sum', subject: 'Algorithms', title: 'Two payments that match a total', difficulty: 'easy', industry: 'Fintech', minutes: 10,
    prompt: 'Given payment amounts in cents and a total, return the indexes of the two payments that add up to it, lowest index first. Return `null` if there are none.\n\nAim for a single pass.',
    starter: `function findPair(amounts: number[], total: number): [number, number] | null {
  // your code
  return null;
}`,
    hints: ['For each amount, you know exactly which other amount you need.', 'Keep a `Map` from amount to index.'],
    solution: `function findPair(amounts: number[], total: number): [number, number] | null {
  const seen = new Map<number, number>();
  for (const [index, amount] of amounts.entries()) {
    const other = seen.get(total - amount);
    if (other !== undefined) return [other, index];
    seen.set(amount, index);
  }
  return null;
}`,
    explanation: 'The map makes this O(n) instead of O(n²). Compare with `undefined`, because index 0 is falsy. Keeping money in whole cents avoids floating-point errors.',
    tests: [
      ['findPair([500, 1250, 750, 300], 1250)', [0, 2]],
      ['findPair([300, 300], 600)', [0, 1]],
      ['findPair([1, 2], 10)', null],
    ],
  }),
  ts({
    id: 'ts-discriminated-union', subject: 'Type system', title: 'Model claim states safely', difficulty: 'medium', industry: 'Insurance', minutes: 15,
    prompt: 'A claim is submitted, approved with an amount, or rejected with a reason. Complete the `Claim` type so that impossible combinations do not compile, then write `describe`.\n\nExpected text: `Waiting for review`, `Approved: 250 EUR` and `Rejected: Late`.',
    starter: `type Claim =
  | { status: 'submitted' };
  // add the other states

function describe(claim: Claim): string {
  // your code
  return '';
}`,
    hints: ['Give every member a literal `status`.', 'A `never` assignment in `default` makes the compiler check for missing cases.'],
    solution: `type Claim =
  | { status: 'submitted' }
  | { status: 'approved'; amount: number }
  | { status: 'rejected'; reason: string };

function describe(claim: Claim): string {
  switch (claim.status) {
    case 'submitted': return 'Waiting for review';
    case 'approved': return \`Approved: \${claim.amount} EUR\`;
    case 'rejected': return \`Rejected: \${claim.reason}\`;
    default: {
      const missing: never = claim;
      throw new Error(\`Unhandled claim: \${JSON.stringify(missing)}\`);
    }
  }
}`,
    explanation: 'A discriminated union beats one interface with optional `amount` and `reason`. When someone adds a state, the `never` line stops compiling until it is handled.',
    tests: [
      ["describe({ status: 'submitted' })", 'Waiting for review'],
      ["describe({ status: 'approved', amount: 250 })", 'Approved: 250 EUR'],
      ["describe({ status: 'rejected', reason: 'Late' })", 'Rejected: Late'],
    ],
  }),
  ts({
    id: 'ts-lru', subject: 'Data structures', title: 'Build a small LRU cache', difficulty: 'hard', industry: 'General', minutes: 25,
    prompt: 'Write a class `LruCache` with `get(key)` and `set(key, value)`. When it holds more than `capacity` entries, remove the least recently used one. Reading a key counts as using it.\n\n`get` returns `undefined` for a missing key.',
    starter: `class LruCache<K, V> {
  constructor(private readonly capacity: number) {}

  get(key: K): V | undefined {
    return undefined;
  }

  set(key: K, value: V): void {
    // your code
  }
}`,
    hints: ['A JavaScript `Map` remembers insertion order.', 'Delete and re-insert a key to mark it as newest.'],
    solution: `class LruCache<K, V> {
  private readonly items = new Map<K, V>();
  constructor(private readonly capacity: number) {}

  get(key: K): V | undefined {
    if (!this.items.has(key)) return undefined;
    const value = this.items.get(key) as V;
    this.items.delete(key);
    this.items.set(key, value);
    return value;
  }

  set(key: K, value: V): void {
    this.items.delete(key);
    this.items.set(key, value);
    if (this.items.size > this.capacity) {
      this.items.delete(this.items.keys().next().value as K);
    }
  }
}`,
    explanation: '`Map` order replaces the linked list from the classic answer, with O(1) operations. Using `has` keeps stored `undefined` values working.',
    tests: [
      ["(() => { const c = new LruCache(2); c.set('a',1); c.set('b',2); c.get('a'); c.set('c',3); return [c.get('a') ?? null, c.get('b') ?? null, c.get('c') ?? null]; })()", [1, null, 3]],
      ["(() => { const c = new LruCache(2); c.set('a',1); c.set('b',2); c.set('a',9); c.set('c',3); return [c.get('a') ?? null, c.get('b') ?? null]; })()", [9, null]],
    ],
  }),
  ts({
    id: 'ts-mask', subject: 'Strings', title: 'Mask personal data in logs', difficulty: 'easy', industry: 'Medtech', minutes: 10,
    prompt: 'Logs must not contain full patient numbers. Write `mask(value, visible)`, which replaces everything except the last `visible` characters with `*`.\n\nIf the value is not longer than `visible`, mask all of it.',
    starter: `function mask(value: string, visible = 4): string {
  // your code
  return value;
}`,
    hints: ['`slice(-0)` returns the whole string, so handle `visible = 0`.', '`padStart` can add the stars.'],
    solution: `function mask(value: string, visible = 4): string {
  const shown = value.length > visible ? value.slice(value.length - visible) : '';
  return shown.padStart(value.length, '*');
}`,
    explanation: 'Short values are the trap: showing the last 4 characters of a 4-character code shows everything. `slice(-0)` is another way to leak the lot.',
    tests: [
      ["mask('HR12345678')", '******5678'],
      ["mask('1234')", '****'],
      ["mask('12345', 0)", '*****'],
      ["mask('')", ''],
    ],
  }),
  ts({
    id: 'ts-pool', subject: 'Async', title: 'Limit parallel requests', difficulty: 'hard', industry: 'AI', minutes: 25,
    prompt: 'You must send 1,000 documents to an AI service that allows only a few calls at once. Write `mapLimit(items, limit, worker)`. Results must be in input order, with at most `limit` workers running.',
    starter: `async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  // your code
  return [];
}`,
    hints: ['Start `limit` loops that all take work from one shared index.', 'Write each result to its own position.'],
    solution: `async function mapLimit<T, R>(
  items: readonly T[],
  limit: number,
  worker: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  async function run(): Promise<void> {
    while (next < items.length) {
      const index = next++;
      results[index] = await worker(items[index]);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, run));
  return results;
}`,
    explanation: 'JavaScript runs one thing at a time between `await`s, so `next++` needs no lock. Fixed batches with `Promise.all` are simpler, but every batch waits for its slowest call.',
    tests: [
      ['mapLimit([30,1,10], 2, async ms => { await new Promise(r => setTimeout(r, ms)); return ms * 2; })', [60, 2, 20]],
      ['(async () => { let now = 0, peak = 0; await mapLimit([1,2,3,4,5,6], 3, async () => { peak = Math.max(peak, ++now); await new Promise(r => setTimeout(r, 5)); now--; }); return peak; })()', 3],
      ['mapLimit([], 3, async x => x)', []],
    ],
  }),
  ts({
    id: 'ts-brackets', subject: 'Algorithms', title: 'Validate a pricing formula', difficulty: 'easy', industry: 'Manufacturing', minutes: 12,
    prompt: 'Users type price formulas such as `(a + [b * 2])`. Write `isBalanced(text)`, which returns true when every `(`, `[` and `{` is closed in the right order. Ignore all other characters.',
    starter: `function isBalanced(text: string): boolean {
  // your code
  return false;
}`,
    hints: ['Push the closing bracket you expect onto a stack.', 'What should happen if the stack is not empty at the end?'],
    solution: `const CLOSING: Record<string, string> = { '(': ')', '[': ']', '{': '}' };

function isBalanced(text: string): boolean {
  const expected: string[] = [];
  for (const char of text) {
    if (char in CLOSING) expected.push(CLOSING[char]);
    else if (')]}'.includes(char) && expected.pop() !== char) return false;
  }
  return expected.length === 0;
}`,
    explanation: 'Storing the expected closing bracket turns the check into one comparison. An extra closing bracket pops `undefined`, which never matches.',
    tests: [
      ["isBalanced('(a + [b * 2])')", true],
      ["isBalanced('(a + [b)]')", false],
      ["isBalanced('((')", false],
      ["isBalanced(')')", false],
    ],
  }),
  ts({
    id: 'ts-debounce-latest', subject: 'Async', title: 'Ignore stale search results', difficulty: 'medium', industry: 'Booking', minutes: 18,
    prompt: 'A user types quickly and an old search response arrives after a newer one. Write `latestOnly(fn)`, which returns a wrapped function. When a newer call has started, the older call must resolve to `undefined`.',
    starter: `function latestOnly<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
): (...args: A) => Promise<R | undefined> {
  // your code
  return fn;
}`,
    hints: ['Give every call a number.', 'After the `await`, compare your number with the newest.'],
    solution: `function latestOnly<A extends unknown[], R>(
  fn: (...args: A) => Promise<R>,
): (...args: A) => Promise<R | undefined> {
  let newest = 0;
  return async (...args) => {
    const call = ++newest;
    const result = await fn(...args);
    return call === newest ? result : undefined;
  };
}`,
    explanation: 'This is the idea behind RxJS `switchMap`. Passing an `AbortSignal` to `fetch` goes further and cancels the old request too.',
    tests: [
      ['(async () => { const s = latestOnly(async ms => { await new Promise(r => setTimeout(r, ms)); return ms; }); const all = await Promise.all([s(30), s(5)]); return all.map(x => x ?? null); })()', [null, 5]],
      ["latestOnly(async x => x)('one')", 'one'],
    ],
  }),
];

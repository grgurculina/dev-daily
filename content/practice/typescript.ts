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
  ts({
    id: 'ts-fraud-window', subject: 'Algorithms', title: 'Most payments in any 10 minutes', difficulty: 'medium', industry: 'Fintech', minutes: 15,
    prompt: 'A fraud rule looks at how many card payments happen close together. Given payment times in seconds, sorted, return the largest number of payments in any period of `windowSeconds`.\n\nTwo payments exactly `windowSeconds` apart are not in the same period.',
    starter: `function busiestWindow(times: number[], windowSeconds: number): number {
  // your code
  return 0;
}`,
    hints: ['Keep a left and a right edge.', 'Move the left edge while the times are too far apart.'],
    solution: `function busiestWindow(times: number[], windowSeconds: number): number {
  let left = 0;
  let best = 0;
  for (let right = 0; right < times.length; right++) {
    while (times[right] - times[left] >= windowSeconds) left++;
    best = Math.max(best, right - left + 1);
  }
  return best;
}`,
    explanation: 'A sliding window is O(n), because the left edge never moves back. Fixed 10-minute blocks would miss a burst that crosses a boundary.',
    tests: [
      ['busiestWindow([0, 100, 200, 700, 750], 600)', 3],
      ['busiestWindow([0, 600], 600)', 1],
      ['busiestWindow([], 600)', 0],
      ['busiestWindow([5, 5, 5], 1)', 3],
    ],
  }),
  ts({
    id: 'ts-peak-guests', subject: 'Algorithms', title: 'How many rooms do we need?', difficulty: 'medium', industry: 'Booking', minutes: 18,
    prompt: 'Given stays as `[arrival, departure]` day numbers, return the smallest number of rooms that fits them all. A room can be reused on the day someone leaves.',
    starter: `function roomsNeeded(stays: [number, number][]): number {
  // your code
  return 0;
}`,
    hints: ['Only arrivals and departures change the number of guests.', 'On the same day, handle departures first.'],
    solution: `function roomsNeeded(stays: [number, number][]): number {
  const events = stays.flatMap(([from, to]) => [[from, 1], [to, -1]]);
  events.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  let current = 0;
  let peak = 0;
  for (const [, change] of events) {
    current += change;
    peak = Math.max(peak, current);
  }
  return peak;
}`,
    explanation: 'This is a sweep line. Sorting `-1` before `+1` on the same day is what lets a room be reused.',
    tests: [
      ['roomsNeeded([[1,5],[2,6],[5,8]])', 2],
      ['roomsNeeded([[1,3],[3,5]])', 1],
      ['roomsNeeded([[1,10],[2,3],[2,4],[3,5]])', 3],
      ['roomsNeeded([])', 0],
    ],
  }),
  ts({
    id: 'ts-first-bad-build', subject: 'Algorithms', title: 'Find the build that broke', difficulty: 'easy', industry: 'DevOps', minutes: 12,
    prompt: 'Builds are numbered 1 to `n`. After the first bad build, all later ones are bad too. `isBad(build)` runs a slow test. Return the first bad build, or `null` if none is bad.\n\nCall `isBad` as few times as you can.',
    starter: `function firstBad(n: number, isBad: (build: number) => boolean): number | null {
  // your code
  return null;
}`,
    hints: ['Test the middle build and discard half.', 'When the middle is bad, it may still be the first bad one.'],
    solution: `function firstBad(n: number, isBad: (build: number) => boolean): number | null {
  let low = 1;
  let high = n + 1; // n + 1 means no bad build
  while (low < high) {
    const middle = Math.floor((low + high) / 2);
    if (isBad(middle)) high = middle;
    else low = middle + 1;
  }
  return low > n ? null : low;
}`,
    explanation: 'This is what `git bisect` does. Treating "none" as position n + 1 removes a special case.',
    tests: [
      ['firstBad(10, b => b >= 7)', 7],
      ['firstBad(10, b => b >= 1)', 1],
      ['firstBad(10, () => false)', null],
      ['(() => { let calls = 0; firstBad(1000, b => { calls++; return b >= 613; }); return calls <= 11; })()', true],
    ],
  }),
  ts({
    id: 'ts-deploy-order', subject: 'Algorithms', title: 'Order services for deployment', difficulty: 'hard', industry: 'DevOps', minutes: 25,
    prompt: 'Each service lists the services it needs first. Return an order in which every service comes after everything it needs. When several are possible, take the alphabetically first one that is ready.\n\nReturn `null` if there is a cycle. Every service appears as a key.',
    starter: `function deployOrder(needs: Record<string, string[]>): string[] | null {
  // your code
  return null;
}`,
    hints: ['Which services can be deployed right now?', 'If none is ready but some are left, there is a cycle.'],
    solution: `function deployOrder(needs: Record<string, string[]>): string[] | null {
  const waiting = new Set(Object.keys(needs).sort());
  const order: string[] = [];
  while (waiting.size > 0) {
    const ready = [...waiting].find((name) => needs[name].every((n) => !waiting.has(n)));
    if (ready === undefined) return null;
    waiting.delete(ready);
    order.push(ready);
  }
  return order;
}`,
    explanation: 'This is a topological sort. The simple version is fine for dozens of services. For thousands, count unmet needs per service and keep the ready ones in a queue.',
    tests: [
      ["deployOrder({ web: ['api'], api: ['db', 'auth'], auth: ['db'], db: [] })", ['db', 'auth', 'api', 'web']],
      ["deployOrder({ b: [], a: [] })", ['a', 'b']],
      ["deployOrder({ a: ['b'], b: ['a'] })", null],
    ],
  }),
  ts({
    id: 'ts-warehouse-zones', subject: 'Algorithms', title: 'Count connected zones', difficulty: 'medium', industry: 'Manufacturing', minutes: 20,
    prompt: 'A warehouse map is a grid of `1` (shelf) and `0` (floor). Shelves that touch up, down, left or right form one zone. Return the number of zones, and do not change the input.',
    starter: `function countZones(grid: number[][]): number {
  // your code
  return 0;
}`,
    hints: ['When you find a new shelf, visit its whole zone.', 'Remember visited cells in a set.'],
    solution: `function countZones(grid: number[][]): number {
  const seen = new Set<string>();
  let zones = 0;
  for (let r = 0; r < grid.length; r++) {
    for (let c = 0; c < grid[r].length; c++) {
      if (grid[r][c] !== 1 || seen.has(r + ',' + c)) continue;
      zones++;
      const stack = [[r, c]];
      while (stack.length > 0) {
        const [y, x] = stack.pop()!;
        const key = y + ',' + x;
        if (grid[y]?.[x] !== 1 || seen.has(key)) continue;
        seen.add(key);
        stack.push([y + 1, x], [y - 1, x], [y, x + 1], [y, x - 1]);
      }
    }
  }
  return zones;
}`,
    explanation: 'This is the classic "number of islands". An explicit stack avoids the recursion limit on large maps.',
    tests: [
      ['countZones([[1,1,0],[0,0,0],[0,1,1]])', 2],
      ['countZones([[1,0],[0,1]])', 2],
      ['countZones([[1,1],[1,1]])', 1],
      ['countZones([])', 0],
    ],
  }),
  ts({
    id: 'ts-fewest-coins', subject: 'Algorithms', title: 'Fewest notes for a payout', difficulty: 'hard', industry: 'Fintech', minutes: 25,
    prompt: 'A cash machine holds unlimited notes of the given values. Return the smallest number of notes that makes exactly `amount`, or `-1` if it is impossible.\n\nTaking the largest note first does not always work.',
    starter: `function fewestNotes(notes: number[], amount: number): number {
  // your code
  return -1;
}`,
    hints: ['Try `[1, 30, 40]` and amount 60 to see why the largest first fails.', 'Solve every smaller amount first.'],
    solution: `function fewestNotes(notes: number[], amount: number): number {
  const best = new Array<number>(amount + 1).fill(Infinity);
  best[0] = 0;
  for (let sum = 1; sum <= amount; sum++) {
    for (const note of notes) {
      if (note <= sum) best[sum] = Math.min(best[sum], best[sum - note] + 1);
    }
  }
  return best[amount] === Infinity ? -1 : best[amount];
}`,
    explanation: 'Dynamic programming: the best answer for a sum is one note plus the best answer for the rest. It takes O(amount × notes).',
    tests: [
      ['fewestNotes([1, 30, 40], 60)', 2],
      ['fewestNotes([20, 50], 110)', 4],
      ['fewestNotes([20, 50], 30)', -1],
      ['fewestNotes([10], 0)', 0],
    ],
  }),
  ts({
    id: 'ts-top-k', subject: 'Algorithms', title: 'Most common error codes', difficulty: 'easy', industry: 'Medtech', minutes: 12,
    prompt: 'Return the `k` most frequent error codes from a device log, most frequent first. For equal counts, use alphabetical order.',
    starter: `function topErrors(codes: string[], k: number): string[] {
  // your code
  return [];
}`,
    hints: ['Count with a `Map` first.', 'Sort by count, then by code.'],
    solution: `function topErrors(codes: string[], k: number): string[] {
  const counts = new Map<string, number>();
  for (const code of codes) counts.set(code, (counts.get(code) ?? 0) + 1);
  return [...counts]
    .sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1))
    .slice(0, k)
    .map(([code]) => code);
}`,
    explanation: 'Sorting the distinct codes is fine here. If there were millions of them and k were small, a heap of size k would do less work.',
    tests: [
      ["topErrors(['E1','E2','E1','E3','E2','E1'], 2)", ['E1', 'E2']],
      ["topErrors(['B','A'], 5)", ['A', 'B']],
      ["topErrors([], 3)", []],
    ],
  }),
  ts({
    id: 'ts-best-trade', subject: 'Algorithms', title: 'Best single buy and sell', difficulty: 'easy', industry: 'Fintech', minutes: 10,
    prompt: 'Given daily prices, return the largest profit from buying on one day and selling on a later day. Return 0 if no trade makes a profit. Use one pass.',
    starter: `function bestProfit(prices: number[]): number {
  // your code
  return 0;
}`,
    hints: ['If you sell today, which day should you have bought?', 'Remember the lowest price so far.'],
    solution: `function bestProfit(prices: number[]): number {
  let lowest = Infinity;
  let best = 0;
  for (const price of prices) {
    best = Math.max(best, price - lowest);
    lowest = Math.min(lowest, price);
  }
  return best;
}`,
    explanation: 'Subtracting the minimum of the whole list from the maximum is the usual mistake, because the low may come after the high.',
    tests: [
      ['bestProfit([7,1,5,3,6,4])', 5],
      ['bestProfit([9,7,4])', 0],
      ['bestProfit([5,9,1,2])', 4],
      ['bestProfit([])', 0],
    ],
  }),
  ts({
    id: 'ts-typed-pick', subject: 'Type system', title: 'A type-safe pick', difficulty: 'easy', industry: 'Medtech', minutes: 8,
    prompt: 'Write `pick(source, keys)` that returns a new object with only the given keys, for example to remove patient details before logging.\n\nWrong key names must be compile errors, and the result type must contain only the chosen keys. Skip keys that are missing at runtime.',
    starter: 'function pick(source: any, keys: any): any {\n  \n}',
    hints: ['Use two type parameters: one for the object and one for its keys.', '`K extends keyof T` and `Pick<T, K>` do the work.'],
    solution: `function pick<T extends object, K extends keyof T>(source: T, keys: readonly K[]): Pick<T, K> {
  const result = {} as Pick<T, K>;
  for (const key of keys) if (key in source) result[key] = source[key];
  return result;
}`,
    explanation: 'The compiler infers `K` as the exact names you pass, so the result type is precise. The usual mistake is `keys: (keyof T)[]`, which accepts the right names but loses which ones were chosen.',
    tests: [
      ["pick({ id: 7, name: 'Ana', ward: 'B' }, ['id', 'ward'])", {"id":7,"ward":"B"}],
      ["pick({ id: 7 }, [])", {}],
      ["pick({ id: 7 }, ['id', 'missing'])", {"id":7}],
    ],
  }),
  ts({
    id: 'ts-type-guard', subject: 'Type system', title: 'Trust nothing from the API', difficulty: 'medium', industry: 'Fintech', minutes: 10,
    prompt: 'A partner sends payments as `unknown` JSON. Write the type guard `isPayment(value)`. A payment has a non-empty string `id`, a finite number `amount` above 0, and a `currency` of `EUR`, `USD` or `GBP`.\n\nThen write `validPayments(value)`, which returns the valid items of an array, or an empty array for anything else.',
    starter: `interface Payment { id: string; amount: number; currency: 'EUR' | 'USD' | 'GBP' }

function isPayment(value: unknown): boolean {
  return false;
}

function validPayments(value: unknown): Payment[] {
  return [];
}`,
    hints: ['The return type `value is Payment` lets `filter` narrow the array.', '`typeof null` is `"object"`.'],
    solution: `interface Payment { id: string; amount: number; currency: 'EUR' | 'USD' | 'GBP' }
const CURRENCIES: readonly unknown[] = ['EUR', 'USD', 'GBP'];

function isPayment(value: unknown): value is Payment {
  if (typeof value !== 'object' || value === null) return false;
  const { id, amount, currency } = value as Record<string, unknown>;
  return typeof id === 'string' && id !== ''
    && typeof amount === 'number' && Number.isFinite(amount) && amount > 0
    && CURRENCIES.includes(currency);
}

function validPayments(value: unknown): Payment[] {
  return Array.isArray(value) ? value.filter(isPayment) : [];
}`,
    explanation: 'Types vanish at runtime, so `as Payment` checks nothing. A guard checks once at the edge, and the rest of the code can rely on the type. For large shapes, use a schema library instead of writing guards by hand.',
    tests: [
      ["isPayment({ id: 'p1', amount: 10, currency: 'EUR' })", true],
      ['isPayment(null)', false],
      ["isPayment({ id: 'p1', amount: NaN, currency: 'EUR' })", false],
      ["isPayment({ id: '', amount: 5, currency: 'EUR' })", false],
      ["validPayments([{ id: 'a', amount: 1, currency: 'USD' }, { id: 'b', amount: '1', currency: 'USD' }, 3]).map((p) => p.id)", ["a"]],
      ["validPayments('oops')", []],
    ],
  }),
  ts({
    id: 'ts-result-type', subject: 'Type system', title: 'Errors as values', difficulty: 'medium', industry: 'Insurance', minutes: 10,
    prompt: 'Define `Result<T>` as either `{ ok: true, value }` or `{ ok: false, error }`. Write `parseAge(text)`, which accepts whole numbers from 18 to 100, and `map(result, fn)`, which changes the value and passes errors through.\n\nErrors are `Not a number` and `Out of range`. Text such as `42abc`, `4.5` or an empty string is not a number.',
    starter: `type Result<T> = unknown;

function parseAge(text: string): Result<number> {
  
}

function map(result: any, fn: any): any {
  
}`,
    hints: ['Use a union of two object types with `ok` as the discriminant.', '`parseInt` accepts `42abc`. A regular expression does not.'],
    solution: `type Result<T> = { ok: true; value: T } | { ok: false; error: string };

function parseAge(text: string): Result<number> {
  if (!/^\\d+$/.test(text.trim())) return { ok: false, error: 'Not a number' };
  const value = Number(text);
  return value >= 18 && value <= 100 ? { ok: true, value } : { ok: false, error: 'Out of range' };
}

function map<T, U>(result: Result<T>, fn: (value: T) => U): Result<U> {
  return result.ok ? { ok: true, value: fn(result.value) } : result;
}`,
    explanation: 'The compiler does not let you read `value` before checking `ok`, so an expected failure cannot be forgotten. Keep exceptions for bugs and broken infrastructure.',
    tests: [
      ["parseAge('42')", {"ok":true,"value":42}],
      ["parseAge('42abc')", {"ok":false,"error":"Not a number"}],
      ["parseAge('')", {"ok":false,"error":"Not a number"}],
      ["parseAge('17')", {"ok":false,"error":"Out of range"}],
      ["map(parseAge('20'), (n) => n * 2)", {"ok":true,"value":40}],
      ["map(parseAge('x'), (n) => n * 2)", {"ok":false,"error":"Not a number"}],
    ],
  }),
  ts({
    id: 'ts-typed-events', subject: 'Type system', title: 'A typed event bus', difficulty: 'hard', industry: 'Booking', minutes: 10,
    prompt: 'Write the class `EventBus<Events>`, where `Events` maps names to payload types. `on(name, handler)` returns a function that unsubscribes, and `emit(name, payload)` calls the handlers in order.\n\nA handler that unsubscribes while an event is being sent must not make another handler miss it.',
    starter: `interface BookingEvents { booked: { id: number }; cancelled: { id: number; reason: string } }

class EventBus<Events> {
  
}`,
    hints: ['Give each method its own type parameter: `K extends keyof Events`.', 'Loop over a copy of the handlers.'],
    solution: `interface BookingEvents { booked: { id: number }; cancelled: { id: number; reason: string } }

class EventBus<Events> {
  private readonly handlers: { [K in keyof Events]?: Set<(payload: Events[K]) => void> } = {};

  on<K extends keyof Events>(name: K, handler: (payload: Events[K]) => void): () => void {
    const set = (this.handlers[name] ??= new Set());
    set.add(handler);
    return () => { set.delete(handler); };
  }

  emit<K extends keyof Events>(name: K, payload: Events[K]): void {
    for (const handler of [...(this.handlers[name] ?? [])]) handler(payload);
  }
}`,
    explanation: 'The type parameter ties the name to its payload, so `emit("booked", { reason: "x" })` does not compile. Returning the unsubscribe function is easier to use correctly than an `off` method that needs the same function reference.',
    tests: [
      ["(() => { const b = new EventBus(); const seen = []; b.on('booked', (e) => seen.push(e.id)); b.emit('booked', { id: 1 }); b.emit('cancelled', { id: 2, reason: 'x' }); return seen; })()", [1]],
      ["(() => { const b = new EventBus(); let n = 0; const off = b.on('booked', () => n++); b.emit('booked', { id: 1 }); off(); b.emit('booked', { id: 2 }); return n; })()", 1],
      ["(() => { const b = new EventBus(); const seen = []; const off = b.on('booked', () => { seen.push('a'); off(); }); b.on('booked', () => seen.push('b')); b.emit('booked', { id: 1 }); b.emit('booked', { id: 1 }); return seen; })()", ["a","b","b"]],
    ],
  }),
  ts({
    id: 'ts-memoize', subject: 'Async', title: 'Cache a slow lookup', difficulty: 'medium', industry: 'E-commerce', minutes: 10,
    prompt: 'Write `memoizeAsync(load)`, which returns a function that takes a string key. Several calls for the same key while it is loading must share one request, and later calls use the cached value.\n\nA failed load must not be cached.',
    starter: 'function memoizeAsync(load: any): any {\n  \n}',
    hints: ['Cache the promise, not the value.', 'Remove the entry when the promise rejects.'],
    solution: `function memoizeAsync<T>(load: (key: string) => Promise<T>): (key: string) => Promise<T> {
  const cache = new Map<string, Promise<T>>();
  return (key) => {
    const cached = cache.get(key);
    if (cached) return cached;
    const pending = load(key).catch((error: unknown) => {
      cache.delete(key);
      throw error;
    });
    cache.set(key, pending);
    return pending;
  };
}`,
    explanation: 'Caching the promise prevents a stampede, where many callers start the same request at once. Caching a rejected promise is the usual bug: one short outage then breaks that key until a restart.',
    tests: [
      ["(async () => { let n = 0; const f = memoizeAsync(async (k) => { n++; return k + '!'; }); const r = await Promise.all([f('a'), f('a')]); await f('a'); return [r, n]; })()", [["a!","a!"],1]],
      ["(async () => { let n = 0; const f = memoizeAsync(async () => { if (++n === 1) throw new Error('down'); return 'ok'; }); try { await f('a'); } catch {} return [await f('a'), n]; })()", ["ok",2]],
      ["(async () => { let n = 0; const f = memoizeAsync(async (k) => { n++; return k; }); await f('a'); await f('b'); return n; })()", 2],
    ],
  }),
  ts({
    id: 'ts-exhaustive', subject: 'Type system', title: 'Let the compiler find missing cases', difficulty: 'easy', industry: 'Insurance', minutes: 8,
    prompt: 'A claim is `submitted`, `approved` or `paid`. Write `label(status)` that returns `Waiting for review`, `Approved` and `Paid out`.\n\nAdding a new status later must cause a compile error. At runtime an unknown status throws `Unknown status: x`.',
    starter: `type Status = 'submitted' | 'approved' | 'paid';

function label(status: Status): string {
  
}`,
    hints: ['After every case is handled, the type of `status` is `never`.'],
    solution: `type Status = 'submitted' | 'approved' | 'paid';

function label(status: Status): string {
  switch (status) {
    case 'submitted': return 'Waiting for review';
    case 'approved': return 'Approved';
    case 'paid': return 'Paid out';
    default: {
      const missing: never = status;
      throw new Error(\`Unknown status: \${missing}\`);
    }
  }
}`,
    explanation: 'A new status is not assignable to `never`, so every switch that needs changing shows up at build time. A `default` that returns a generic label hides exactly that. `Record<Status, string>` is a good alternative for plain lookups.',
    tests: [
      ["['submitted', 'approved', 'paid'].map(label)", ["Waiting for review","Approved","Paid out"]],
      ["(() => { try { return label('lost'); } catch (e) { return e.message; } })()", "Unknown status: lost"],
    ],
  }),
];

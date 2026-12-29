/** Questions for the five-minute warm-up. Every answer is calculated, never typed in by hand. */
export const KINDS = {
  sequence: 'Patterns',
  maths: 'Mental maths',
  memory: 'Memory',
  code: 'Reading code',
  logic: 'Logic',
  focus: 'Focus',
} as const;
export type Kind = keyof typeof KINDS;

export interface Question {
  kind: Kind;
  text: string;
  code?: string;
  /** Shown for a few seconds, then hidden. */
  remember?: string;
  options?: string[];
  answer: string;
}
export interface WarmupResult { date: string; level: number; correct: number; total: number; byKind: Partial<Record<Kind, [correct: number, total: number]>> }

type Random = () => number;
const int = (r: Random, min: number, max: number) => min + Math.floor(r() * (max - min + 1));
const pick = <T>(r: Random, list: readonly T[]): T => list[int(r, 0, list.length - 1)];
function shuffle<T>(r: Random, list: readonly T[]): T[] {
  const copy = [...list];
  for (let i = copy.length - 1; i > 0; i--) {
    const j = int(r, 0, i);
    [copy[i], copy[j]] = [copy[j], copy[i]];
  }
  return copy;
}

const makers: Record<Kind, (r: Random, level: number) => Omit<Question, 'kind'>> = {
  sequence(r, level) {
    const start = int(r, 1, 9);
    const step = int(r, 2, 3 + level * 2);
    const rules: ((i: number, previous: number[]) => number)[] = [
      (i) => start + step * i,
      (i, p) => (i === 0 ? start : p[i - 1] * 2 + (level > 2 ? 1 : 0)),
      (i, p) => (i === 0 ? start : p[i - 1] + step + i - 1),
      (i, p) => (i < 2 ? start + i * step : p[i - 1] + p[i - 2]),
      (i, p) => (i === 0 ? start + 20 : p[i - 1] + (i % 2 ? step : -1)),
    ];
    const rule = rules[int(r, 0, Math.min(rules.length - 1, level + 1))];
    const values: number[] = [];
    for (let i = 0; i < 6; i++) values.push(rule(i, values));
    return { text: `What comes next? ${values.slice(0, 5).join(', ')}, …`, answer: String(values[5]) };
  },
  maths(r, level) {
    if (r() < 0.5) {
      const percent = pick(r, level < 3 ? [10, 20, 25, 50] : [5, 15, 30, 35, 75]);
      const base = int(r, 2, 6 + level * 4) * 20;
      return { text: `What is ${percent}% of ${base}?`, answer: String((percent * base) / 100) };
    }
    const a = int(r, 6, 10 + level * 8);
    const b = int(r, 3, 6 + level * 2);
    const c = int(r, 2, 20);
    return { text: `What is ${a} × ${b} − ${c}?`, answer: String(a * b - c) };
  },
  memory(r, level) {
    const digits = Array.from({ length: 3 + level }, () => int(r, 1, 9));
    const backwards = r() < 0.6;
    return {
      remember: digits.join(' '),
      text: backwards ? 'Type the digits in reverse order.' : 'Type the digits in the same order.',
      answer: (backwards ? [...digits].reverse() : digits).join(''),
    };
  },
  code(r, level) {
    const list = Array.from({ length: 4 + Math.min(level, 3) }, () => int(r, 1, 9));
    const n = int(r, 2, 4);
    const text = `var x = new[] { ${list.join(', ')} };`;
    const all = [
      { code: `${text}\nvar r = x.Where(v => v > ${n}).Count();`, value: list.filter((v) => v > n).length },
      { code: `${text}\nvar r = x.Skip(1).Take(${n}).Sum();`, value: list.slice(1, 1 + n).reduce((a, b) => a + b, 0) },
      { code: `var r = 0;\nfor (var i = 0; i < ${n + 3}; i++)\n    if (i % 2 == 0) r += i;`, value: Array.from({ length: n + 3 }, (_, i) => (i % 2 ? 0 : i)).reduce((a, b) => a + b, 0) },
      { code: `${text}\nvar r = x.Distinct().OrderDescending().First();`, value: Math.max(...list) },
      { code: `var r = ${n * 7 + 3} / ${n} + ${n * 7 + 3} % ${n};`, value: Math.floor((n * 7 + 3) / n) + ((n * 7 + 3) % n) },
      { code: `${text}\nvar r = x.Aggregate((a, b) => a > b ? a - b : b - a);`, value: list.reduce((a, b) => Math.abs(a - b)) },
      { code: `var r = (${n + 4} & ${n}) + (1 << ${n});`, value: ((n + 4) & n) + (1 << n) },
    ];
    const chosen = all[int(r, 0, Math.min(all.length - 1, level + 2))];
    return { text: 'What is `r`?', code: chosen.code, answer: String(chosen.value) };
  },
  logic(r, level) {
    const names = shuffle(r, ['API', 'Worker', 'Cache', 'Queue', 'Portal', 'Gateway']).slice(0, level < 3 ? 3 : 4);
    // names are fastest to slowest; each clue compares two neighbours
    const clues = names.slice(1).map((slow, i) =>
      r() < 0.5 ? `${names[i]} is faster than ${slow}.` : `${slow} is slower than ${names[i]}.`,
    );
    const place = pick(r, [0, 1, names.length - 1]);
    const ask = place === 0 ? 'the fastest' : place === 1 ? 'the second fastest' : 'the slowest';
    return { text: `${shuffle(r, clues).join(' ')} Which is ${ask}?`, options: shuffle(r, names), answer: names[place] };
  },
  focus(r, level) {
    const [target, other] = pick(r, [['b', 'd'], ['O', '0'], ['l', '1'], ['p', 'q'], ['{', '(']]);
    const count = int(r, 3, 6 + level);
    const row = shuffle(r, [...Array(count).fill(target), ...Array(12 + level * 4 - count).fill(other)]);
    const rows = row.join(' ').match(/.{1,24}/g) ?? [];
    return { text: `How many \`${target}\` are there?`, code: rows.map((x) => x.trim()).join('\n'), answer: String(count) };
  },
};

export function makeQuestion(kind: Kind, level: number, random: Random = Math.random): Question {
  return { kind, ...makers[kind](random, level) };
}

/** Moves up after a strong result and down after a weak one. Needs enough answers to judge. */
export function nextLevel(last: WarmupResult | undefined): number {
  if (!last) return 1;
  const share = last.total ? last.correct / last.total : 0;
  const change = last.total >= 6 && share >= 0.8 ? 1 : share < 0.5 ? -1 : 0;
  return Math.min(5, Math.max(1, last.level + change));
}

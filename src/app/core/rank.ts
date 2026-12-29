import type { NewsItem, TopicId } from '../../../shared/model';

/** Interest in the main topic counts most, then other topics it mentions, then freshness. New versions get a small lift. */
export function score(item: NewsItem, interest: Record<TopicId, number>, now: number): number {
  const [main, ...others] = item.topics.map((t) => interest[t] ?? 0);
  const hours = Math.max(0, now - Date.parse(item.published)) / 3_600_000;
  return main + Math.max(0, ...others) * 0.2 - Math.min(hours / 48, 4) + (item.kind === 'release' ? 0.5 : 0);
}

/** Highest score first, lowering repeats of a topic or source so that one subject cannot fill the page. */
export function pickTop(items: NewsItem[], interest: Record<TopicId, number>, count: number, now = Date.now()): NewsItem[] {
  const pool = items
    .filter((n) => interest[n.topics[0]] > 0)
    .map((item) => ({ item, score: score(item, interest, now) }));
  const picked: NewsItem[] = [];
  const used = new Map<string, number>();
  while (picked.length < count && pool.length) {
    const value = (e: (typeof pool)[number]) =>
      e.score - (used.get(e.item.topics[0]) ?? 0) * 1.1 - (used.get(e.item.source) ?? 0) * 0.7;
    let best = 0;
    for (let i = 1; i < pool.length; i++) if (value(pool[i]) > value(pool[best])) best = i;
    const [{ item }] = pool.splice(best, 1);
    picked.push(item);
    for (const k of [item.topics[0], item.source]) used.set(k, (used.get(k) ?? 0) + 1);
  }
  return picked;
}

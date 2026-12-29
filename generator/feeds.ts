import { createHash } from 'node:crypto';
import { XMLParser } from 'fast-xml-parser';
import type { NewsItem, StackVersion, TopicId } from '../shared/model.ts';
import { KEYWORDS, RELEASES, SOURCES, type ReleaseSource, type Source } from './sources.ts';

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@',
  parseTagValue: false,
  // Entities are decoded in plain(), which also avoids entity-expansion attacks.
  processEntities: false,
  isArray: (name) => ['item', 'entry', 'link'].includes(name),
});

const NAMED: Record<string, string> = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–',
  rsquo: '’', lsquo: '‘', rdquo: '”', ldquo: '“', copy: '©', reg: '®', trade: '™',
};
const decode = (text: string) =>
  text.replace(/&(#x[\da-f]+|#\d+|\w+);/gi, (whole, code: string) => {
    if (code[0] !== '#') return NAMED[code.toLowerCase()] ?? whole;
    const value = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : Number(code.slice(1));
    return value > 0 && value <= 0x10ffff ? String.fromCodePoint(value) : '';
  });

function textOf(node: unknown): string {
  if (node == null) return '';
  if (Array.isArray(node)) return textOf(node[0]);
  if (typeof node === 'object') return textOf((node as Record<string, unknown>)['#text']);
  return String(node);
}

export function plain(node: unknown): string {
  const html = decode(textOf(node)).replace(/<(script|style)[\s\S]*?<\/\1>/gi, ' ');
  return decode(decode(html.replace(/<[^>]+>/g, ' '))).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').replace(/\s*\[(…|\.\.\.)\]\s*$/, '').trim();
}

/** A short teaser only; the full text stays with the publisher. */
export function teaser(text: string, limit = 180): string {
  if (text.length <= limit) return text;
  const cut = text.slice(0, limit);
  return cut.slice(0, Math.max(cut.lastIndexOf(' '), 100)).replace(/[\s,.;:–—-]+$/, '') + '…';
}

interface Raw { title: string; url: string; summary: string; published: Date }

export function parseFeed(xml: string): Raw[] {
  const doc = parser.parse(xml);
  const nodes: Record<string, unknown>[] =
    doc.rss?.channel?.item ?? doc.feed?.entry ?? doc['rdf:RDF']?.item ?? [];
  return nodes.flatMap((node) => {
    const links = (node['link'] ?? []) as (string | Record<string, string>)[];
    const atom = links.find((l) => typeof l === 'object' && l['@href'] && (l['@rel'] ?? 'alternate') === 'alternate');
    const url = decode(typeof atom === 'object' ? atom['@href'] : textOf(links)).trim();
    const published = new Date(
      textOf(node['pubDate'] ?? node['published'] ?? node['dc:date'] ?? node['updated']).replace(/ Z$/, ' GMT'),
    );
    const title = plain(node['title']);
    if (!title || !/^https?:\/\//.test(url) || Number.isNaN(published.getTime())) return [];
    return [{ title, url, published, summary: plain(node['description'] ?? node['summary'] ?? node['content']) }];
  });
}

async function download(url: string): Promise<string> {
  for (let attempt = 1; ; attempt++) {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'Mozilla/5.0 (compatible; FeedReader/1.0)' },
        signal: AbortSignal.timeout(20_000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.text();
    } catch (error) {
      if (attempt === 2) throw error;
    }
  }
}

export const idOf = (url: string) => createHash('sha256').update(url).digest('hex').slice(0, 12);

export function topicsFor(base: TopicId[], text: string): TopicId[] {
  return [...new Set([...base, ...KEYWORDS.filter(([, re]) => re.test(text)).map(([id]) => id)])];
}

async function articles(source: Source, since: Date): Promise<NewsItem[]> {
  const latest = Date.now() + 3_600_000;
  return parseFeed(await download(source.url))
    .filter((raw) => raw.published >= since && raw.published.getTime() <= latest)
    .sort((a, b) => b.published.getTime() - a.published.getTime())
    .slice(0, source.max ?? 8)
    .map((raw) => {
      const isMeta = source.name === 'Hacker News'; // its summary is only links and scores
      const summary = isMeta ? '' : teaser(raw.summary);
      return {
        id: idOf(raw.url), title: raw.title, url: raw.url, source: source.name, summary,
        published: raw.published.toISOString(),
        topics: topicsFor(source.topics, `${raw.title} ${summary}`), kind: 'article' as const,
      };
    });
}

const UNSTABLE = /nightly|canary|alpha|beta|preview|[-.\d]rc|-next|-dev/i;

/** Skips tags for other packages in the same repository, such as `tool/v1.1.0`. */
export const PLAIN_VERSION = /^v?\d/;

async function releases(source: ReleaseSource, since: Date) {
  const xml = await download(`https://github.com/${source.repo}/${source.tags ? 'tags' : 'releases'}.atom`);
  const stable = parseFeed(xml)
    .map((raw) => ({ ...raw, tag: decodeURIComponent(raw.url.split('/tag/')[1] ?? raw.title) }))
    .filter((raw) => !UNSTABLE.test(raw.tag) && (source.match ?? PLAIN_VERSION).test(raw.tag))
    .map((raw) => ({ ...raw, version: raw.tag.replace(/^\D+(\d-)?/, '') || raw.tag }));
  const news = stable.filter((raw) => raw.published >= since).slice(0, 3).map((raw): NewsItem => ({
    id: idOf(raw.url), title: `${source.name} ${raw.version} released`, url: raw.url, source: 'GitHub releases',
    summary: '', published: raw.published.toISOString(), topics: [source.topic], kind: 'release',
  }));
  const newest = [...stable].sort((a, b) => b.version.localeCompare(a.version, 'en', { numeric: true }))[0];
  const stack: StackVersion | undefined = newest && {
    name: source.name, topic: source.topic, version: newest.version, published: newest.published.toISOString(), url: newest.url,
  };
  return { news, stack };
}

const BROAD: TopicId[] = ['tech', 'world', 'business', 'security', 'fintech', 'insurance', 'health', 'travel'];

/** Busy general feeds and quieter engineering feeds can look back a different amount of time. */
export async function collect(since: Date, sinceBroad: Date) {
  const failed: string[] = [];
  const news: NewsItem[] = [];
  const stack: StackVersion[] = [];
  await Promise.all([
    ...SOURCES.map(async (source) => {
      try {
        news.push(...(await articles(source, BROAD.includes(source.topics[0]) ? sinceBroad : since)));
      } catch (error) {
        failed.push(source.name);
        console.warn(`! ${source.name}: ${(error as Error).message}`);
      }
    }),
    ...RELEASES.map(async (source) => {
      try {
        const result = await releases(source, since);
        news.push(...result.news);
        if (result.stack) stack.push(result.stack);
      } catch (error) {
        failed.push(`${source.name} releases`);
        console.warn(`! ${source.name} releases: ${(error as Error).message}`);
      }
    }),
  ]);
  const order = RELEASES.map((r) => r.name);
  stack.sort((a, b) => order.indexOf(a.name) - order.indexOf(b.name));
  return { news, stack, failed: failed.sort(), total: SOURCES.length + RELEASES.length };
}

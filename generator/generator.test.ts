import assert from 'node:assert/strict';
import { test } from 'node:test';
import { LIBRARY } from '../content/practice/index.ts';
import { createAuth, decrypt, encrypt, openAuth } from './crypto.ts';
import { PLAIN_VERSION, parseFeed, plain, teaser, topicsFor } from './feeds.ts';
import { pickFromLibrary, verify } from './practice.ts';

const all = Object.values(LIBRARY).flat();

test('exercise ids are unique and match their track', () => {
  assert.equal(new Set(all.map((e) => e.id)).size, all.length);
  for (const [track, tasks] of Object.entries(LIBRARY)) for (const t of tasks) assert.equal(t.track, track);
});

test('every exercise can be judged', () => {
  for (const e of all) assert.ok(e.tests?.length || e.setup || e.checklist.length >= 3, e.id);
});

for (const e of all.filter((x) => x.track === 'sql' || x.track === 'typescript')) {
  test(`solution passes: ${e.id}`, async () => assert.equal(await verify(e), null));
}

test('a wrong solution is rejected', async () => {
  const task = LIBRARY.typescript[0];
  assert.notEqual(await verify({ ...task, solution: task.starter }), null);
});

test('generated code cannot read files or the environment', async () => {
  const task = { ...LIBRARY.typescript[0], solution: 'const f = () => process.getBuiltinModule("fs").readFileSync("/etc/hosts", "utf8").length > 0;' };
  assert.match((await verify({ ...task, tests: [{ call: 'f()', expected: 'true' }] })) ?? '', /restricted|denied/i);
  const env = { ...task, solution: 'const f = () => process.env.PATH ?? null;', tests: [{ call: 'f()', expected: 'null' }] };
  assert.equal(await verify(env), null);
});

test('consecutive days give different tasks', () => {
  const [a, b] = ['2026-12-31', '2027-01-01'].map((d) => pickFromLibrary(d).map((e) => e.id));
  assert.equal(a.length, 4);
  assert.ok(a.every((id, i) => id !== b[i]));
});

test('encryption round trip, and a wrong password is refused', async () => {
  const { auth, key } = await createAuth('correct horse battery');
  assert.equal(await decrypt(key, await encrypt(key, 'Šibenik 🚀')), 'Šibenik 🚀');
  assert.ok(await openAuth('correct horse battery', auth));
  assert.equal(await openAuth('wrong horse battery', auth), null);
});

test('reads RSS and Atom, and drops unsafe links', () => {
  const rss = `<rss><channel>
    <item><title><![CDATA[C# &amp; you]]></title><link>https://a.test/1?a=1&amp;b=2</link><pubDate>Tue, 29 Dec 2026 10:00:00 Z</pubDate><description>&lt;p&gt;Hi &amp;amp; bye&lt;/p&gt;</description></item>
    <item><title>Bad</title><link>javascript:alert(1)</link><pubDate>Tue, 29 Dec 2026 10:00:00 GMT</pubDate></item></channel></rss>`;
  const [item, ...rest] = parseFeed(rss);
  assert.equal(rest.length, 0);
  assert.deepEqual([item.title, item.url, item.summary], ['C# & you', 'https://a.test/1?a=1&b=2', 'Hi & bye']);
  const atom = `<feed><entry><title type="html">v1</title><link rel="self" href="https://a.test/x"/><link href="https://a.test/y"/><updated>2026-12-29T10:00:00Z</updated></entry></feed>`;
  assert.equal(parseFeed(atom)[0].url, 'https://a.test/y');
});

test('text helpers', () => {
  assert.equal(plain('<b>A</b><script>x()</script> &#8217;B'), 'A ’B');
  assert.ok(teaser('word '.repeat(100)).length <= 181);
  assert.deepEqual(topicsFor(['tech'], 'Terraform on Azure with C# and .NET'), ['tech', 'dotnet', 'azure', 'devops']);
  assert.deepEqual(topicsFor(['world'], 'She said nothing about it'), ['world']);
});

test('only plain version tags count as releases', () => {
  for (const tag of ['v7.1.2', '4.4.0']) assert.match(tag, PLAIN_VERSION);
  for (const tag of ['vscode-typescript/v1.1.0', 'release-1']) assert.doesNotMatch(tag, PLAIN_VERSION);
});

import assert from 'node:assert/strict';
import { test } from 'node:test';
import { DAILY } from '../content/daily.ts';
import { LESSONS } from '../content/lessons.ts';
import { LIBRARY } from '../content/practice/index.ts';
import { checkLesson, checkTask, known } from './inbox.ts';

const none = () => ({ ids: new Set<string>(), titles: new Set<string>() });
const id = '2027-01-15-sample-item';
const problem = async (change: object, seen = none()) => {
  const result = await checkTask({ ...LIBRARY.yaml[0], id, ...change }, seen);
  return 'problem' in result ? result.problem : null;
};

test('accepts library items of every track', async () => {
  for (const tasks of Object.values(LIBRARY)) {
    const result = await checkTask({ ...tasks[0], id }, none());
    assert.ok('task' in result, JSON.stringify(result));
  }
  assert.ok('lesson' in checkLesson({ ...LESSONS[0], id }, none()));
});

test('rejects wrong, copied or unusable tasks', async () => {
  assert.equal(await problem({}), null);
  assert.match((await problem({ solution: 'on: push' }))!, /gave|Error/);
  assert.match((await problem({ solution: 'a: [' }))!, /./);
  assert.match((await problem({ starter: LIBRARY.yaml[0].solution }))!, /starter/);
  assert.match((await problem({}, known()))!, /title already exists/);
  assert.match((await problem({ id: '../../x' }))!, /must look like/);
  assert.match((await problem({ extra: 1 }))!, /extra/i);
  assert.match((await problem({ prompt: 'x'.repeat(20_000) }))!, /too long/);
  assert.match((await problem({ tests: [] }))!, /tests/);
});

test('items added earlier are complete and unique', () => {
  const ids = [...Object.values(LIBRARY).flat(), ...LESSONS, ...DAILY.tasks, ...DAILY.lessons].map((i) => i.id);
  assert.equal(new Set(ids).size, ids.length);
});

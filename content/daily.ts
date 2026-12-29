import type { Exercise } from '../shared/model.ts';
import type { Lesson } from '../shared/skills.ts';
import data from './daily.json' with { type: 'json' };

/** Written by the daily task and added by generator/inbox.ts, which checks every item first. */
export const DAILY = data as { tasks: Exercise[]; lessons: Lesson[] };

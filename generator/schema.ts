import { z } from 'zod';
import { TRACKS, type Track } from '../shared/model.ts';
import { SKILLS, type SkillId } from '../shared/skills.ts';

const track = z.enum(Object.keys(TRACKS) as [Track, ...Track[]]);

export const TaskSchema = z.object({
  track,
  subject: z.string(),
  title: z.string(),
  difficulty: z.enum(['easy', 'medium', 'hard']),
  industry: z.string(),
  minutes: z.number().int(),
  prompt: z.string(),
  starter: z.string(),
  hints: z.array(z.string()),
  solution: z.string(),
  explanation: z.string(),
  checklist: z.array(z.string()),
  setup: z.string().describe('SQL track only, otherwise empty'),
  tests: z.array(z.object({ label: z.string().describe('What is checked, in plain English'), call: z.string(), expected: z.string() })).describe('TypeScript and YAML tracks only, otherwise empty'),
});

export const LessonSchema = z.object({
  skill: z.enum(Object.keys(SKILLS) as [SkillId, ...SkillId[]]),
  title: z.string(),
  why: z.string(),
  body: z.string(),
  code: z.string(),
  language: track,
  questions: z.array(
    z.object({ question: z.string(), options: z.array(z.string()), answer: z.number().int(), explanation: z.string() }),
  ),
});

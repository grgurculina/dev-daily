import type { Exercise } from './model.ts';

export const SKILLS = {
  algorithms: 'Algorithms',
  csharp: 'C# and .NET',
  linq: 'LINQ',
  efcore: 'EF Core',
  sql: 'SQL',
  typescript: 'TypeScript and Node',
  frontend: 'Angular',
  yaml: 'YAML pipelines',
  devops: 'Azure, Terraform and CI/CD',
  messaging: 'Messaging',
  ai: 'Applied AI',
  testing: 'Testing',
  design: 'Architecture',
  patterns: 'Design patterns',
} as const;
export type SkillId = keyof typeof SKILLS;

/** Rules are checked in order against the subject. */
const BY_SUBJECT: [RegExp, SkillId][] = [
  [/pattern/i, 'patterns'],
  [/linq/i, 'linq'],
  [/\bef\b|entity framework/i, 'efcore'],
  [/algorithm|data structure|strings/i, 'algorithms'],
  [/angular|rxjs|css|frontend/i, 'frontend'],
  [/terraform|ci\/cd|azure|docker|kubernetes|devops|pipeline/i, 'devops'],
  [/messag|queue|kafka|rabbit|service bus/i, 'messaging'],
  [/\b(ai|rag|llms?|agents?)\b/i, 'ai'],
  [/test|playwright/i, 'testing'],
  [/sql/i, 'sql'],
  [/node|typescript/i, 'typescript'],
  [/design|architecture/i, 'design'],
];
const BY_TRACK: Record<Exercise['track'], SkillId> = { csharp: 'csharp', sql: 'sql', typescript: 'typescript', yaml: 'yaml', engineering: 'design' };

export function skillOf(task: Pick<Exercise, 'track' | 'subject'>): SkillId {
  if (task.track === 'sql' || task.track === 'yaml') return task.track;
  return BY_SUBJECT.find(([re]) => re.test(task.subject))?.[1] ?? BY_TRACK[task.track];
}

export interface Lesson {
  id: string;
  skill: SkillId;
  title: string;
  /** Why it is worth learning now. */
  why: string;
  /** Paragraphs separated by blank lines; `backticks` mark code. */
  body: string;
  code: string;
  language: Exercise['track'];
  questions: { question: string; options: string[]; answer: number; explanation: string }[];
}

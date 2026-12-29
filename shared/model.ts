import type { Lesson } from './skills.ts';

/** Types and topic catalogue shared by the generator (Node) and the web app (Angular). */
export type TopicId =
  | 'dotnet' | 'angular' | 'typescript' | 'node' | 'sql' | 'azure' | 'devops' | 'messaging'
  | 'ai' | 'testing' | 'security' | 'architecture' | 'languages'
  | 'fintech' | 'insurance' | 'health' | 'travel'
  | 'tech' | 'world' | 'business';

export interface Topic {
  id: TopicId;
  label: string;
  group: 'My stack' | 'Engineering' | 'Industries' | 'General';
  /** Starting interest, 0 (hide) to 5 (show first). Editable in the app. */
  weight: number;
}

export const TOPICS: readonly Topic[] = [
  { id: 'dotnet', label: '.NET & C#', group: 'My stack', weight: 5 },
  { id: 'angular', label: 'Angular & frontend', group: 'My stack', weight: 4 },
  { id: 'typescript', label: 'TypeScript', group: 'My stack', weight: 4 },
  { id: 'node', label: 'Node.js', group: 'My stack', weight: 3 },
  { id: 'sql', label: 'SQL & databases', group: 'My stack', weight: 4 },
  { id: 'azure', label: 'Azure', group: 'My stack', weight: 4 },
  { id: 'devops', label: 'Terraform & CI/CD', group: 'My stack', weight: 4 },
  { id: 'ai', label: 'AI', group: 'Engineering', weight: 4 },
  { id: 'testing', label: 'Testing', group: 'Engineering', weight: 3 },
  { id: 'messaging', label: 'Queues & streaming', group: 'Engineering', weight: 3 },
  { id: 'architecture', label: 'Architecture', group: 'Engineering', weight: 3 },
  { id: 'security', label: 'Security', group: 'Engineering', weight: 3 },
  { id: 'languages', label: 'Other languages', group: 'Engineering', weight: 3 },
  { id: 'fintech', label: 'Fintech', group: 'Industries', weight: 2 },
  { id: 'insurance', label: 'Insurance', group: 'Industries', weight: 2 },
  { id: 'health', label: 'Medtech', group: 'Industries', weight: 2 },
  { id: 'travel', label: 'Booking & travel', group: 'Industries', weight: 2 },
  { id: 'tech', label: 'Tech industry', group: 'General', weight: 2 },
  { id: 'world', label: 'World', group: 'General', weight: 2 },
  { id: 'business', label: 'Business', group: 'General', weight: 1 },
];

export interface NewsItem {
  id: string;
  title: string;
  url: string;
  source: string;
  summary: string;
  /** ISO timestamp. */
  published: string;
  topics: TopicId[];
  kind: 'article' | 'release';
}

export interface StackVersion {
  name: string;
  topic: TopicId;
  version: string;
  published: string;
  url: string;
}

export type Track = 'csharp' | 'sql' | 'typescript' | 'yaml' | 'engineering';

export const TRACKS: Record<Track, string> = {
  csharp: 'C# & .NET',
  sql: 'SQL',
  typescript: 'TypeScript',
  yaml: 'YAML pipelines',
  engineering: 'Engineering',
};

export interface Exercise {
  id: string;
  track: Track;
  /** Short subject, e.g. "LINQ", "Angular", "Terraform". */
  subject: string;
  title: string;
  difficulty: 'easy' | 'medium' | 'hard';
  industry: string;
  minutes: number;
  /** Paragraphs separated by blank lines; `backticks` mark code. */
  prompt: string;
  starter: string;
  hints: string[];
  solution: string;
  explanation: string;
  /** What a good answer covers, for tasks that cannot be checked automatically. */
  checklist: string[];
  /** TypeScript and YAML tracks: expressions compared with JSON-encoded expected values. */
  tests?: { call: string; expected: string; /** Shown instead of the expression. */ label?: string }[];
  /** SQL track: schema and rows. The answer is compared with the solution's result. */
  setup?: string;
}

export interface Briefing {
  headline: string;
  points: { text: string; why: string }[];
}

export interface Day {
  date: string;
  generatedAt: string;
  news: NewsItem[];
  practice: Exercise[];
  practiceBy: 'library' | 'claude';
  briefing?: Briefing;
  /** Written by Claude for this day. */
  lesson?: Lesson;
  stack: StackVersion[];
  failedSources: string[];
}

/** Public, unencrypted. Contains nothing about the content. */
export interface Auth {
  salt: string;
  iterations: number;
  check: string;
}
export interface DayIndex {
  days: string[];
}
export const CHECK_TEXT = 'dev-daily';

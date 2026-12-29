import type { Exercise, Track } from '../../shared/model.ts';
import { CSHARP_TASKS } from './csharp.ts';
import { ENGINEERING_TASKS } from './engineering.ts';
import { SQL_TASKS } from './sql.ts';
import { TYPESCRIPT_TASKS } from './typescript.ts';

export const LIBRARY: Record<Track, Exercise[]> = {
  csharp: CSHARP_TASKS,
  sql: SQL_TASKS,
  typescript: TYPESCRIPT_TASKS,
  engineering: ENGINEERING_TASKS,
};

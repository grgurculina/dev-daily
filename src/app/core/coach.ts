import { Injectable, computed, effect, inject, signal, untracked } from '@angular/core';
import type { Exercise } from '../../../shared/model';
import { addDays, buildPlan, type PlanItem } from '../../../shared/plan';
import type { Lesson } from '../../../shared/skills';
import { Profile, localDate } from './profile';
import { Vault } from './vault';

export interface SessionItem extends PlanItem { title: string; detail: string; link: string[]; done: boolean }

/** Puts together the daily hour from the library, tasks written for the day and past results. */
@Injectable({ providedIn: 'root' })
export class Coach {
  private readonly vault = inject(Vault);
  private readonly profile = inject(Profile);
  private readonly library = signal<{ tasks: Exercise[]; lessons: Lesson[] } | undefined>(undefined);
  private readonly today = signal(localDate());

  readonly ready = computed(() => this.library() !== undefined);
  /** The library plus everything written for recent days, without duplicates. */
  readonly tasks = computed(() => {
    const all = new Map(this.library()?.tasks.map((t) => [t.id, t]));
    for (const day of this.vault.days()) for (const t of day.practice) if (!all.has(t.id)) all.set(t.id, t);
    return all;
  });
  readonly lessons = computed(() => {
    const all = new Map(this.library()?.lessons.map((l) => [l.id, l]));
    for (const { lesson } of this.vault.days()) if (lesson) all.set(lesson.id, lesson);
    return all;
  });

  readonly session = computed<SessionItem[]>(() => {
    const plan = this.profile.plan();
    if (!this.ready() || plan?.date !== this.today()) return [];
    const done = this.profile.done();
    return plan.items.flatMap((item): SessionItem[] => {
      if (item.kind === 'warmup') {
        const finished = this.profile.warmups().some((w) => w.date === plan.date);
        return [{ ...item, title: 'Warm-up test', detail: 'Memory, logic, maths and code', link: ['/practice/warmup'], done: finished }];
      }
      const finished = done[item.id] === plan.date;
      if (item.kind === 'lesson') {
        const lesson = this.lessons().get(item.id);
        return lesson ? [{ ...item, title: lesson.title, detail: 'Lesson and quiz', link: ['/practice/lesson', item.id], done: finished }] : [];
      }
      const task = this.tasks().get(item.id);
      return task ? [{ ...item, title: task.title, detail: `${task.subject}, ${task.industry}`, link: ['/practice', item.id], done: finished }] : [];
    });
  });
  readonly minutesLeft = computed(() => this.session().filter((i) => !i.done).reduce((sum, i) => sum + i.minutes, 0));
  readonly dueCount = computed(() => [...this.profile.reviews().values()].filter((r) => r.due <= this.today()).length);

  constructor() {
    void Promise.all([import('../../../content/practice/index'), import('../../../content/lessons'), import('../../../content/daily')]).then(([practice, lessons, daily]) =>
      this.library.set({ tasks: [...Object.values(practice.LIBRARY).flat(), ...daily.DAILY.tasks], lessons: [...lessons.LESSONS, ...daily.DAILY.lessons] }),
    );
    document.addEventListener('visibilitychange', () => this.today.set(localDate()));
    // Make one plan a day and keep it, so that finishing a task does not change the rest.
    effect(() => {
      const date = this.today();
      if (!this.ready() || this.vault.state() !== 'open' || this.profile.plan()?.date === date) return;
      untracked(() => this.makePlan(date));
    });
  }

  task(id: string): Exercise | undefined {
    return this.tasks().get(id);
  }
  /** The next unfinished step, other than the one that is open. */
  next(id: string): SessionItem | undefined {
    return this.session().find((i) => !i.done && i.id !== id);
  }

  private makePlan(date: string): void {
    // Ids written for a day start with its date. New ones stay first choice for a few days.
    const written = [...this.tasks().keys(), ...this.lessons().keys()].filter((id) => /^\d{4}-/.test(id) && id.slice(0, 10) > addDays(date, -4));
    this.profile.setPlan(
      buildPlan({ date, tasks: [...this.tasks().values()], lessons: [...this.lessons().values()], log: this.profile.log(), fresh: new Set(written) }),
    );
  }
}

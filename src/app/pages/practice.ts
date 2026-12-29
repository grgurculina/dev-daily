import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { SKILLS, skillOf, type SkillId } from '../../../shared/skills';
import { Coach } from '../core/coach';
import { Profile } from '../core/profile';
import { SessionList } from '../ui/session-list';
import { TaskList } from '../ui/task-list';

@Component({
  selector: 'app-practice',
  imports: [FormsModule, RouterLink, SessionList, TaskList],
  template: `
    <div class="page-head">
      <h1>Practice</h1>
      <p class="note">{{ profile.streak() === 1 ? '1 day' : profile.streak() + ' days' }} in a row</p>
    </div>
    <div class="front">
      <section aria-labelledby="hour">
        <h2 id="hour" class="rule">Today’s hour</h2>
        <app-session-list />
      </section>
      <aside>
        <section aria-labelledby="progress">
          <h2 id="progress" class="rule">Your skills</h2>
          @if (weakest(); as w) { <p class="focus-on">Work on <strong>{{ w.label }}</strong> next. Your plan already includes more of it.</p> }
          <ul class="skills">
            @for (s of skills(); track s.id) {
              <li>
                <span>{{ s.label }}</span>
                @if (s.score === null) { <span class="note">Not tried yet</span> }
                @else { <span>{{ s.score }}</span><meter min="0" max="100" [value]="s.score" [attr.aria-label]="s.label + ' score'"></meter> }
              </li>
            }
          </ul>
          <p class="note">Scores from 0 to 100 come from your own ratings and quizzes. Recent results count most.</p>
          @if (coach.dueCount()) { <p>{{ coach.dueCount() === 1 ? '1 item is' : coach.dueCount() + ' items are' }} due for review. They come first in your next plans.</p> }
        </section>
        @if (warmups().length) {
          <section aria-labelledby="warmups">
            <h2 id="warmups" class="rule">Warm-ups</h2>
            <table class="versions">
              <thead class="sr-only"><tr><th>Date</th><th>Score</th><th>Level</th></tr></thead>
              <tbody>@for (w of warmups(); track w.date) { <tr><th scope="row">{{ w.date }}</th><td>{{ w.correct }} of {{ w.total }}</td><td>Level {{ w.level }}</td></tr> }</tbody>
            </table>
          </section>
        }
      </aside>
    </div>

    <h2 class="rule library">All tasks and lessons</h2>
    <div class="filters">
      <label>Skill
        <select [(ngModel)]="skill"><option value="">All</option>@for (s of options; track s[0]) { <option [value]="s[0]">{{ s[1] }}</option> }</select>
      </label>
      <label class="check"><input type="checkbox" [(ngModel)]="openOnly" /> Not done yet</label>
    </div>
    @if (lessons().length) {
      <h3>Lessons</h3>
      <ul class="tasks">
        @for (l of lessons(); track l.id) {
          <li><a [routerLink]="['/practice/lesson', l.id]" [class.done]="profile.done()[l.id]"><span class="tick" aria-hidden="true"></span>
            <span><strong>{{ l.title.replaceAll('\`', '') }}</strong><small>{{ labels[l.skill] }}, 10 min</small></span></a></li>
        }
      </ul>
    }
    @if (tasks().length) { <h3>Tasks</h3><app-task-list [tasks]="tasks()" /> }
    @if (!lessons().length && !tasks().length) { <p>{{ coach.ready() ? 'Nothing matches.' : 'Loading…' }}</p> }
  `,
})
export class PracticePage {
  protected readonly coach = inject(Coach);
  protected readonly profile = inject(Profile);
  protected readonly labels = SKILLS;
  protected readonly options = Object.entries(SKILLS) as [SkillId, string][];
  protected readonly skill = signal<SkillId | ''>('');
  protected readonly openOnly = signal(false);

  protected readonly skills = computed(() => {
    const scores = this.profile.skills();
    return this.options
      .map(([id, label]) => ({ id, label, score: scores[id] }))
      .sort((a, b) => (a.score ?? 101) - (b.score ?? 101));
  });
  protected readonly weakest = computed(() => this.skills().find((s) => s.score !== null && s.score < 70));
  protected readonly warmups = computed(() => this.profile.warmups().slice(-5).reverse());
  protected readonly lessons = computed(() => [...this.coach.lessons().values()].filter((l) => this.matches(l.id, l.skill)));
  protected readonly tasks = computed(() => [...this.coach.tasks().values()].filter((t) => this.matches(t.id, skillOf(t))));

  private matches(id: string, skill: SkillId): boolean {
    return (!this.skill() || skill === this.skill()) && (!this.openOnly() || !this.profile.done()[id]);
  }
}

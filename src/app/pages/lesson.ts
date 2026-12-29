import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { TopicId } from '../../../shared/model';
import type { Rating } from '../../../shared/plan';
import { SKILLS, type SkillId } from '../../../shared/skills';
import { Coach } from '../core/coach';
import { Profile } from '../core/profile';
import { Vault } from '../core/vault';
import { CodeEditor } from '../ui/code-editor';
import { RateIt } from '../ui/rate-it';
import { RichText } from '../ui/rich-text';
import { Story } from '../ui/story';

const TOPIC: Record<SkillId, TopicId> = {
  algorithms: 'dotnet', csharp: 'dotnet', linq: 'dotnet', efcore: 'dotnet', sql: 'sql', typescript: 'typescript', frontend: 'angular',
  devops: 'devops', messaging: 'messaging', ai: 'ai', testing: 'testing', design: 'architecture', patterns: 'architecture', yaml: 'devops',
};

@Component({
  selector: 'app-lesson',
  imports: [RouterLink, CodeEditor, RateIt, RichText, Story],
  template: `
    @if (lesson(); as l) {
      <div class="page-head">
        <p class="note"><a routerLink="/practice">Practice</a></p>
        <h1><app-rich-text [text]="l.title" /></h1>
        <p class="note">{{ skills[l.skill] }}, about 10 minutes</p>
      </div>
      <article class="lesson">
        <p class="why">{{ l.why }}</p>
        <app-rich-text [text]="l.body" />
        <app-code-editor [value]="l.code" [track]="l.language" [subject]="subject()" label="Example" [readonly]="true" />

        <h2 class="rule">Check yourself</h2>
        @for (q of l.questions; track $index; let i = $index) {
          <fieldset class="quiz">
            <legend><app-rich-text [text]="q.question" /></legend>
            @for (option of q.options; track $index; let o = $index) {
              <label class="check" [class.right]="answered(i) && o === q.answer" [class.wrong]="answers()[i] === o && o !== q.answer">
                <input type="radio" [name]="'q' + i" [checked]="answers()[i] === o" [disabled]="answered(i)" (change)="answer(i, o)" />
                <app-rich-text [text]="option" />
              </label>
            }
            <div role="status">
              @if (answered(i)) {
                <p class="verdict" [class.bad]="answers()[i] !== q.answer">{{ answers()[i] === q.answer ? 'Correct.' : 'Not quite.' }}</p>
                <app-rich-text [text]="q.explanation" />
              }
            </div>
          </fieldset>
        }
        @if (finished()) { <app-rate-it [id]="l.id" [skill]="l.skill" /> }

        @if (related().length) {
          <h2 class="rule">In the news</h2>
          <div>@for (item of related(); track item.id) { <app-story [item]="item" size="brief" /> }</div>
        }
      </article>
    } @else if (!coach.ready() || vault.loadingOlder()) { <p role="status">Loading…</p> }
    @else { <h1>Lesson not found</h1><p><a routerLink="/practice">Back to practice</a></p> }
  `,
})
export class LessonPage {
  readonly id = input.required<string>();
  protected readonly coach = inject(Coach);
  protected readonly vault = inject(Vault);
  private readonly profile = inject(Profile);
  protected readonly skills = SKILLS;
  protected readonly lesson = computed(() => this.coach.lessons().get(this.id()));
  protected readonly subject = computed(() => (/^(terraform|resource)\b/m.test(this.lesson()?.code ?? '') ? 'Terraform' : this.lesson()?.language === 'yaml' || this.lesson()?.skill === 'devops' ? 'CI/CD' : ''));
  protected readonly answers = linkedSignal<string, Record<number, number>>({ source: this.id, computation: () => ({}) });
  protected readonly finished = computed(() => Object.keys(this.answers()).length === this.lesson()?.questions.length || Boolean(this.profile.ratedToday(this.id())));
  protected readonly related = computed(() => {
    const topic = TOPIC[this.lesson()?.skill ?? 'csharp'];
    return this.vault.news().filter((n) => n.topics[0] === topic && n.kind === 'article').slice(0, 3);
  });

  protected answered(question: number): boolean {
    return this.answers()[question] !== undefined;
  }
  protected answer(question: number, option: number): void {
    this.answers.update((a) => ({ ...a, [question]: option }));
    const lesson = this.lesson();
    if (!lesson || Object.keys(this.answers()).length < lesson.questions.length || this.profile.ratedToday(lesson.id)) return;
    const right = lesson.questions.filter((q, i) => this.answers()[i] === q.answer).length;
    this.profile.rate(lesson.id, lesson.skill, (['missed', 'hard', 'fine', 'easy'] as Rating[])[right]);
  }
}

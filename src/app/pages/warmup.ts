import { Component, ElementRef, OnDestroy, computed, inject, signal, viewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { KINDS, makeQuestion, nextLevel, type Kind, type Question, type WarmupResult } from '../../../shared/warmup';
import { Coach } from '../core/coach';
import { Profile, localDate } from '../core/profile';
import { RichText } from '../ui/rich-text';

const SECONDS = 300;

@Component({
  selector: 'app-warmup',
  imports: [FormsModule, RouterLink, RichText],
  template: `
    <div class="page-head">
      <p class="note"><a routerLink="/practice">Practice</a></p>
      <h1>Warm-up test</h1>
    </div>
    <section class="warmup">
      @switch (stage()) {
        @case ('intro') {
          <p>Answer as many questions as you can in five minutes: patterns, mental maths, memory, reading code, logic and focus. Accuracy counts more than speed.</p>
          <p class="note">You are on level {{ level }} of 5. It goes up when you get at least 80% right.</p>
          <button type="button" class="primary" (click)="start()">Start</button>
        }
        @case ('running') {
          @let q = question()!;
          <div class="clock"><span>{{ kinds[q.kind] }}</span><span role="timer">{{ clock() }}</span></div>
          <progress [max]="total" [value]="left()" aria-label="Time left"></progress>
          @if (showing()) {
            <p>Remember these digits.</p>
            <p class="digits">{{ q.remember }}</p>
          } @else {
            <app-rich-text [text]="q.text" />
            @if (q.code) { <pre>{{ q.code }}</pre> }
            @if (q.options) {
              <div class="buttons">@for (o of q.options; track o) { <button type="button" [disabled]="feedback() !== null" (click)="submit(o)">{{ o }}</button> }</div>
            } @else {
              <form (ngSubmit)="submit(typed())">
                <label for="answer" class="sr-only">Your answer</label>
                <input #box id="answer" name="answer" type="text" inputmode="numeric" autocomplete="off" [(ngModel)]="typed" [readonly]="feedback() !== null" />
                <button class="primary" [disabled]="!typed().trim() || feedback() !== null">Answer</button>
              </form>
            }
          }
          <p class="verdict" role="status" [class.bad]="feedback() === false">{{ feedback() === null ? '' : feedback() ? 'Correct' : 'The answer was ' + q.answer }}</p>
          <button type="button" class="link" (click)="finish()">Finish early</button>
        }
        @case ('done') {
          @if (result(); as r) {
            <p class="score">{{ r.correct }} of {{ r.total }} right</p>
            @if (r.total) {
              <table class="versions">
                <thead class="sr-only"><tr><th>Type</th><th>Right</th></tr></thead>
                <tbody>@for (row of rows(); track row.label) { <tr><th scope="row">{{ row.label }}</th><td>{{ row.right }} of {{ row.total }}</td></tr> }</tbody>
              </table>
              <p>{{ advice() }}</p>
            } @else { <p>No answers, so nothing was saved.</p> }
            <div class="buttons">
              @if (r.total && coach.next('warmup'); as next) { <a class="button primary" [routerLink]="next.link">Next: {{ next.title }}</a> }
              <button type="button" (click)="start()">Try again</button>
            </div>
          }
        }
      }
    </section>
  `,
})
export class WarmupPage implements OnDestroy {
  private readonly profile = inject(Profile);
  protected readonly coach = inject(Coach);
  protected readonly kinds = KINDS;
  protected readonly total = SECONDS;
  /** Set by the last warm-up before today, so trying again does not change it. */
  protected readonly level = nextLevel(this.profile.warmups().filter((w) => w.date < localDate()).at(-1));

  protected readonly stage = signal<'intro' | 'running' | 'done'>('intro');
  protected readonly question = signal<Question | null>(null);
  protected readonly showing = signal(false);
  protected readonly typed = signal('');
  protected readonly feedback = signal<boolean | null>(null);
  protected readonly left = signal(SECONDS);
  protected readonly result = signal<WarmupResult | null>(null);
  protected readonly clock = computed(() => `${Math.floor(this.left() / 60)}:${String(this.left() % 60).padStart(2, '0')}`);
  protected readonly rows = computed(() =>
    Object.entries(this.result()?.byKind ?? {}).map(([kind, [right, total]]) => ({ label: KINDS[kind as Kind], right, total })),
  );
  protected readonly advice = computed(() => {
    const weakest = [...this.rows()].sort((a, b) => a.right / a.total - b.right / b.total)[0];
    if (!weakest || weakest.right === weakest.total) return 'No mistakes. Try to be a little faster tomorrow.';
    return `Weakest today: ${weakest.label.toLowerCase()}. Take a little more time on those tomorrow.`;
  });

  private readonly box = viewChild<ElementRef<HTMLInputElement>>('box');
  private ticker?: ReturnType<typeof setInterval>;
  private pause?: ReturnType<typeof setTimeout>;
  private count = 0;
  private byKind: WarmupResult['byKind'] = {};

  ngOnDestroy(): void {
    this.stop();
  }

  protected start(): void {
    this.stop();
    this.count = 0;
    this.byKind = {};
    this.left.set(SECONDS);
    this.stage.set('running');
    const end = Date.now() + SECONDS * 1000;
    this.ticker = setInterval(() => {
      this.left.set(Math.max(0, Math.ceil((end - Date.now()) / 1000)));
      if (this.left() === 0) this.finish();
    }, 250);
    this.ask();
  }

  protected submit(answer: string): void {
    const q = this.question();
    if (!q || this.feedback() !== null || !answer.trim()) return;
    const clean = (s: string) => s.replace(/[\s,]/g, '').replace('−', '-').toLowerCase();
    const right = clean(answer) === clean(q.answer);
    const [correct, total] = this.byKind[q.kind] ?? [0, 0];
    this.byKind = { ...this.byKind, [q.kind]: [correct + (right ? 1 : 0), total + 1] };
    this.feedback.set(right);
    this.pause = setTimeout(() => this.ask(), right ? 500 : 1800);
  }

  protected finish(): void {
    this.stop();
    const scores = Object.values(this.byKind);
    const result: WarmupResult = {
      date: localDate(), level: this.level, byKind: this.byKind,
      correct: scores.reduce((sum, [c]) => sum + c, 0), total: scores.reduce((sum, [, t]) => sum + t, 0),
    };
    this.result.set(result);
    if (result.total) this.profile.addWarmup(result);
    this.stage.set('done');
  }

  private ask(): void {
    const order = Object.keys(KINDS) as Kind[];
    const question = makeQuestion(order[this.count++ % order.length], this.level);
    this.question.set(question);
    this.typed.set('');
    this.feedback.set(null);
    this.showing.set(Boolean(question.remember));
    if (question.remember) {
      this.pause = setTimeout(() => {
        this.showing.set(false);
        this.focusBox();
      }, 1500 + this.level * 500);
    } else this.focusBox();
  }
  private focusBox(): void {
    setTimeout(() => this.box()?.nativeElement.focus());
  }
  private stop(): void {
    clearInterval(this.ticker);
    clearTimeout(this.pause);
  }
}

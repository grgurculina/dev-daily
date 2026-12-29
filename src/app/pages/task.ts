import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Table } from '../../../shared/check';
import { skillOf } from '../../../shared/skills';
import { Coach } from '../core/coach';
import { Profile } from '../core/profile';
import { runAnswer, type RunResult } from '../core/runner';
import { Vault } from '../core/vault';
import { CodeEditor } from '../ui/code-editor';
import { RateIt } from '../ui/rate-it';
import { RichText } from '../ui/rich-text';

@Component({
  selector: 'app-task',
  imports: [RouterLink, CodeEditor, RateIt, RichText],
  template: `
    @if (task(); as t) {
      <div class="page-head">
        <p class="note"><a routerLink="/practice">Practice</a></p>
        <h1>{{ t.title }}</h1>
        <p class="note">{{ t.subject }}, {{ t.industry }}, {{ t.difficulty }}, about {{ t.minutes }} minutes</p>
      </div>
      <div class="task">
        <section class="brief" aria-label="Task">
          <app-rich-text [text]="t.prompt" />
          @if (t.setup) {
            <details open><summary>Tables</summary><app-code-editor [value]="t.setup" track="sql" label="Table setup" [readonly]="true" /></details>
          }
          @if (t.hints.length) {
            <h2>Hints</h2>
            @if (hints()) { <ol>@for (hint of t.hints.slice(0, hints()); track $index) { <li><app-rich-text [text]="hint" /></li> }</ol> }
            @if (hints() < t.hints.length) {
              <button type="button" (click)="hints.set(hints() + 1)">{{ hints() ? 'Show another hint' : 'Show a hint' }}</button>
            }
          }
        </section>

        <section class="work" aria-label="Your answer">
          <app-code-editor [value]="answer()" [track]="t.track" label="Your answer" [prose]="prose()" [subject]="t.subject" [setup]="t.setup ?? ''" (edited)="edit($event)" />
          <div class="buttons">
            @if (canRun()) { <button type="button" class="primary" [disabled]="running()" (click)="run()">{{ running() ? 'Checking…' : 'Check answer' }}</button> }
            <button type="button" (click)="reveal()" [attr.aria-expanded]="revealed()">{{ revealed() ? 'Hide solution' : 'Show solution' }}</button>
            <button type="button" (click)="reset()">Start over</button>
          </div>
          @if (!prose()) { <p class="note">Suggestions appear as you type. Press Tab to accept one, or Escape then Tab to leave the editor.</p> }
          @if (t.track === 'typescript') { <p class="note">Checks run the code. They do not report type errors.</p> }

          @if (t.track === 'yaml') { <p class="note">Checks read the structure of your file. They do not run the pipeline.</p> }

          <div role="status">
            @if (result(); as r) {
              @if (r.kind === 'error') { <p class="verdict bad">{{ r.message }}</p> }
              @else { <p class="verdict" [class.bad]="!r.ok">{{ r.ok ? 'Correct.' : 'Not right yet.' }}</p> }
            }
          </div>
          @if (result(); as r) {
            @if (r.kind === 'tests') {
              <ul class="tests">
                @for (test of r.tests; track $index) {
                  <li [class.bad]="!test.ok">@if (test.label) { <app-rich-text [text]="test.label" /> } @else { <code>{{ test.call }}</code> }
                    <span>{{ test.ok ? 'Passed' : test.label ? 'Missing or different' : 'Expected ' + test.expected + ', got ' + test.actual }}</span></li>
                }
              </ul>
            }
            @if (r.kind === 'sql') {
              <div class="tables">
                @for (side of sides(r); track side.title) {
                  <div class="scroll" tabindex="0" role="region" [attr.aria-label]="side.title">
                    <table>
                      <caption>{{ side.title }}</caption>
                      <thead><tr>@for (c of side.table.columns; track $index) { <th>{{ c }}</th> }</tr></thead>
                      <tbody>
                        @for (row of side.table.values; track $index) { <tr>@for (v of row; track $index) { <td>{{ v ?? 'NULL' }}</td> }</tr> }
                        @empty { <tr><td>No rows</td></tr> }
                      </tbody>
                    </table>
                  </div>
                }
              </div>
            }
          }

          @if (revealed()) {
            <h2>Solution</h2>
            <app-code-editor [value]="t.solution" [track]="t.track" label="Solution" [readonly]="true" [prose]="prose()" [subject]="t.subject" />
            <app-rich-text [text]="t.explanation" />
          }
          @if (t.checklist.length) {
            <h2>Check your answer</h2>
            <ul class="checklist">@for (point of t.checklist; track $index) { <li><label class="check"><input type="checkbox" /> <app-rich-text [text]="point" /></label></li> }</ul>
          }
          @if (!canRun() || solved() || revealed() || profile.ratedToday(t.id)) {
            <app-rate-it [id]="t.id" [skill]="skill()" />
          }
        </section>
      </div>
    } @else if (vault.loadingOlder() || !coach.ready()) {
      <p role="status">Loading…</p>
    } @else {
      <h1>Task not found</h1>
      <p><a routerLink="/practice">See all tasks</a></p>
    }
  `,
})
export class TaskPage {
  readonly id = input.required<string>();
  protected readonly vault = inject(Vault);
  protected readonly coach = inject(Coach);
  protected readonly profile = inject(Profile);

  protected readonly task = computed(() => this.coach.task(this.id()));
  protected readonly skill = computed(() => skillOf(this.task()!));
  protected readonly canRun = computed(() => Boolean(this.task()?.setup || this.task()?.tests?.length));
  /** Design answers start with headings such as "Data:", not code. */
  protected readonly prose = computed(() => /^[A-Z][^\n{(]*:\n/.test(this.task()?.starter ?? ''));
  protected readonly answer = computed(() => this.profile.draft(this.id()) ?? this.task()?.starter ?? '');
  protected readonly hints = linkedSignal({ source: this.id, computation: () => 0 });
  protected readonly revealed = linkedSignal({ source: this.id, computation: () => false });
  protected readonly solved = linkedSignal({ source: this.id, computation: () => false });
  private readonly helped = linkedSignal({ source: this.id, computation: () => false });
  protected readonly result = linkedSignal<string, RunResult | null>({ source: this.id, computation: () => null });
  protected readonly running = signal(false);

  protected reveal(): void {
    if (!this.solved()) this.helped.set(true);
    this.revealed.set(!this.revealed());
  }
  protected edit(text: string): void {
    this.profile.setDraft(this.id(), text);
  }
  protected reset(): void {
    if (this.answer() !== this.task()?.starter && !confirm('Discard your answer and start over?')) return;
    this.profile.setDraft(this.id(), undefined);
    this.result.set(null);
  }
  protected async run(): Promise<void> {
    const task = this.task();
    if (!task) return;
    this.running.set(true);
    const result = await runAnswer(task, this.answer());
    this.running.set(false);
    if (this.id() !== task.id) return;
    this.result.set(result);
    if (result.kind === 'error' || !result.ok || this.solved()) return;
    this.solved.set(true);
    // A first guess that the rating buttons can change.
    if (!this.profile.ratedToday(task.id)) this.profile.rate(task.id, this.skill(), this.helped() || this.hints() ? 'hard' : 'fine');
  }
  protected sides(r: { expected: Table; actual: Table }) {
    return [{ title: 'Your result', table: r.actual }, { title: 'Expected', table: r.expected }];
  }
}

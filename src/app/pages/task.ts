import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Table } from '../../../shared/check';
import { Profile } from '../core/profile';
import { runAnswer, type RunResult } from '../core/runner';
import { Vault } from '../core/vault';
import { CodeEditor } from '../ui/code-editor';
import { RichText } from '../ui/rich-text';

@Component({
  selector: 'app-task',
  imports: [RouterLink, CodeEditor, RichText],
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
          <app-code-editor [value]="answer()" [track]="t.track" label="Your answer" [prose]="prose()" (edited)="edit($event)" />
          <div class="buttons">
            @if (canRun()) { <button type="button" class="primary" [disabled]="running()" (click)="run()">{{ running() ? 'Checking…' : 'Check answer' }}</button> }
            <button type="button" (click)="revealed.set(!revealed())" [attr.aria-expanded]="revealed()">{{ revealed() ? 'Hide solution' : 'Show solution' }}</button>
            <button type="button" (click)="reset()">Start over</button>
          </div>
          @if (t.track === 'typescript') { <p class="note">Checks run the code. They do not report type errors.</p> }

          <div role="status">
            @if (result(); as r) {
              @if (r.kind === 'error') { <p class="verdict bad">{{ r.message }}</p> }
              @else { <p class="verdict" [class.bad]="!r.ok">{{ r.ok ? 'Correct. Task finished.' : 'Not right yet.' }}</p> }
            }
          </div>
          @if (result(); as r) {
            @if (r.kind === 'tests') {
              <ul class="tests">
                @for (test of r.tests; track $index) {
                  <li [class.bad]="!test.ok"><code>{{ test.call }}</code>
                    <span>{{ test.ok ? 'Passed' : 'Expected ' + test.expected + ', got ' + test.actual }}</span></li>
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
            <app-code-editor [value]="t.solution" [track]="t.track" label="Solution" [readonly]="true" [prose]="prose()" />
            <app-rich-text [text]="t.explanation" />
          }
          @if (t.checklist.length) {
            <h2>Check your answer</h2>
            <ul class="checklist">@for (point of t.checklist; track $index) { <li><label class="check"><input type="checkbox" /> <app-rich-text [text]="point" /></label></li> }</ul>
          }
          @if (!canRun() || isDone()) {
            <button type="button" [class.primary]="!isDone()" (click)="profile.setDone(t.id, !isDone())">{{ isDone() ? 'Mark as not done' : 'Mark as done' }}</button>
          }
        </section>
      </div>
    } @else if (vault.loadingOlder()) {
      <p role="status">Loading…</p>
    } @else {
      <h1>Task not found</h1>
      <p>It may be older than the 60 days kept here. <a routerLink="/practice">See all tasks</a></p>
    }
  `,
})
export class TaskPage {
  readonly id = input.required<string>();
  protected readonly vault = inject(Vault);
  protected readonly profile = inject(Profile);

  protected readonly task = computed(() => {
    for (const day of this.vault.days()) {
      const found = day.practice.find((p) => p.id === this.id());
      if (found) return found;
    }
    return undefined;
  });
  protected readonly canRun = computed(() => this.task()?.track === 'sql' || this.task()?.track === 'typescript');
  /** Design answers start with headings such as "Data:", not code. */
  protected readonly prose = computed(() => /^[A-Z][^\n{(]*:\n/.test(this.task()?.starter ?? ''));
  protected readonly isDone = computed(() => Boolean(this.profile.done()[this.id()]));
  protected readonly answer = computed(() => this.profile.draft(this.id()) ?? this.task()?.starter ?? '');
  protected readonly hints = linkedSignal({ source: this.id, computation: () => 0 });
  protected readonly revealed = linkedSignal({ source: this.id, computation: () => false });
  protected readonly result = linkedSignal<string, RunResult | null>({ source: this.id, computation: () => null });
  protected readonly running = signal(false);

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
    if (result.kind !== 'error' && result.ok) this.profile.setDone(task.id, true);
  }
  protected sides(r: { expected: Table; actual: Table }) {
    return [{ title: 'Your result', table: r.actual }, { title: 'Expected', table: r.expected }];
  }
}

import { Component, computed, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TRACKS, type Exercise, type Track } from '../../../shared/model';
import { Profile } from '../core/profile';
import { Vault } from '../core/vault';
import { TaskList } from '../ui/task-list';

@Component({
  selector: 'app-practice',
  imports: [FormsModule, TaskList],
  template: `
    <div class="page-head">
      <h1>Practice</h1>
      <p class="note">{{ doneCount() }} finished, {{ profile.streak() === 1 ? '1 day' : profile.streak() + ' days' }} in a row</p>
    </div>
    <h2 class="rule">Today</h2>
    <app-task-list [tasks]="vault.latest()?.practice ?? []" />
    <h2 class="rule">Earlier tasks</h2>
    <div class="filters">
      <label>Track
        <select [(ngModel)]="track"><option value="">All</option>@for (t of tracks; track t[0]) { <option [value]="t[0]">{{ t[1] }}</option> }</select>
      </label>
      <label class="check"><input type="checkbox" [(ngModel)]="openOnly" /> Unfinished only</label>
    </div>
    @if (earlier().length) { <app-task-list [tasks]="earlier()" /> }
    @else if (vault.loadingOlder()) { <p role="status">Loading earlier tasks…</p> }
    @else { <p>{{ track() || openOnly() ? 'No earlier tasks match.' : 'Tasks from earlier days will appear here.' }}</p> }
  `,
})
export class PracticePage {
  protected readonly vault = inject(Vault);
  protected readonly profile = inject(Profile);
  protected readonly tracks = Object.entries(TRACKS) as [Track, string][];
  protected readonly track = signal<Track | ''>('');
  protected readonly openOnly = signal(false);
  protected readonly doneCount = computed(() => Object.keys(this.profile.done()).length);
  protected readonly earlier = computed(() => {
    const today = new Set(this.vault.latest()?.practice.map((p) => p.id));
    const unique = new Map<string, Exercise>();
    for (const day of this.vault.days().slice(1)) for (const p of day.practice) if (!today.has(p.id)) unique.set(p.id, p);
    const done = this.profile.done();
    return [...unique.values()].filter((p) => (!this.track() || p.track === this.track()) && (!this.openOnly() || !done[p.id]));
  });
}

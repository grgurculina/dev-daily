import { Component, computed, inject, signal } from '@angular/core';
import { TOPICS, type TopicId } from '../../../shared/model';
import { Profile, localDate, type Theme } from '../core/profile';
import { Vault } from '../core/vault';

@Component({
  selector: 'app-settings',
  template: `
    <div class="page-head"><h1>Settings</h1></div>
    <section class="settings">
      <h2 class="rule">Interests</h2>
      <p>Topics you rate higher come first. 0 turns a topic off. The app also learns from the stories you open, save and hide.</p>
      @for (group of groups; track group.name) {
        <h3>{{ group.name }}</h3>
        @for (t of group.topics; track t.id) {
          <div class="interest">
            <label [for]="'w-' + t.id">{{ t.label }}</label>
            <input type="range" min="0" max="5" step="1" [id]="'w-' + t.id" [value]="profile.weights()[t.id]" (input)="setWeight(t.id, $event)" />
            <output [for]="'w-' + t.id">{{ profile.weights()[t.id] }}</output>
            <span class="note">{{ learnedText(t.id) }}</span>
          </div>
        }
      }
      @if (hasLearned()) { <button type="button" (click)="profile.forgetLearned()">Forget what was learned</button> }

      <h2 class="rule">Appearance</h2>
      <fieldset>
        <legend class="sr-only">Theme</legend>
        @for (option of themes; track option.id) {
          <label class="check"><input type="radio" name="theme" [checked]="profile.theme() === option.id" (change)="profile.setTheme(option.id)" /> {{ option.label }}</label>
        }
      </fieldset>

      <h2 class="rule">Backup</h2>
      <p>Your interests, saved stories, answers and streak are stored in this browser only. Use a backup to move them to another device.</p>
      <div class="buttons">
        <button type="button" (click)="download()">Download backup</button>
        <button type="button" (click)="file.click()">Restore backup</button>
        <input #file type="file" accept="application/json" hidden (change)="restore($event)" />
      </div>
      <p role="status">{{ message() }}</p>

      <h2 class="rule">Status</h2>
      <p>Last updated {{ updated() }}. Practice tasks come from {{ vault.latest()?.practiceBy === 'claude' ? 'Claude' : 'the built-in library' }}.</p>
      @if (vault.latest()?.failedSources?.length) { <p>These sources did not respond: {{ vault.latest()?.failedSources?.join(', ') }}.</p> }
      @else { <p>All sources responded.</p> }
      <button type="button" (click)="vault.signOut()">Sign out</button>
    </section>
  `,
})
export class SettingsPage {
  protected readonly vault = inject(Vault);
  protected readonly profile = inject(Profile);
  protected readonly message = signal('');
  protected readonly themes: { id: Theme; label: string }[] = [
    { id: 'auto', label: 'Match my device' }, { id: 'light', label: 'Light' }, { id: 'dark', label: 'Dark' },
  ];
  protected readonly groups = [...new Set(TOPICS.map((t) => t.group))].map((name) => ({
    name, topics: TOPICS.filter((t) => t.group === name),
  }));
  protected readonly hasLearned = computed(() => Object.values(this.profile.learned()).some(Boolean));
  protected readonly updated = computed(() =>
    new Date(this.vault.latest()?.generatedAt ?? 0).toLocaleString('en-GB', { dateStyle: 'long', timeStyle: 'short' }),
  );

  protected learnedText(id: TopicId): string {
    const value = this.profile.learned()[id] ?? 0;
    return value === 0 ? '' : `${value > 0 ? '+' : '−'}${Math.abs(value)} learned`;
  }
  protected setWeight(id: TopicId, event: Event): void {
    this.profile.setWeight(id, (event.target as HTMLInputElement).valueAsNumber);
  }
  protected download(): void {
    const url = URL.createObjectURL(new Blob([this.profile.export()], { type: 'application/json' }));
    const link = Object.assign(document.createElement('a'), { href: url, download: `dev-daily-${localDate()}.json` });
    link.click();
    URL.revokeObjectURL(url);
  }
  protected async restore(event: Event): Promise<void> {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;
    this.message.set(this.profile.import(await file.text()) ? 'Backup restored.' : 'That file is not a Dev Daily backup. Nothing was changed.');
    input.value = '';
  }
}

import { Component, computed, inject, linkedSignal, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { TOPICS, type TopicId } from '../../../shared/model';
import { Profile } from '../core/profile';
import { score } from '../core/rank';
import { Vault } from '../core/vault';
import { Story } from '../ui/story';

@Component({
  selector: 'app-news',
  imports: [FormsModule, Story],
  template: `
    <div class="page-head"><h1>News</h1></div>
    <div class="filters">
      <label>Search <input type="search" [(ngModel)]="search" placeholder="EF Core, Kafka, PSD3" /></label>
      <label>Topic
        <select [(ngModel)]="topic">
          <option value="">All my topics</option>
          @for (group of groups; track group.name) {
            <optgroup [label]="group.name">@for (t of group.topics; track t.id) { <option [value]="t.id">{{ t.label }}</option> }</optgroup>
          }
        </select>
      </label>
      <label>Sort by
        <select [(ngModel)]="sort"><option value="new">Newest</option><option value="you">Best for you</option></select>
      </label>
      <label class="check"><input type="checkbox" [(ngModel)]="releases" /> New versions only</label>
    </div>
    <p class="note" role="status">{{ results().length }} {{ results().length === 1 ? 'story' : 'stories' }} from {{ vault.days().length === 1 ? '1 day' : vault.days().length + ' days' }}</p>
    <div class="story-list">
      @for (item of results().slice(0, shown()); track item.id) { <app-story [item]="item" /> }
      @empty { <p>No stories match. Try another word or topic.</p> }
    </div>
    @if (results().length > shown()) { <button type="button" (click)="shown.set(shown() + 40)">Show more</button> }
  `,
})
export class NewsPage {
  protected readonly vault = inject(Vault);
  private readonly profile = inject(Profile);
  protected readonly groups = [...new Set(TOPICS.map((t) => t.group))].map((name) => ({
    name, topics: TOPICS.filter((t) => t.group === name),
  }));
  protected readonly search = signal('');
  protected readonly topic = signal<TopicId | ''>('');
  protected readonly sort = signal<'new' | 'you'>('new');
  protected readonly releases = signal(false);
  protected readonly shown = linkedSignal({ source: () => [this.search(), this.topic(), this.sort(), this.releases()], computation: () => 40 });

  protected readonly results = computed(() => {
    const words = this.search().toLowerCase().split(/\s+/).filter(Boolean);
    const topic = this.topic();
    const interest = this.profile.interest();
    const hidden = this.profile.hidden();
    const now = Date.now();
    const found = this.vault.news().filter((n) => {
      if (hidden.has(n.id) || (this.releases() && n.kind !== 'release')) return false;
      if (topic ? !n.topics.includes(topic) : interest[n.topics[0]] === 0) return false;
      const text = `${n.title} ${n.summary} ${n.source}`.toLowerCase();
      return words.every((w) => text.includes(w));
    });
    return this.sort() === 'you'
      ? found.map((n) => ({ n, s: score(n, interest, now) })).sort((a, b) => b.s - a.s).map(({ n }) => n)
      : found.sort((a, b) => b.published.localeCompare(a.published));
  });
}

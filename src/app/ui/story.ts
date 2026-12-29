import { Component, computed, inject, input } from '@angular/core';
import { TOPICS, type NewsItem } from '../../../shared/model';
import { Profile } from '../core/profile';
import { ago } from './ago';

const LABELS = new Map(TOPICS.map((t) => [t.id, t.label]));

@Component({
  selector: 'app-story',
  host: { '[class]': 'size()', '[class.read]': 'isRead()' },
  template: `
    @let story = item();
    <p class="meta">
      @if (size() !== 'brief') { <span class="topic">{{ topic() }}</span> }
      <span>{{ story.source }}</span>
      <time [attr.datetime]="story.published">{{ age() }}</time>
    </p>
    <h3>
      <a [href]="story.url" target="_blank" rel="noopener noreferrer" (click)="profile.opened(story)" (auxclick)="profile.opened(story)">{{ story.title }}</a>
    </h3>
    @if (story.summary && size() !== 'brief') { <p class="summary">{{ story.summary }}</p> }
    @if (size() !== 'brief') {
      <div class="actions">
        <button type="button" class="link" [attr.aria-pressed]="isSaved()" [attr.aria-label]="(isSaved() ? 'Remove from saved: ' : 'Save: ') + story.title"
                (click)="profile.toggleSaved(story)">{{ isSaved() ? 'Saved' : 'Save' }}</button>
        @if (canHide()) {
          <button type="button" class="link" [attr.aria-label]="'Show less like: ' + story.title" (click)="profile.hide(story)">Less like this</button>
        }
      </div>
    }
  `,
})
export class Story {
  readonly item = input.required<NewsItem>();
  readonly size = input<'lead' | 'row' | 'brief'>('row');
  readonly canHide = input(true);
  protected readonly profile = inject(Profile);
  protected readonly topic = computed(() => LABELS.get(this.item().topics[0]));
  protected readonly age = computed(() => ago(this.item().published));
  protected readonly isRead = computed(() => this.profile.read().has(this.item().id));
  protected readonly isSaved = computed(() => this.profile.isSaved(this.item()));
}

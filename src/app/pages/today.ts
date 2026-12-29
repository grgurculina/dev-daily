import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { NewsItem, TopicId } from '../../../shared/model';
import { Profile, localDate } from '../core/profile';
import { pickTop } from '../core/rank';
import { Vault } from '../core/vault';
import { ago, longDate } from '../ui/ago';
import { Story } from '../ui/story';
import { TaskList } from '../ui/task-list';

const SECTIONS: { title: string; topics: TopicId[] }[] = [
  { title: 'World', topics: ['world', 'business'] },
  { title: 'AI', topics: ['ai'] },
  { title: 'Tech and security', topics: ['tech', 'security'] },
  { title: 'Industries', topics: ['insurance', 'fintech', 'health', 'travel'] },
];

@Component({
  selector: 'app-today',
  imports: [RouterLink, Story, TaskList],
  template: `
    @if (vault.latest(); as day) {
      <div class="page-head">
        <h1>{{ date() }}</h1>
        @if (isOld()) { <p class="note">Today’s edition is not out yet. This is the latest one.</p> }
        @else { <p class="note">{{ day.news.length }} new stories, updated {{ updated() }}</p> }
      </div>

      @if (day.briefing; as briefing) {
        <section class="briefing" aria-labelledby="briefing">
          <h2 id="briefing">{{ briefing.headline }}</h2>
          <ul>@for (point of briefing.points; track $index) { <li><strong>{{ point.text }}</strong> {{ point.why }}</li> }</ul>
          <p class="note">Written by Claude from today’s headlines. Check the source before you rely on it.</p>
        </section>
      }

      <div class="front">
        <section aria-labelledby="for-you">
          <h2 id="for-you" class="rule">For you</h2>
          @for (item of top(); track item.id) { <app-story [item]="item" [size]="$first ? 'lead' : 'row'" /> }
          @empty { <p>Nothing matches your interests today. <a routerLink="/settings">Change your interests</a></p> }
          <p><a class="more" routerLink="/news">All news</a></p>
        </section>

        <aside>
          <section aria-labelledby="practice">
            <h2 id="practice" class="rule">Today’s practice</h2>
            <app-task-list [tasks]="day.practice" />
            <div class="streak">
              <ol aria-label="Practice in the last 7 days">
                @for (d of profile.week(); track d.date) { <li [class.on]="d.done"><span class="sr-only">{{ d.date }}: {{ d.done ? 'done' : 'not done' }}</span></li> }
              </ol>
              <span>{{ profile.streak() === 1 ? '1 day in a row' : profile.streak() + ' days in a row' }}</span>
            </div>
          </section>

          <section aria-labelledby="stack">
            <h2 id="stack" class="rule">Latest versions</h2>
            <table class="versions">
              <thead class="sr-only"><tr><th>Name</th><th>Version</th><th>Released</th></tr></thead>
              <tbody>
                @for (s of stack(); track s.name) {
                  <tr [class.fresh]="s.fresh">
                    <th scope="row"><a [href]="s.url" target="_blank" rel="noopener noreferrer">{{ s.name }}</a></th>
                    <td>{{ s.version }}</td>
                    <td>{{ s.age }}</td>
                  </tr>
                }
              </tbody>
            </table>
          </section>
        </aside>
      </div>

      <div class="sections">
        @for (section of sections(); track section.title) {
          <section>
            <h2 class="rule">{{ section.title }}</h2>
            @for (item of section.items; track item.id) { <app-story [item]="item" size="brief" /> }
          </section>
        }
      </div>
    }
  `,
})
export class TodayPage {
  protected readonly vault = inject(Vault);
  protected readonly profile = inject(Profile);

  protected readonly date = computed(() => longDate(this.vault.latest()?.date ?? localDate()));
  protected readonly isOld = computed(() => (this.vault.latest()?.date ?? '') < localDate());
  protected readonly updated = computed(() => ago(this.vault.latest()?.generatedAt ?? ''));

  /** The latest edition plus anything unread from the two before it. */
  private readonly pool = computed<NewsItem[]>(() => {
    const [latest, ...older] = this.vault.days().slice(0, 3);
    const read = this.profile.read();
    const hidden = this.profile.hidden();
    return [...(latest?.news ?? []), ...older.flatMap((d) => d.news).filter((n) => !read.has(n.id))].filter((n) => !hidden.has(n.id));
  });
  protected readonly top = computed(() => pickTop(this.pool(), this.profile.interest(), 9));
  protected readonly sections = computed(() => {
    const used = new Set(this.top().map((n) => n.id));
    const interest = this.profile.interest();
    return SECTIONS.map(({ title, topics }) => {
      const items = this.pool().filter((n) => topics.includes(n.topics[0]) && !used.has(n.id));
      return { title, items: pickTop(items, interest, 5) };
    }).filter((s) => s.items.length);
  });
  protected readonly stack = computed(() => {
    const weights = this.profile.weights();
    return (this.vault.latest()?.stack ?? [])
      .filter((s) => weights[s.topic] > 0)
      .map((s) => ({ ...s, age: ago(s.published), fresh: Date.now() - Date.parse(s.published) < 14 * 86_400_000 }));
  });
}

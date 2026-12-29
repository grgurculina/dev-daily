import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { RATINGS, type Rating } from '../../../shared/plan';
import type { SkillId } from '../../../shared/skills';
import { Coach } from '../core/coach';
import { Profile } from '../core/profile';

/** Asks how it went, says when it comes back and links to the next step. */
@Component({
  selector: 'app-rate-it',
  imports: [RouterLink],
  template: `
    <fieldset class="rate">
      <legend>How did it go?</legend>
      <div class="buttons">
        @for (r of ratings; track r[0]) {
          <button type="button" [attr.aria-pressed]="chosen() === r[0]" (click)="profile.rate(id(), skill(), r[0])">{{ r[1] }}</button>
        }
      </div>
    </fieldset>
    @if (chosen()) {
      <p class="note" role="status">{{ back() }}</p>
      @if (coach.next(id()); as next) { <a class="button primary" [routerLink]="next.link">Next: {{ next.title }}</a> }
      @else { <a class="button primary" routerLink="/practice">See your progress</a> }
    }
  `,
})
export class RateIt {
  readonly id = input.required<string>();
  readonly skill = input.required<SkillId>();
  protected readonly profile = inject(Profile);
  protected readonly coach = inject(Coach);
  protected readonly ratings = Object.entries(RATINGS) as [Rating, string][];
  protected readonly chosen = computed(() => this.profile.ratedToday(this.id()));
  protected readonly back = computed(() => {
    const days = this.profile.reviews().get(this.id())?.days ?? 0;
    return days === 1 ? 'You will see this again tomorrow.' : `You will see this again in about ${days} days.`;
  });
}

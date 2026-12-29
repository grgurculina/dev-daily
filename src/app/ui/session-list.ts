import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Coach } from '../core/coach';

@Component({
  selector: 'app-session-list',
  imports: [RouterLink],
  template: `
    <ol class="tasks">
      @for (item of coach.session(); track item.id) {
        <li>
          <a [routerLink]="item.link" [class.done]="item.done">
            <span class="tick" aria-hidden="true"></span>
            <span>
              <strong>{{ item.title }}</strong>
              <small>{{ item.minutes }} min, {{ item.detail }}</small>
              <small class="reason">{{ item.reason }}</small>
              @if (item.done) { <span class="sr-only">Done</span> }
            </span>
          </a>
        </li>
      } @empty { <li class="note" role="status">Preparing your plan…</li> }
    </ol>
    @if (coach.session().length) {
      <p class="note">{{ coach.minutesLeft() ? 'About ' + coach.minutesLeft() + ' minutes left' : 'All done for today. Well done.' }}</p>
    }
  `,
})
export class SessionList {
  protected readonly coach = inject(Coach);
}

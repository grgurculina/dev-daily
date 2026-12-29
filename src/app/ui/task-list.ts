import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Exercise } from '../../../shared/model';
import { Profile } from '../core/profile';

@Component({
  selector: 'app-task-list',
  imports: [RouterLink],
  template: `
    <ul class="tasks">
      @for (task of tasks(); track task.id) {
        <li>
          <a [routerLink]="['/practice', task.id]" [class.done]="profile.done()[task.id]">
            <span class="tick" aria-hidden="true"></span>
            <span>
              <strong>{{ task.title }}</strong>
              <small>{{ task.subject }}, {{ task.industry }}, {{ task.difficulty }}, {{ task.minutes }} min</small>
              @if (profile.done()[task.id]) { <span class="sr-only">Done</span> }
            </span>
          </a>
        </li>
      }
    </ul>
  `,
})
export class TaskList {
  readonly tasks = input.required<Exercise[]>();
  protected readonly profile = inject(Profile);
}

import { Component, computed, input } from '@angular/core';

/** Shows paragraphs and `inline code` without using innerHTML. */
@Component({
  selector: 'app-rich-text',
  template: `
    @for (paragraph of paragraphs(); track $index) {
      <p>@for (part of paragraph; track $index) {@if ($odd) {<code>{{ part }}</code>} @else {<span>{{ part }}</span>}}</p>
    }
  `,
})
export class RichText {
  readonly text = input.required<string>();
  protected readonly paragraphs = computed(() => this.text().split(/\n{2,}/).map((p) => p.split('`')));
}

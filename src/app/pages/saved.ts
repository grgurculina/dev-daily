import { Component, inject } from '@angular/core';
import { Profile } from '../core/profile';
import { Story } from '../ui/story';

@Component({
  selector: 'app-saved',
  imports: [Story],
  template: `
    <div class="page-head"><h1>Saved</h1></div>
    <div class="story-list">
      @for (item of profile.saved(); track item.id) { <app-story [item]="item" [canHide]="false" /> }
      @empty { <p>Nothing saved yet. Select “Save” under a story to keep it here.</p> }
    </div>
  `,
})
export class SavedPage {
  protected readonly profile = inject(Profile);
}

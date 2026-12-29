import { Component, inject } from '@angular/core';
import { RouterLink, RouterLinkActive, RouterOutlet } from '@angular/router';
import { Vault } from './core/vault';
import { LoginPage } from './pages/login';

@Component({
  selector: 'app-root',
  imports: [RouterOutlet, RouterLink, RouterLinkActive, LoginPage],
  host: { '(document:visibilitychange)': 'vault.refreshIfStale()' },
  template: `
    @switch (vault.state()) {
      @case ('starting') { <p class="starting" role="status">Opening…</p> }
      @case ('open') {
        <header class="masthead">
          <div class="wrap">
            <a class="wordmark" routerLink="/">Dev Daily</a>
            <nav aria-label="Main">
              @for (link of links; track link.path) {
                <a [routerLink]="link.path" routerLinkActive="active" ariaCurrentWhenActive="page"
                   [routerLinkActiveOptions]="{ exact: link.path === '/' }">{{ link.label }}</a>
              }
            </nav>
          </div>
        </header>
        <main class="wrap"><router-outlet /></main>
      }
      @default { <app-login /> }
    }
  `,
})
export class App {
  protected readonly vault = inject(Vault);
  protected readonly links = [
    { path: '/', label: 'Today' },
    { path: '/news', label: 'News' },
    { path: '/practice', label: 'Practice' },
    { path: '/saved', label: 'Saved' },
    { path: '/settings', label: 'Settings' },
  ];
}

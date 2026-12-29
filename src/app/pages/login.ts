import { Component, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Vault } from '../core/vault';

@Component({
  selector: 'app-login',
  imports: [FormsModule],
  template: `
    <main class="login">
      <h1 class="wordmark">Dev Daily</h1>
      @switch (vault.state()) {
        @case ('empty') {
          <p>There is no news yet. Run the “Daily edition” workflow in GitHub Actions to create the first edition, then reload this page.</p>
        }
        @case ('offline') {
          <p role="alert">The site data could not be loaded. Check your connection.</p>
          <button type="button" class="primary" (click)="vault.start()">Try again</button>
        }
        @default {
          <form (ngSubmit)="submit()">
            <!-- Helps password managers save the entry. -->
            <input type="text" name="username" autocomplete="username" value="dev-daily" readonly hidden />
            <label for="password">Password</label>
            <input id="password" name="password" type="password" autocomplete="current-password" autofocus required
                   [(ngModel)]="password" [attr.aria-invalid]="wrong()" aria-describedby="login-error" />
            <p id="login-error" class="error" role="alert">{{ wrong() ? 'That password is not right. Try again.' : '' }}</p>
            <label class="check"><input type="checkbox" name="remember" [(ngModel)]="remember" /> Keep me signed in on this device</label>
            <button class="primary" [disabled]="busy() || !password()">{{ busy() ? 'Signing in…' : 'Sign in' }}</button>
          </form>
        }
      }
    </main>
  `,
})
export class LoginPage {
  protected readonly vault = inject(Vault);
  protected readonly password = signal('');
  protected readonly remember = signal(true);
  protected readonly busy = signal(false);
  protected readonly wrong = signal(false);

  protected async submit(): Promise<void> {
    this.busy.set(true);
    this.wrong.set(false);
    this.wrong.set(!(await this.vault.signIn(this.password(), this.remember())));
    this.busy.set(false);
  }
}

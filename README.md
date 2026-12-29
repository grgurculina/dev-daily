# Dev Daily

A private daily page with software news, world news and developer practice. It runs entirely on GitHub: Actions builds a new edition twice a day and Pages hosts it.

- **News** from about 40 feeds, ranked by your interests. It learns from what you open, save and hide.
- **Latest versions** of .NET, Angular, TypeScript, Node.js, Terraform, Kafka and others.
- **Practice**: four tasks a day in C#, SQL, TypeScript and engineering, set in insurance, fintech, medtech, booking and other industries. SQL and TypeScript answers are checked in the browser.

## Set up

1. Push this repository to GitHub.
2. Under **Settings > Secrets and variables > Actions**, add the secret `SITE_PASSWORD` (at least 14 characters, not used anywhere else).
3. Under **Settings > Pages**, set **Source** to **GitHub Actions**.
4. Under **Actions**, run **Daily edition** once.

| Name | Kind | Purpose |
| --- | --- | --- |
| `SITE_PASSWORD` | Secret, required | Encrypts the site and is the password you sign in with. |
| `ANTHROPIC_API_KEY` | Secret, optional | Claude writes new tasks and a short briefing each day. This is billed to your Anthropic account. |
| `CLAUDE_MODEL` | Variable, optional | Defaults to `claude-opus-5-6`, which needs 30-day data retention on the Anthropic account. |
| `SITE_TIME_ZONE` | Variable, optional | Defaults to `Europe/Zagreb`. |

## How the login works

GitHub Pages can only serve static files, so there is no server to check a login. Instead, each edition is encrypted with AES-256-GCM, using a key made from your password (PBKDF2, 600,000 rounds). Without the password the files are unreadable.

- Anyone can download the encrypted files and try passwords offline, so use a long passphrase.
- The code, the feed list and the practice library are not encrypted. If the repository is public, so are they.
- "Keep me signed in" stores a key that cannot be exported, not the password.
- Changing the secret starts a new archive. Old encrypted files stay in the git history under the old password.

Interests, saved stories, answers and your streak stay in the browser. Move them with **Settings > Backup**.

## Run it locally

Needs Node.js 26.

```bash
npm ci
echo 'SITE_PASSWORD=a-long-local-password' > .env
npm run generate
npm start
```

`npm run generate` writes to `data/`. Do not commit files made with a different password from the one on GitHub.

## Change things

- Feeds, tracked releases and keywords: `generator/sources.ts`
- Topics and starting interests: `shared/model.ts`
- Practice library: `content/practice/`. `npm test` runs every SQL and TypeScript solution. Without Claude, each track repeats after ten days.

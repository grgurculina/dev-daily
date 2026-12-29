# Dev Daily

A private daily page with software news, world news and developer practice. It runs entirely on GitHub: Actions builds a new edition twice a day and Pages hosts it.

- **News** from about 50 feeds, ranked by your interests. It learns from what you open, save and hide.
- **Latest versions** of .NET, Angular, TypeScript, Node.js, Python, Rust, Kotlin, Terraform, Kafka and others.
- **Practice**: a plan of about one hour each day: a 5-minute warm-up test, a short lesson with a quiz, a LeetCode-style task, a C#, LINQ, EF Core or SQL task, a short YAML pipeline or TypeScript drill, and an architecture, design or project situation from an industry such as insurance or fintech. SQL, TypeScript and YAML answers are checked in the browser. The editor suggests code as you type.
- **Follow-up**: you rate each task. Hard ones come back within days, easy ones after weeks, and weak skills appear more often.

## Set up

1. Push this repository to GitHub.
2. Under **Settings > Secrets and variables > Actions**, add the secret `SITE_PASSWORD` (at least 14 characters, not used anywhere else).
3. Under **Settings > Pages**, set **Source** to **GitHub Actions**.
4. Under **Actions**, run **Daily edition** once.

| Name | Kind | Purpose |
| --- | --- | --- |
| `SITE_PASSWORD` | Secret, required | Encrypts the site and is the password you sign in with. |
| `COPILOT_TOKEN` | Secret, optional | GitHub Copilot writes 5 new tasks and a lesson each day. A fine-grained personal access token with only the account permission **Copilot Requests**. It uses your Copilot plan's allowance and stops working when the token expires. |
| `ANTHROPIC_API_KEY` | Secret, optional | Claude writes new tasks, a lesson and a short briefing each day. This is billed to your Anthropic account. |
| `CLAUDE_MODEL` | Variable, optional | Defaults to `claude-opus-5-6`, which needs 30-day data retention on the Anthropic account. |
| `SITE_TIME_ZONE` | Variable, optional | Defaults to `Europe/Zagreb`. |

## How the login works

GitHub Pages can only serve static files, so there is no server to check a login. Instead, each edition is encrypted with AES-256-GCM, using a key made from your password (PBKDF2, 600,000 rounds). Without the password the files are unreadable.

- Anyone can download the encrypted files and try passwords offline, so use a long passphrase.
- The code, the feed list and the practice library are not encrypted. If the repository is public, so are they.
- "Keep me signed in" stores a key that cannot be exported, not the password.
- Changing the secret starts a new archive. Old encrypted files stay in the git history under the old password.

Interests, saved stories, answers and practice results stay in the browser. Move them with **Settings > Backup**.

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
- Practice library: `content/practice/`. `npm test` runs every SQL, TypeScript and YAML solution.
- New practice every day: the `write` job in the daily workflow runs GitHub Copilot with the rules in `content/WRITING.md`. The next job checks each item and adds the valid ones to `content/daily.json`. If Copilot is not available, the library is used.
- Lessons: `content/lessons.ts`
- How the daily plan is chosen: `shared/plan.ts`. Warm-up questions: `shared/warmup.ts`
- Editor suggestions: `src/app/ui/completions.ts`

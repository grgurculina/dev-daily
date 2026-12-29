import type { Exercise } from '../../shared/model.ts';

/** Tests read the parsed answer as `doc`. */
const yml = (e: Omit<Exercise, 'track' | 'checklist'>): Exercise => ({ ...e, track: 'yaml', checklist: [] });

export const YAML_TASKS: Exercise[] = [
  yml({
    id: 'yaml-first-ci', subject: 'GitHub Actions', title: 'Build and test every pull request', difficulty: 'easy', industry: 'Insurance', minutes: 10,
    prompt: 'Write a GitHub Actions workflow for a .NET claims API. It runs on pushes to `main` and on every pull request.\n\nOne job called `test` on `ubuntu-latest` checks out the code, sets up .NET `10.0.x`, then runs `dotnet test`.',
    starter: 'name: CI\n\non:\n\njobs:\n',
    hints: ['`on` can hold several events. An event with no settings is written as `pull_request:` with nothing after it.', 'Actions go in `uses`, their settings in `with`, and shell commands in `run`.'],
    solution: `name: CI

on:
  push:
    branches: [main]
  pull_request:

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-dotnet@v5
        with:
          dotnet-version: 10.0.x
      - run: dotnet test`,
    explanation: 'Limiting `push` to `main` avoids running everything twice for a branch with an open pull request. Quote versions such as `"10.0"`: without quotes YAML reads them as the number 10.',
    tests: [
      { label: 'Pushes run only for `main`', call: 'doc.on.push.branches', expected: '["main"]' },
      { label: 'Pull requests start the workflow', call: "'pull_request' in doc.on", expected: 'true' },
      { label: 'The job runs on `ubuntu-latest`', call: "doc.jobs.test['runs-on']", expected: '"ubuntu-latest"' },
      { label: 'The code is checked out first', call: "doc.jobs.test.steps[0].uses.startsWith('actions/checkout@')", expected: 'true' },
      { label: '.NET `10.0.x` is set up', call: "doc.jobs.test.steps.find((s) => s.uses?.startsWith('actions/setup-dotnet@')).with['dotnet-version']", expected: '"10.0.x"' },
      { label: '`dotnet test` runs', call: "doc.jobs.test.steps.some((s) => s.run?.includes('dotnet test'))", expected: 'true' },
    ],
  }),
  yml({
    id: 'yaml-job-order', subject: 'GitHub Actions', title: 'Deploy only from main, after tests', difficulty: 'easy', industry: 'Booking', minutes: 10,
    prompt: 'The workflow below deploys even when tests fail, and also from pull requests. Change the `deploy` job so that it waits for `test`, runs only for `refs/heads/main`, and uses the `production` environment.',
    starter: `on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh`,
    hints: ['Jobs run at the same time unless one `needs` another.', 'Use `github.ref` in an `if`.'],
    solution: `on: [push, pull_request]

jobs:
  test:
    runs-on: ubuntu-latest
    steps:
      - run: npm test
  deploy:
    needs: test
    if: github.ref == 'refs/heads/main'
    environment: production
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh`,
    explanation: '`needs` gives order and stops the deployment when tests fail. The environment is where required reviewers and production secrets belong, so a pull request can never read them.',
    tests: [
      { label: '`deploy` waits for `test`', call: '[doc.jobs.deploy.needs].flat()', expected: '["test"]' },
      { label: '`deploy` runs only for `refs/heads/main`', call: "/github\\.ref\\s*==\\s*'refs\\/heads\\/main'/.test(doc.jobs.deploy.if)", expected: 'true' },
      { label: '`deploy` uses the `production` environment', call: 'doc.jobs.deploy.environment.name ?? doc.jobs.deploy.environment', expected: '"production"' },
      { label: 'The `test` job is unchanged', call: 'doc.jobs.test.steps.length', expected: '1' },
    ],
  }),
  yml({
    id: 'yaml-matrix', subject: 'GitHub Actions', title: 'Test on several versions', difficulty: 'medium', industry: 'Open source', minutes: 10,
    prompt: 'A shared npm package must work on Node.js `24` and `26`, on `ubuntu-latest` and `windows-latest`. Write the job `test` with a matrix that uses the names `node` and `os`.\n\nOne failing combination must not cancel the others. Set up Node.js from the matrix, then run `npm ci` and `npm test`.',
    starter: 'on: [pull_request]\n\njobs:\n  test:\n',
    hints: ['The matrix lives under `strategy`, next to `fail-fast`.', 'Read a value with `${{ matrix.os }}`.'],
    solution: `on: [pull_request]

jobs:
  test:
    strategy:
      fail-fast: false
      matrix:
        os: [ubuntu-latest, windows-latest]
        node: [24, 26]
    runs-on: \${{ matrix.os }}
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-node@v7
        with:
          node-version: \${{ matrix.node }}
      - run: npm ci
      - run: npm test`,
    explanation: 'Two lists of two values give four jobs. `fail-fast` is on by default, which hides whether a failure affects one platform or all of them.',
    tests: [
      { label: 'The matrix has both systems in `os`', call: 'doc.jobs.test.strategy.matrix.os.toSorted()', expected: '["ubuntu-latest","windows-latest"]' },
      { label: 'The matrix has both versions in `node`', call: 'doc.jobs.test.strategy.matrix.node.map(Number).toSorted()', expected: '[24,26]' },
      { label: 'One failure does not cancel the others', call: "doc.jobs.test.strategy['fail-fast']", expected: 'false' },
      { label: 'The runner comes from the matrix', call: "doc.jobs.test['runs-on'].replace(/\\s/g, '')", expected: '"${{matrix.os}}"' },
      { label: 'The Node.js version comes from the matrix', call: "doc.jobs.test.steps.find((s) => s.uses?.startsWith('actions/setup-node@')).with['node-version'].replace(/\\s/g, '')", expected: '"${{matrix.node}}"' },
    ],
  }),
  yml({
    id: 'yaml-oidc', subject: 'GitHub Actions', title: 'Sign in to Azure without a password', difficulty: 'medium', industry: 'Fintech', minutes: 10,
    prompt: 'An audit found a long-lived Azure password in a pipeline. Rewrite the `deploy` job to sign in with OpenID Connect.\n\nGive the job only the permissions it needs: read the code and request an identity token. Use `azure/login` with `client-id`, `tenant-id` and `subscription-id` from the variables `AZURE_CLIENT_ID`, `AZURE_TENANT_ID` and `AZURE_SUBSCRIPTION_ID`.',
    starter: `on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: azure/login@v2
        with:
          creds: \${{ secrets.AZURE_CREDENTIALS }}`,
    hints: ['The token permission is called `id-token`.', 'When you list permissions, everything you leave out is switched off, including reading the code.'],
    solution: `on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    permissions:
      contents: read
      id-token: write
    steps:
      - uses: actions/checkout@v7
      - uses: azure/login@v2
        with:
          client-id: \${{ vars.AZURE_CLIENT_ID }}
          tenant-id: \${{ vars.AZURE_TENANT_ID }}
          subscription-id: \${{ vars.AZURE_SUBSCRIPTION_ID }}`,
    explanation: 'GitHub issues a short-lived token that Azure trusts for this repository only, so there is no secret to leak or rotate. `id-token: write` lets the job request that token. It does not give write access to anything in the repository.',
    tests: [
      { label: 'The job has exactly the two permissions it needs', call: 'doc.jobs.deploy.permissions', expected: '{"contents":"read","id-token":"write"}' },
      { label: 'The client id comes from the variable', call: "doc.jobs.deploy.steps.find((s) => s.uses?.startsWith('azure/login@')).with['client-id'].replace(/\\s/g, '')", expected: '"${{vars.AZURE_CLIENT_ID}}"' },
      { label: 'The tenant and subscription are set', call: "['tenant-id', 'subscription-id'].every((k) => k in doc.jobs.deploy.steps.find((s) => s.uses?.startsWith('azure/login@')).with)", expected: 'true' },
      { label: 'No secrets are used', call: "JSON.stringify(doc).includes('secrets.')", expected: 'false' },
    ],
  }),
  yml({
    id: 'yaml-service-container', subject: 'GitHub Actions', title: 'A real database in the pipeline', difficulty: 'hard', industry: 'Medtech', minutes: 10,
    prompt: 'Integration tests for a patient portal need PostgreSQL. In the job `integration`, start a service called `postgres` from the image `postgres:18` with the password `test` and port `5432` published.\n\nThe tests must wait until the database is ready, so add a health check that runs `pg_isready`. Then run `dotnet test` with the environment variable `ConnectionStrings__Db`.',
    starter: 'on: [pull_request]\n\njobs:\n  integration:\n    runs-on: ubuntu-latest\n    services:\n',
    hints: ['The password variable is `POSTGRES_PASSWORD`.', 'Health checks are Docker options: `--health-cmd`, `--health-interval` and `--health-retries` in `options`.'],
    solution: `on: [pull_request]

jobs:
  integration:
    runs-on: ubuntu-latest
    services:
      postgres:
        image: postgres:18
        env:
          POSTGRES_PASSWORD: test
        ports:
          - 5432:5432
        options: >-
          --health-cmd pg_isready
          --health-interval 5s
          --health-retries 10
    steps:
      - uses: actions/checkout@v7
      - run: dotnet test
        env:
          ConnectionStrings__Db: Host=localhost;Username=postgres;Password=test`,
    explanation: 'Without a health check the job continues as soon as the container starts, before the database accepts connections, and tests fail at random. `>-` joins the lines with spaces, which is what a command line needs.',
    tests: [
      { label: 'The `postgres` service uses `postgres:18`', call: 'doc.jobs.integration.services.postgres.image', expected: '"postgres:18"' },
      { label: 'The password is `test`', call: 'String(doc.jobs.integration.services.postgres.env.POSTGRES_PASSWORD)', expected: '"test"' },
      { label: 'Port `5432` is published', call: 'doc.jobs.integration.services.postgres.ports.map(String)', expected: '["5432:5432"]' },
      { label: 'The health check runs `pg_isready`', call: "/--health-cmd[ =]\"?pg_isready/.test(doc.jobs.integration.services.postgres.options)", expected: 'true' },
      { label: 'The tests receive `ConnectionStrings__Db`', call: "'ConnectionStrings__Db' in { ...doc.jobs.integration.env, ...doc.jobs.integration.steps.find((s) => s.run?.includes('dotnet test')).env }", expected: 'true' },
    ],
  }),
  yml({
    id: 'yaml-concurrency', subject: 'GitHub Actions', title: 'Stop two deployments from overlapping', difficulty: 'medium', industry: 'E-commerce', minutes: 8,
    prompt: 'Two quick merges started two deployments, and the older one finished last. Make deployments run one at a time in a group called `production`. A running deployment must never be cancelled halfway.\n\nAlso stop the `deploy` job after 15 minutes.',
    starter: `on:
  push:
    branches: [main]

jobs:
  deploy:
    runs-on: ubuntu-latest
    steps:
      - run: ./deploy.sh`,
    hints: ['Look for a top-level key with a `group`.', 'The time limit belongs to the job.'],
    solution: `on:
  push:
    branches: [main]

concurrency:
  group: production
  cancel-in-progress: false

jobs:
  deploy:
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - run: ./deploy.sh`,
    explanation: 'Cancelling is right for tests, where only the newest commit matters, and wrong for deployments, where it can leave half a release. By default only the newest waiting run is kept, so older ones are skipped.',
    tests: [
      { label: 'Deployments share the group `production`', call: '(doc.concurrency ?? doc.jobs.deploy.concurrency).group ?? doc.concurrency', expected: '"production"' },
      { label: 'A running deployment is not cancelled', call: "(doc.concurrency ?? doc.jobs.deploy.concurrency)['cancel-in-progress'] ?? false", expected: 'false' },
      { label: 'The job stops after 15 minutes', call: "doc.jobs.deploy['timeout-minutes']", expected: '15' },
    ],
  }),
  yml({
    id: 'yaml-azure-stages', subject: 'Azure Pipelines', title: 'Build once, deploy with approval', difficulty: 'hard', industry: 'Insurance', minutes: 10,
    prompt: 'Write an Azure Pipelines file that runs on `main` with two stages.\n\nStage `Build` has a job that runs `dotnet publish -c Release -o out` and publishes `out` as the artifact `app`. Stage `Production` depends on `Build` and has a deployment job for the environment `production` that runs `./deploy.sh`.',
    starter: 'trigger:\n\nstages:\n',
    hints: ['A deployment job starts with `- deployment: Name` instead of `- job: Name`.', 'Its steps go under `strategy`, `runOnce`, `deploy`.'],
    solution: `trigger: [main]

pool:
  vmImage: ubuntu-latest

stages:
  - stage: Build
    jobs:
      - job: Publish
        steps:
          - script: dotnet publish -c Release -o out
          - publish: out
            artifact: app
  - stage: Production
    dependsOn: Build
    jobs:
      - deployment: Deploy
        environment: production
        strategy:
          runOnce:
            deploy:
              steps:
                - script: ./deploy.sh`,
    explanation: 'Approvals are set on the environment, not in YAML, so nobody can remove them in a pull request. Building once means production gets exactly the files that were tested. A deployment job downloads the artifacts for you.',
    tests: [
      { label: 'It runs on `main`', call: '(doc.trigger.branches?.include ?? doc.trigger)', expected: '["main"]' },
      { label: 'The stages are `Build` and `Production`', call: 'doc.stages.map((s) => s.stage)', expected: '["Build","Production"]' },
      { label: '`Build` publishes the artifact `app`', call: "doc.stages[0].jobs[0].steps.some((s) => s.artifact === 'app' && s.publish)", expected: 'true' },
      { label: '`Production` depends on `Build`', call: '[doc.stages[1].dependsOn].flat()', expected: '["Build"]' },
      { label: 'The deployment uses the `production` environment', call: 'doc.stages[1].jobs[0].environment.name ?? doc.stages[1].jobs[0].environment', expected: '"production"' },
      { label: 'The deployment runs `./deploy.sh`', call: "doc.stages[1].jobs[0].strategy.runOnce.deploy.steps.some((s) => (s.script ?? s.bash)?.includes('./deploy.sh'))", expected: 'true' },
    ],
  }),
  yml({
    id: 'yaml-anchors', subject: 'Docker Compose', title: 'Remove repeated settings', difficulty: 'medium', industry: 'Logistics', minutes: 8,
    prompt: 'Two services repeat the same settings. Use a YAML anchor and merge key so that `restart` and `environment` are written once. The result must stay the same: `api` and `worker` each keep their own `image`.',
    starter: `services:
  api:
    image: shop/api
    restart: unless-stopped
    environment:
      LOG_LEVEL: info
  worker:
    image: shop/worker
    restart: unless-stopped
    environment:
      LOG_LEVEL: info`,
    hints: ['Compose ignores top-level keys that start with `x-`, so shared settings can live there.', 'Name a block with `&common` and include it with `<<: *common`.'],
    solution: `x-common: &common
  restart: unless-stopped
  environment:
    LOG_LEVEL: info

services:
  api:
    <<: *common
    image: shop/api
  worker:
    <<: *common
    image: shop/worker`,
    explanation: 'Merging is shallow: if `api` sets its own `environment`, it replaces the whole shared block instead of adding to it. That surprise is the main reason to keep shared blocks small.',
    tests: [
      { label: '`api` has the same settings as before', call: 'doc.services.api', expected: '{"image":"shop/api","restart":"unless-stopped","environment":{"LOG_LEVEL":"info"}}' },
      { label: '`worker` has the same settings as before', call: 'doc.services.worker', expected: '{"image":"shop/worker","restart":"unless-stopped","environment":{"LOG_LEVEL":"info"}}' },
      { label: '`restart` is written once', call: 'source.match(/unless-stopped/g).length', expected: '1' },
    ],
  }),
];

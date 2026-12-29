import type { Exercise } from '../../shared/model.ts';

const eng = (e: Omit<Exercise, 'track'>): Exercise => ({ ...e, track: 'engineering' });

export const ENGINEERING_TASKS: Exercise[] = [
  eng({
    id: 'eng-angular-signals', subject: 'Angular', title: 'Filter a list with signals', difficulty: 'easy', industry: 'Insurance', minutes: 15,
    prompt: 'Build a claims list component with a search box and an "open only" checkbox. The visible list and the open count must update on their own. Use `signal`, `computed` and the built-in `@for` and `@if`.',
    starter: `interface Claim { id: number; customer: string; open: boolean; }

@Component({
  selector: 'app-claims',
  template: \`<!-- your template -->\`,
})
export class Claims {
  readonly claims = input.required<Claim[]>();
  // your code
}`,
    hints: ['Keep only what the user types as state. Calculate the rest.', '`@for` needs `track`, and has an `@empty` block.'],
    solution: `@Component({
  selector: 'app-claims',
  template: \`
    <label>Search <input #q type="search" [value]="search()" (input)="search.set(q.value)" /></label>
    <label><input #o type="checkbox" [checked]="openOnly()" (change)="openOnly.set(o.checked)" /> Open only</label>
    <p>{{ openCount() }} open</p>
    <ul>
      @for (claim of visible(); track claim.id) {
        <li>{{ claim.customer }}</li>
      } @empty {
        <li>No claims match.</li>
      }
    </ul>
  \`,
})
export class Claims {
  readonly claims = input.required<Claim[]>();
  protected readonly search = signal('');
  protected readonly openOnly = signal(false);
  protected readonly openCount = computed(() => this.claims().filter((c) => c.open).length);
  protected readonly visible = computed(() => {
    const text = this.search().trim().toLowerCase();
    return this.claims().filter(
      (c) => (!this.openOnly() || c.open) && c.customer.toLowerCase().includes(text),
    );
  });
}`,
    explanation: 'Copying filtered data into a second signal with `effect` is the common mistake. `computed` cannot get out of sync, and only recalculates when something it reads has changed.',
    checklist: ['Derived values use `computed`, not `effect`', 'Tracks by id', 'Shows an empty state', 'Inputs have labels'],
  }),
  eng({
    id: 'eng-terraform-app', subject: 'Terraform', title: 'An App Service without passwords', difficulty: 'medium', industry: 'Fintech', minutes: 25,
    prompt: 'Write Terraform for an Azure Linux web app that reads secrets from Key Vault with no password stored anywhere. Name the resources you need and show how the app gets access.',
    starter: `resource "azurerm_linux_web_app" "api" {
  name                = "app-payments-\${var.environment}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id

  site_config {}

  # your code
}`,
    hints: ['The app can have its own identity in Entra ID.', 'Grant the narrowest role on the vault.'],
    solution: `resource "azurerm_linux_web_app" "api" {
  name                = "app-payments-\${var.environment}"
  resource_group_name = azurerm_resource_group.main.name
  location            = azurerm_resource_group.main.location
  service_plan_id     = azurerm_service_plan.main.id
  https_only          = true

  identity {
    type = "SystemAssigned"
  }

  site_config {}

  app_settings = {
    "Gateway__ApiKey" = "@Microsoft.KeyVault(VaultName=\${azurerm_key_vault.main.name};SecretName=gateway-key)"
  }
}

# The vault must use Azure RBAC for permissions
resource "azurerm_role_assignment" "api_reads_secrets" {
  scope                = azurerm_key_vault.main.id
  role_definition_name = "Key Vault Secrets User"
  principal_id         = azurerm_linux_web_app.api.identity[0].principal_id
}`,
    explanation: 'The managed identity replaces a stored credential. Do not put the secret value in Terraform, because it would end up in the state file.',
    checklist: ['Uses a managed identity', 'Gives read access to secrets only', 'No secret value in code or state', 'Remote state is locked and restricted'],
  }),
  eng({
    id: 'eng-pipeline', subject: 'CI/CD', title: 'A pipeline you can trust', difficulty: 'medium', industry: 'General', minutes: 20,
    prompt: 'Write a GitHub Actions workflow for a .NET API: build and test on every pull request, and deploy to Azure only from `main`. Sign in to Azure without a stored secret, and deploy exactly what was tested.',
    starter: `name: api
on:
  # your code`,
    hints: ['OpenID Connect gives the job a short-lived token.', 'Build once and pass the result to the deploy job.'],
    solution: `name: api
on:
  pull_request:
  push:
    branches: [main]

permissions:
  contents: read

jobs:
  build:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v7
      - uses: actions/setup-dotnet@v5
        with: { dotnet-version: 10.0.x }
      - run: dotnet build -c Release
      - run: dotnet test -c Release --no-build
      - run: dotnet publish src/Api -c Release --no-build -o out
      - uses: actions/upload-artifact@v7
        with: { name: api, path: out }

  deploy:
    needs: build
    if: github.event_name == 'push' && github.ref == 'refs/heads/main'
    runs-on: ubuntu-latest
    environment: production
    concurrency: production
    permissions: { id-token: write }
    steps:
      - uses: actions/download-artifact@v7
        with: { name: api, path: out }
      - uses: azure/login@v3
        with:
          client-id: \${{ vars.AZURE_CLIENT_ID }}
          tenant-id: \${{ vars.AZURE_TENANT_ID }}
          subscription-id: \${{ vars.AZURE_SUBSCRIPTION_ID }}
      - uses: azure/webapps-deploy@v3
        with: { app-name: my-api, package: out }`,
    explanation: 'The `production` environment is where you add required reviewers. Check the current major version of each action before copying, and pin third-party ones to a commit.',
    checklist: ['Tests run before deployment', 'Pull requests cannot deploy', 'Uses OIDC, not a client secret', 'Builds once', 'Permissions are minimal'],
  }),
  eng({
    id: 'eng-claims-ai', subject: 'AI', title: 'Add AI to claims handling', difficulty: 'hard', industry: 'Insurance', minutes: 30,
    prompt: 'An insurer receives 2,000 claim emails a day with photos and PDFs. They want AI to extract the policy number, date, damage type and amount, and to suggest a next step.\n\nDesign the solution. Say what AI decides, what people decide, and how you will know it works.',
    starter: `Flow:

What AI does:

What people decide:

How we measure quality:

Risks:`,
    hints: ['Which mistake costs more: a wrong payout or a slow answer?', 'An email can contain text that tries to give the model instructions.'],
    solution: `Flow: mailbox -> queue -> extract to a fixed JSON schema -> validate in code -> review screen -> claims system.

What AI does: extracts fields, points to where each value came from, and suggests a next step.

What code checks: the policy exists, the date is inside cover, and the amount is a valid number. Failures go to a person.

What people decide: every rejection and every payout. Later, small and clear claims could be automated.

How we measure quality: 300 past claims with known answers. Track accuracy per field and how often staff correct a value. Run it again on every prompt or model change.

Risks: personal data (region, retention, contract), instructions hidden in emails (the model has no tools that pay or send), bias in rejections, and an outage (the queue holds work and staff continue by hand).`,
    explanation: 'Good answers keep the model away from irreversible actions, and treat evaluation as part of the build. Start with extraction, since it saves time and is easy to verify.',
    checklist: ['A person makes harmful or final decisions', 'Output is validated by ordinary code', 'There is a test set with known answers', 'Covers personal data and prompt injection', 'Works when the model is down'],
  }),
  eng({
    id: 'eng-slow-query', subject: 'SQL Server', title: 'A query is suddenly slow', difficulty: 'hard', industry: 'Manufacturing', minutes: 20,
    prompt: 'An order report usually takes 200 ms. Since this morning it takes 40 seconds for some customers, but is fast in SSMS. Nothing was deployed. Describe how you investigate, the likely cause, and the fixes you would try in order.',
    starter: `First I check:

Likely cause:

Quick fix:

Lasting fix:`,
    hints: ['Fast for some values and slow for others is a strong clue.', 'SSMS uses different SET options, so it gets its own plan.'],
    solution: `First I check: Query Store for a plan change this morning, waits and blocking, then the actual plan. I compare estimated and actual rows.

Likely cause: parameter sniffing. The plan was compiled for a small customer and reused for a huge one. SSMS defaults to ARITHABORT ON, so it uses a separate cached plan.

Quick fix: force the last good plan in Query Store. This is quick and reversible.

Lasting fix, in order:
1. Update statistics if the estimates are wrong.
2. Add a covering index so that one plan suits everyone.
3. OPTION (RECOMPILE) if the query runs rarely.
4. Parameter Sensitive Plan optimization, SQL Server 2022 or later at compatibility level 160.`,
    explanation: 'Restarting or clearing the whole plan cache often "works", but it hides the cause and slows everything else down.',
    checklist: ['Looks at evidence before changing anything', 'Explains why SSMS differs', 'The quick fix can be undone', 'Rules out blocking'],
  }),
  eng({
    id: 'eng-queue-choice', subject: 'Messaging', title: 'Service Bus, Kafka or RabbitMQ?', difficulty: 'medium', industry: 'Booking', minutes: 20,
    prompt: 'A booking platform on Azure has three needs: confirm a booking with email and invoice, feed every price change to analytics which may replay the last 7 days, and handle one hotel\'s updates strictly in order.\n\nChoose the technology for each and give your reasons.',
    starter: `Booking confirmation:

Price changes:

Ordered hotel updates:

What I would avoid:`,
    hints: ['Is each message a job to do, or a fact to keep?', 'Order is usually needed per key, not globally.'],
    solution: `Booking confirmation: Azure Service Bus topic with one subscription each for email and invoice. It has retries, dead-lettering and nothing to operate.

Price changes: Event Hubs, which also accepts Kafka clients. Events are kept, and each reader has its own position, so replaying 7 days is normal.

Ordered hotel updates: Service Bus sessions with the hotel id as session id. If they are already in Event Hubs, use the hotel id as partition key.

What I would avoid: running RabbitMQ or Kafka ourselves without a team for it. RabbitMQ is a good choice on-premises or across clouds.`,
    explanation: 'Queues are for work that is done once and removed. Logs are for facts that several readers can replay. Most systems need both.',
    checklist: ['Separates jobs from event streams', 'Orders per key', 'Mentions dead letters and duplicates', 'Considers who will operate it'],
  }),
  eng({
    id: 'eng-node-stream', subject: 'Node.js', title: 'Import a 5 GB file', difficulty: 'medium', industry: 'Fintech', minutes: 20,
    prompt: 'This Node.js import runs out of memory on a large CSV of transactions. Rewrite it so that memory use stays flat, and insert rows in batches of 1,000.',
    starter: `const text = await readFile(path, 'utf8');
for (const line of text.split('\\n')) {
  await db.insert(parse(line));
}`,
    hints: ['`readline` works with `for await`.', 'Do not forget the last, smaller batch.'],
    solution: `import { createReadStream } from 'node:fs';
import { createInterface } from 'node:readline';

export async function importFile(path: string): Promise<number> {
  const lines = createInterface({ input: createReadStream(path), crlfDelay: Infinity });
  let batch: Transaction[] = [];
  let total = 0;

  const flush = async () => {
    if (batch.length === 0) return;
    await db.insertMany(batch);
    total += batch.length;
    batch = [];
  };

  for await (const line of lines) {
    if (!line.trim()) continue;
    batch.push(parse(line));
    if (batch.length === 1000) await flush();
  }
  await flush();
  return total;
}`,
    explanation: 'Awaiting inside the loop slows down reading to match the database. If quoted fields can contain line breaks, use a streaming CSV parser instead of `readline`.',
    checklist: ['Never holds the whole file', 'Saves the last batch', 'Can be run again without duplicates', 'Bad rows are reported, not silently skipped'],
  }),
  eng({
    id: 'eng-playwright', subject: 'Testing', title: 'Repair a flaky browser test', difficulty: 'easy', industry: 'E-commerce', minutes: 12,
    prompt: 'This Playwright test fails about once in ten runs. Explain why, and rewrite it so that it is reliable and does not break when the CSS changes.',
    starter: `test('checkout', async ({ page }) => {
  await page.goto('/cart');
  await page.click('.btn-primary.mt-4 > span');
  await page.waitForTimeout(2000);
  const text = await page.textContent('#msg');
  expect(text).toBe('Order placed');
});`,
    hints: ['A fixed wait is either too short or too long.', 'Find elements the way a user would.'],
    solution: `test('customer can place an order', async ({ page }) => {
  await page.goto('/cart');
  await page.getByRole('button', { name: 'Place order' }).click();
  await expect(page.getByRole('status')).toHaveText('Order placed');
});`,
    explanation: '`expect(locator)` retries until the text appears or time runs out. The original reads the text once, after a guess of two seconds. Role locators also show that the page is accessible.',
    checklist: ['No fixed waits', 'Uses roles or labels, not CSS classes', 'Assertion retries on its own', 'Test creates its own data'],
  }),
  eng({
    id: 'eng-hold-booking', subject: 'System design', title: 'Sell the last seat only once', difficulty: 'hard', industry: 'Booking', minutes: 30,
    prompt: 'A customer picks a seat and has 10 minutes to pay. Hundreds of people may want the same seat, across several API servers. Design the hold: the data, how a hold is taken, how it expires, and what happens if payment arrives late.',
    starter: `Data:

Taking a hold:

Expiry:

Late payment:`,
    hints: ['A single conditional update can decide the winner.', 'You do not need a timer for a hold to expire.'],
    solution: `Data: Seat(Id, Status, HeldBy, HeldUntil)

Taking a hold, in one atomic statement:
UPDATE Seat
SET Status = 'Held', HeldBy = @user, HeldUntil = DATEADD(MINUTE, 10, SYSUTCDATETIME())
WHERE Id = @seat
  AND (Status = 'Free' OR (Status = 'Held' AND HeldUntil < SYSUTCDATETIME()));
One row changed means you have it. Zero means someone else does.

Expiry: an old hold counts as free in the query above. A cleanup job is only for tidy data.

Late payment: confirm with the same kind of update, WHERE HeldBy = @user AND HeldUntil >= now. If no row changes, cancel the payment authorization and tell the customer. Authorize first and capture only after the seat is confirmed.`,
    explanation: 'The database already serializes updates to one row, so a distributed lock adds a second source of truth. Use the database clock, because API servers disagree about the time.',
    checklist: ['The winner is decided atomically', 'Expiry does not depend on a job', 'Late payment does not lose money', 'Uses one clock'],
  }),
  eng({
    id: 'eng-rag', subject: 'AI', title: 'Answer questions from medical manuals', difficulty: 'hard', industry: 'Medtech', minutes: 30,
    prompt: 'Service engineers want to ask questions about 5,000 device manuals and get an answer with its source. Design it with .NET and Azure. Cover how documents are prepared, how you search, what happens when the answer is not there, and how you test it.',
    starter: `Preparing documents:

Search:

Answering:

When there is no answer:

Testing:`,
    hints: ['Error codes such as `E-4012` are a weak spot for vector search.', 'Manuals have versions. An old one can be dangerous.'],
    solution: `Preparing documents: split by section, not by a fixed length. Keep tables whole. Store device model, version, language and page with every piece.

Search: hybrid keyword and vector search in Azure AI Search, filtered by device model and current version, then re-ranked. Keyword search finds exact codes.

Answering: give the model only the pieces found, and require a source for each statement. Show the page next to the answer.

When there is no answer: say so and show the closest sections. Never fill the gap from general knowledge.

Testing: 100 real questions with the right page. Measure search and answers separately, and include questions with no answer. Engineers can report a wrong answer.`,
    explanation: 'Most bad answers come from bad search, which is why the two are measured apart. In a medical setting, record the question, sources and model version for every answer.',
    checklist: ['Combines keyword and vector search', 'Filters by model and version', 'Shows sources', 'Refuses when nothing is found', 'Tests search separately from answers'],
  }),
  eng({
    id: 'eng-bad-release', subject: 'CI/CD', title: 'Friday: the release is failing', difficulty: 'medium', industry: 'Fintech', minutes: 15,
    prompt: 'At 16:00 a payment API was deployed. At 16:10, 8% of requests fail. The release also added a database column. You are on call. Write what you do in the first 15 minutes, and what you change in the pipeline afterwards.',
    starter: `First 5 minutes:

Next 10 minutes:

What I tell people:

Changes to the pipeline:`,
    hints: ['Restore the service first. Find the cause later.', 'Can the old version run with the new column?'],
    solution: `First 5 minutes: confirm the errors started with the release. Announce an incident with one person in charge. Roll back by swapping the deployment slot. The added column is nullable, so the old version still works. Do not roll back the database.

Next 10 minutes: check that the error rate returns to normal. Look for payments left half finished during those minutes, and list them.

What I tell people: what is affected, since when, what we did and when the next update comes. No guesses about the cause.

Changes to the pipeline: send 5% of traffic to a new version first and roll back automatically on errors. Add a smoke test for a payment. Keep database changes backward compatible. Hold a review without blame.`,
    explanation: 'Fixing forward under pressure often causes a second incident. Rolling back is only safe if every database change works with the previous version.',
    checklist: ['Restores service before finding the cause', 'Considers the database change', 'Checks for damaged payments', 'Communicates early', 'Improves the pipeline, not the person'],
  }),
  eng({
    id: 'eng-ledger', subject: 'System design', title: 'Design a wallet balance', difficulty: 'hard', industry: 'Fintech', minutes: 25,
    prompt: 'Users can add money, pay and get refunds. Auditors must be able to explain any balance, and a user must never spend the same money twice. Design the tables and the "pay" operation.',
    starter: `Tables:

Pay, step by step:

Reading the balance:

How we prove it is right:`,
    hints: ['A balance column alone cannot explain itself.', 'Money never appears or disappears. It moves.'],
    solution: `Tables:
Account(Id, Type, Balance, Currency)
Transfer(Id, IdempotencyKey unique, Reason, CreatedAt)
Entry(Id, TransferId, AccountId, Amount) - never updated or deleted. The entries of one transfer add up to 0.

Pay, step by step, in one transaction:
1. Insert Transfer. A repeated key means it was done before, so return that result.
2. UPDATE Account SET Balance = Balance - @x WHERE Id = @user AND Balance >= @x. If no row changes, there is not enough money, so roll back.
3. Add @x to the merchant account.
4. Insert two entries: -x and +x.

Reading the balance: from Account. It is a stored total of the entries.

How we prove it is right: a job checks that every transfer adds up to 0, and that each balance equals the sum of its entries. A refund is a new transfer in the other direction.`,
    explanation: 'This is double-entry bookkeeping. Amounts are whole cents or `decimal`. Always update accounts in the same order, such as by id, to avoid deadlocks.',
    checklist: ['History is append-only', 'Check and deduction happen in one statement', 'Repeated requests are safe', 'Refunds do not edit the past', 'There is a reconciliation check'],
  }),
  eng({
    id: 'eng-container-pipeline', subject: 'Docker', title: 'A smaller, safer .NET image', difficulty: 'easy', industry: 'General', minutes: 12,
    prompt: 'This image is about 1 GB, rebuilds everything on each change and runs as root. Improve it.',
    starter: `FROM mcr.microsoft.com/dotnet/sdk:10.0
WORKDIR /app
COPY . .
RUN dotnet publish src/Api -c Release -o out
CMD ["dotnet", "out/Api.dll"]`,
    hints: ['The SDK is only needed to build.', 'Copy the project file and restore before copying the code.'],
    solution: `FROM mcr.microsoft.com/dotnet/sdk:10.0 AS build
WORKDIR /src
COPY src/Api/Api.csproj src/Api/
RUN dotnet restore src/Api
COPY . .
RUN dotnet publish src/Api -c Release -o /out --no-restore

FROM mcr.microsoft.com/dotnet/aspnet:10.0
WORKDIR /app
COPY --from=build /out .
USER $APP_UID
EXPOSE 8080
ENTRYPOINT ["dotnet", "Api.dll"]`,
    explanation: 'Restore is cached until the project file changes. Add a `.dockerignore` with `bin`, `obj` and `.git`, or local build output ends up in the image.',
    checklist: ['Separate build and runtime stages', 'Package restore is cached', 'Does not run as root', 'Has a `.dockerignore`'],
  }),
  eng({
    id: 'eng-multi-tenant', subject: 'System design', title: 'One system, many clinics', difficulty: 'medium', industry: 'Medtech', minutes: 20,
    prompt: 'You sell software to 300 small clinics and 3 large hospitals. A clinic must never see data from another. Choose between one shared database, one database per customer, or a mix. Explain how you prevent leaks and how you roll out schema changes.',
    starter: `Choice and reason:

Preventing leaks:

Schema changes:

What would change my mind:`,
    hints: ['Hospitals may ask for their own keys, region or restore point.', 'One forgotten `WHERE` should not be enough to cause a leak.'],
    solution: `Choice and reason: a mix. Clinics share a database with a TenantId on every table. Each hospital gets its own database. The code is the same: a catalog maps the tenant to a connection string.

Preventing leaks, in layers: the tenant comes from the signed token, never from the URL. EF Core query filters add it to every query. SQL Server row-level security blocks anything the code forgets. Automated tests try to read another tenant's data.

Schema changes: backward-compatible migrations, applied to a test tenant, then the shared database, then the hospitals. Record the version of each database.

What would change my mind: if law or contracts require separation for every clinic, use one database each with elastic pools.`,
    explanation: 'Shared is cheap to run and hard to separate later. Separate is easy to restore for one customer and harder to operate 300 times.',
    checklist: ['Matches the choice to customer size', 'More than one layer of protection', 'Tenant does not come from user input', 'Explains rollout across databases'],
  }),
  eng({
    id: 'eng-trip-saga', subject: 'Architecture', title: 'Book a flight, hotel and car together', difficulty: 'hard', industry: 'Booking', minutes: 20,
    prompt: 'A trip needs a flight, a hotel and a car from three services with separate databases. If the car fails, the customer must not keep paying for the other two.\n\nDesign the process. Cover coordination, undoing steps, repeated messages, and what the customer sees while it runs.',
    starter: 'Steps and owner:\n\nUndo for each step:\n\nRepeated or lost messages:\n\nWhat the customer sees:\n',
    hints: ['A transaction across three services is not available. Think of a saga.', 'Which step is hardest to undo? Do it last.'],
    solution: `Steps and owner:
A Trip service runs an orchestrated saga and saves its state after every step: hold hotel, hold car, buy flight, confirm hotel and car. The flight comes last because it is the hardest to undo.

Undo for each step:
Each hold has a release command and also expires on its own. If buying the flight fails, release both holds. If a confirmation fails after the flight is bought, retry, then hand over to support with the full state.

Repeated or lost messages:
Every command carries the trip id and step name as an idempotency key, so a repeat returns the first result. Commands leave through an outbox. A timeout per step moves the saga forward or starts the undo.

What the customer sees:
"Confirming your trip" with a status that updates, then one clear result. Money is reserved at the start and captured only after everything is confirmed.`,
    explanation: 'Orchestration keeps the order in one place, which suits a process with money and undo steps. Choreography, where services react to each other’s events, is looser but hard to follow after three or four steps. The usual mistake is to forget that an undo can fail too.',
    checklist: ['State is saved, so a restart continues the process', 'Every step has an undo or an expiry', 'The hardest step to undo comes last', 'Repeats are safe', 'The customer is never left without an answer'],
  }),
  eng({
    id: 'eng-legacy-wrap', subject: 'Architecture', title: 'Replace a 20-year-old policy system', difficulty: 'hard', industry: 'Insurance', minutes: 20,
    prompt: 'An insurer wants to replace its old policy system. It has 400 tables, nightly batch jobs and nobody who knows all of it. A complete rewrite has failed once already.\n\nPlan the migration. Name the first piece you would move, how old and new run together, and how you would go back.',
    starter: 'First piece and why:\n\nRouting and boundary:\n\nData while both run:\n\nProof and way back:\n',
    hints: ['Look up the strangler fig pattern.', 'The new model should not copy the old column names. What sits between them?'],
    solution: `First piece and why:
Quotes. They are read-heavy, create no legal documents, and change often, so the business sees value early and mistakes are cheap.

Routing and boundary:
A gateway sends one feature at a time to the new service (strangler fig). An anti-corruption layer translates old codes and tables into the new model, and is the only code that knows the old names.

Data while both run:
Each piece of data has exactly one owner. While the old system owns policies, the new one reads a copy filled by change data capture. Ownership moves per feature. Never write to both from the application.

Proof and way back:
Run both in parallel and compare results on real traffic before switching. Move 5% of agents first. A gateway setting goes back in minutes. Delete the old part when it has had no traffic for an agreed time.`,
    explanation: 'Small moves keep the business running and give proof early. The dangerous part is data, not code: two systems that both write the same record will disagree, and then nobody knows which one is right.',
    checklist: ['The first piece is small and useful', 'Old names do not leak into the new model', 'One owner for each piece of data', 'Results are compared before switching', 'There is a tested way back'],
  }),
  eng({
    id: 'eng-monolith-split', subject: 'Architecture', title: 'Do we need microservices?', difficulty: 'medium', industry: 'E-commerce', minutes: 15,
    prompt: 'A team of nine runs one .NET application. Releases happen every two weeks because changes in checkout break the warehouse screens. A manager proposes twelve microservices.\n\nWrite your recommendation: what the real problem is, what you would do first, and when you would split out a service.',
    starter: 'The real problem:\n\nRecommendation:\n\nWhen to split a service:\n\nCosts to be honest about:\n',
    hints: ['Would a network call between checkout and warehouse remove the coupling?', 'Conway’s law: how many teams are there?'],
    solution: `The real problem:
Hidden coupling and slow releases, not the single deployment. Checkout and warehouse share tables and classes, and there are too few tests to release with confidence.

Recommendation:
A modular monolith. Give each area its own project and database schema, allow calls only through a small public interface or in-process events, and enforce this with architecture tests in the pipeline. Add automated tests and release daily behind feature flags.

When to split a service:
When a module needs its own scaling, release rhythm, security boundary or team, and its interface has been stable for some months. Warehouse import is the likely first one.

Costs to be honest about:
Nine people would run twelve pipelines, twelve sets of alerts and calls that can fail. Joins become API calls, and transactions become sagas.`,
    explanation: 'Splitting coupled code gives a distributed monolith: the same coupling plus network failures. Clear modules fix the cause and are also the preparation needed if you split later.',
    checklist: ['Names coupling as the cause', 'Boundaries are enforced by tools, not only agreed', 'Gives measurable reasons to split', 'Compares running costs with team size'],
  }),
  eng({
    id: 'eng-webhooks', subject: 'Architecture', title: 'Receive payment webhooks safely', difficulty: 'medium', industry: 'Fintech', minutes: 15,
    prompt: 'A payment provider calls your endpoint when a payment succeeds, fails or is refunded. It retries for three days, sometimes sends the same event twice, and does not promise the order.\n\nDesign the endpoint and the processing behind it.',
    starter: 'Endpoint:\n\nDuplicates and order:\n\nProcessing and failures:\n\nMissed events:\n',
    hints: ['How long should the provider wait for your answer?', 'What if `refunded` arrives before `succeeded`?'],
    solution: `Endpoint:
Check the signature over the raw body and reject old timestamps. Save the event, return 200 at once, and do nothing else in the request.

Duplicates and order:
A unique index on the provider’s event id makes a second insert harmless. For order, do not trust arrival: treat the event as a hint and read the payment’s current state from the provider, or apply it only if its version is newer.

Processing and failures:
A worker handles saved events, with retries and growing delays, then a dead-letter list with an alert. The state change and any outgoing message are saved in one transaction (outbox).

Missed events:
A daily job compares yesterday’s payments with the provider’s report and repairs differences. Webhooks are fast but never the only source of truth.`,
    explanation: 'Slow work inside the request leads to timeouts, which cause retries and more duplicates. The unique index is safer than checking first and then inserting, because two copies can arrive at the same moment.',
    checklist: ['The signature is checked on the raw body', 'Answers fast and works later', 'Duplicates are stopped by the database', 'Order is not assumed', 'Differences are found and repaired'],
  }),
];

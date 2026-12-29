import type { Exercise } from '../../shared/model.ts';

const cs = (e: Omit<Exercise, 'track'>): Exercise => ({ ...e, track: 'csharp' });

export const CSHARP_TASKS: Exercise[] = [
  cs({
    id: 'cs-expiring-policies', subject: 'LINQ', title: 'Policies about to expire', difficulty: 'easy', industry: 'Insurance', minutes: 10,
    prompt: 'Agents need a renewal list. From `policies`, take active ones that end within the next 30 days, including today and day 30. Group them by agent, and return each agent with their policy count and total premium, highest premium first.',
    starter: `record Policy(string Number, string Agent, bool IsActive, DateOnly EndsOn, decimal Premium);
record RenewalSummary(string Agent, int Count, decimal Premium);

static List<RenewalSummary> Renewals(IEnumerable<Policy> policies, DateOnly today)
{
    // your code
}`,
    hints: ['Calculate the last date before the query.', '`GroupBy` followed by `Select` gives one result per agent.'],
    solution: `static List<RenewalSummary> Renewals(IEnumerable<Policy> policies, DateOnly today)
{
    var last = today.AddDays(30);
    return policies
        .Where(p => p.IsActive && p.EndsOn >= today && p.EndsOn <= last)
        .GroupBy(p => p.Agent)
        .Select(g => new RenewalSummary(g.Key, g.Count(), g.Sum(p => p.Premium)))
        .OrderByDescending(s => s.Premium)
        .ToList();
}`,
    explanation: 'Passing `today` in makes the method testable. In an app, get it from `TimeProvider`.',
    checklist: ['Both ends of the date range are included', 'Filters before grouping', 'Does not call `DateTime.Now` inside', 'Uses `decimal` for money'],
  }),
  cs({
    id: 'cs-n-plus-one', subject: 'EF Core', title: 'Fix an N+1 query', difficulty: 'medium', industry: 'Booking', minutes: 15,
    prompt: 'This endpoint sends one query for the bookings, then one more for every booking. Rewrite it so that it sends a single query and reads only the columns it needs.',
    starter: `var bookings = await db.Bookings
    .Where(b => b.StartsOn >= from)
    .ToListAsync(ct);

var result = new List<BookingRow>();
foreach (var b in bookings)
{
    var guest = await db.Guests.FindAsync([b.GuestId], ct);
    var paid = await db.Payments.Where(p => p.BookingId == b.Id).SumAsync(p => p.Amount, ct);
    result.Add(new BookingRow(b.Id, guest!.Name, b.Total - paid));
}`,
    hints: ['Move the work into a `Select` before `ToListAsync`.', 'Navigation properties can be used inside the projection.'],
    solution: `var result = await db.Bookings
    .Where(b => b.StartsOn >= from)
    .Select(b => new BookingRow(
        b.Id,
        b.Guest.Name,
        b.Total - b.Payments.Sum(p => p.Amount)))
    .ToListAsync(ct);`,
    explanation: 'A projection needs neither `Include` nor `AsNoTracking`, since EF Core only tracks entities. With 200 bookings, the original sends 401 queries.',
    checklist: ['Exactly one database round trip', 'Projects to a DTO instead of loading entities', 'Passes the cancellation token'],
  }),
  cs({
    id: 'cs-idempotent-payment', subject: 'ASP.NET Core', title: 'Make a payment endpoint idempotent', difficulty: 'hard', industry: 'Fintech', minutes: 25,
    prompt: 'A mobile app retries `POST /payments` when the network drops, and customers get charged twice. Design the endpoint so that the same `Idempotency-Key` header never charges twice, even when two requests arrive at the same moment.',
    starter: `app.MapPost("/payments", async (
    [FromHeader(Name = "Idempotency-Key")] string key,
    PaymentRequest request, AppDb db, IPaymentGateway gateway, CancellationToken ct) =>
{
    // your code
});`,
    hints: ['Checking and then inserting has a race. What can the database guarantee?', 'Record the attempt before calling the gateway.'],
    solution: `app.MapPost("/payments", async (
    [FromHeader(Name = "Idempotency-Key")] string key,
    PaymentRequest request, AppDb db, IPaymentGateway gateway, CancellationToken ct) =>
{
    // Unique index on Payment.IdempotencyKey
    var payment = new Payment(key, request.Amount, PaymentStatus.Pending);
    db.Payments.Add(payment);
    try
    {
        await db.SaveChangesAsync(ct);
    }
    catch (DbUpdateException ex) when (ex.IsUniqueViolation()) // your helper: SQL Server 2601 / 2627
    {
        db.ChangeTracker.Clear();
        var existing = await db.Payments.SingleAsync(p => p.IdempotencyKey == key, ct);
        if (existing.Amount != request.Amount) return Results.UnprocessableEntity();
        return existing.Status == PaymentStatus.Pending
            ? Results.Conflict("Payment is still being processed")
            : Results.Ok(existing.ToResponse());
    }

    // The gateway gets the same key, so a retry there is safe too.
    // Do not cancel after this point: the charge may already have happened.
    var charge = await gateway.ChargeAsync(key, request.Amount, CancellationToken.None);
    payment.Complete(charge.Id, charge.Succeeded);
    await db.SaveChangesAsync(CancellationToken.None);
    return Results.Ok(payment.ToResponse());
});`,
    explanation: 'The unique index settles the race. If the process dies after the charge, the row stays `Pending`, so a background job must ask the gateway what happened.',
    checklist: ['A unique constraint decides the race, not an `if`', 'The attempt is saved before the external call', 'A reused key with different data is rejected', 'There is a plan for payments stuck in `Pending`'],
  }),
  cs({
    id: 'cs-async-pitfalls', subject: 'Async', title: 'Find four async mistakes', difficulty: 'medium', industry: 'General', minutes: 12,
    prompt: 'This service freezes under load, and sometimes an error takes the whole process down. Find four problems and rewrite it.',
    starter: `public class ReportService(IHttpClientFactory factory, IMailer mailer)
{
    public string GetReport(int id)
    {
        var client = new HttpClient();
        return client.GetStringAsync($"https://reports/{id}").Result;
    }

    public async void SendAll(List<int> ids)
    {
        ids.ForEach(async id => await mailer.SendAsync(GetReport(id)));
    }
}`,
    hints: ['What does `.Result` do to a thread pool thread?', 'Who sees an exception thrown in an `async void` method?'],
    solution: `public class ReportService(IHttpClientFactory factory, IMailer mailer)
{
    public async Task<string> GetReportAsync(int id, CancellationToken ct)
    {
        var client = factory.CreateClient("reports");
        return await client.GetStringAsync($"https://reports/{id}", ct);
    }

    public Task SendAllAsync(IEnumerable<int> ids, CancellationToken ct) =>
        Parallel.ForEachAsync(ids,
            new ParallelOptions { MaxDegreeOfParallelism = 4, CancellationToken = ct },
            async (id, token) => await mailer.SendAsync(await GetReportAsync(id, token), token));
}`,
    explanation: 'The four problems: `.Result` blocks threads and starves the pool, `async void` exceptions crash the process, `List.ForEach` with an async lambda is also `async void`, and a new `HttpClient` per call exhausts sockets.',
    checklist: ['No `.Result` or `.Wait()`', 'No `async void`, including lambdas', 'Uses `IHttpClientFactory`', 'Parallel work has a limit', 'Accepts a cancellation token'],
  }),
  cs({
    id: 'cs-premium-rules', subject: 'Pattern matching', title: 'Premium rules with a switch expression', difficulty: 'easy', industry: 'Insurance', minutes: 12,
    prompt: 'Calculate a motor premium factor. Under 25 with any accident: 2.0. Under 25: 1.5. Three or more accidents: 1.8. Age 65 or over: 1.2. Everyone else: 1.0. The first matching rule wins.\n\nUse one switch expression.',
    starter: `record Driver(int Age, int Accidents);

static decimal Factor(Driver driver) =>
    // your code`,
    hints: ['Property patterns can use `<` and `>=`.', 'Order the arms from most to least specific.'],
    solution: `static decimal Factor(Driver driver) => driver switch
{
    { Age: < 25, Accidents: > 0 } => 2.0m,
    { Age: < 25 }                 => 1.5m,
    { Accidents: >= 3 }           => 1.8m,
    { Age: >= 65 }                => 1.2m,
    _                             => 1.0m,
};`,
    explanation: 'The code reads like the rule sheet, so a business analyst can check it. The compiler reports an arm that can never be reached.',
    checklist: ['Rule order matches the text', 'Uses `decimal` literals', 'Boundaries at 25, 65 and 3 are right'],
  }),
  cs({
    id: 'cs-outbox', subject: 'Messaging', title: 'Do not lose events: the outbox', difficulty: 'hard', industry: 'E-commerce', minutes: 25,
    prompt: 'This code saves an order, then publishes an event. If the process stops in between, the warehouse never hears about the order. Redesign it with an outbox, and describe the background publisher.',
    starter: `db.Orders.Add(order);
await db.SaveChangesAsync(ct);
await bus.PublishAsync(new OrderPlaced(order.Id), ct);`,
    hints: ['Which two writes must succeed or fail together?', 'The publisher may send a message twice. Who deals with that?'],
    solution: `// Same transaction: both rows are saved, or neither is.
db.Orders.Add(order);
db.Outbox.Add(OutboxMessage.From(new OrderPlaced(order.Id)));
await db.SaveChangesAsync(ct);

// Runs in a BackgroundService
async Task PublishBatchAsync(CancellationToken ct)
{
    var batch = await db.Outbox
        .Where(m => m.SentAt == null)
        .OrderBy(m => m.Id)
        .Take(50)
        .ToListAsync(ct);

    foreach (var message in batch)
    {
        await bus.PublishAsync(message.ToEvent(), messageId: message.Id, ct);
        message.SentAt = clock.GetUtcNow();
        await db.SaveChangesAsync(ct);
    }
}`,
    explanation: 'The outbox gives at-least-once delivery. A crash between publishing and saving `SentAt` sends the event again, so consumers must ignore message ids they have seen. MassTransit includes a ready-made outbox for EF Core.',
    checklist: ['Order and event are saved in one transaction', 'Consumers handle duplicates', 'Says what happens with several publisher instances', 'Old rows are cleaned up'],
  }),
  cs({
    id: 'cs-top-products', subject: 'LINQ', title: 'Best seller in each category', difficulty: 'medium', industry: 'E-commerce', minutes: 12,
    prompt: 'From order lines, find the product with the highest revenue in each category. On a tie, choose the first name alphabetically. Return the category, product and revenue, ordered by category.',
    starter: `record Line(string Category, string Product, int Quantity, decimal Price);
record Best(string Category, string Product, decimal Revenue);

static List<Best> BestSellers(IEnumerable<Line> lines)
{
    // your code
}`,
    hints: ['Group by category and product together first.', 'Then group those totals by category.'],
    solution: `static List<Best> BestSellers(IEnumerable<Line> lines) =>
    lines
        .GroupBy(l => (l.Category, l.Product))
        .Select(g => new Best(g.Key.Category, g.Key.Product, g.Sum(l => l.Quantity * l.Price)))
        .GroupBy(b => b.Category)
        .Select(g => g
            .OrderByDescending(b => b.Revenue)
            .ThenBy(b => b.Product, StringComparer.Ordinal)
            .First())
        .OrderBy(b => b.Category, StringComparer.Ordinal)
        .ToList();`,
    explanation: 'Two groupings are needed: one to total each product, one to compare them. `MaxBy` is shorter, but it does not make the tie rule visible.',
    checklist: ['Totals revenue across several lines of one product', 'The tie rule is explicit', 'Result order is defined'],
  }),
  cs({
    id: 'cs-channel', subject: 'Concurrency', title: 'Buffer sensor data with a channel', difficulty: 'hard', industry: 'Manufacturing', minutes: 25,
    prompt: 'Machines send thousands of readings per second, and saving each one is too slow. Use a bounded `Channel<Reading>` with one consumer that saves batches of up to 500, or whatever has arrived after one second.\n\nDecide what happens when the buffer is full.',
    starter: `public sealed class ReadingWriter(IReadingStore store) : BackgroundService
{
    public ValueTask EnqueueAsync(Reading reading, CancellationToken ct) =>
        throw new NotImplementedException();

    protected override Task ExecuteAsync(CancellationToken stoppingToken) =>
        throw new NotImplementedException();
}`,
    hints: ['`BoundedChannelFullMode.Wait` makes producers slow down.', 'A linked token with `CancelAfter` limits how long you collect.'],
    solution: `public sealed class ReadingWriter(IReadingStore store) : BackgroundService
{
    private readonly Channel<Reading> _channel = Channel.CreateBounded<Reading>(
        new BoundedChannelOptions(10_000) { SingleReader = true, FullMode = BoundedChannelFullMode.Wait });

    public ValueTask EnqueueAsync(Reading reading, CancellationToken ct) =>
        _channel.Writer.WriteAsync(reading, ct);

    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        var batch = new List<Reading>(500);
        while (await _channel.Reader.WaitToReadAsync(CancellationToken.None))
        {
            using var window = new CancellationTokenSource(TimeSpan.FromSeconds(1));
            try
            {
                while (batch.Count < 500)
                    batch.Add(await _channel.Reader.ReadAsync(window.Token));
            }
            catch (OperationCanceledException) { /* the second is over */ }
            catch (ChannelClosedException) { /* save what is left */ }

            await store.SaveAsync(batch, CancellationToken.None);
            batch.Clear();
        }
    }

    public override async Task StopAsync(CancellationToken ct)
    {
        _channel.Writer.TryComplete(); // the loop drains the channel, then ends
        await (ExecuteTask ?? Task.CompletedTask).WaitAsync(ct);
        await base.StopAsync(ct);
    }
}`,
    explanation: '`Wait` gives backpressure. `DropOldest` suits live gauges where only the newest value matters. An unbounded channel just moves the problem into memory.',
    checklist: ['The channel is bounded and the full mode is a decision', 'A small batch is still saved after a second', 'Shutdown saves what is left', 'Failed saves have a plan'],
  }),
  cs({
    id: 'cs-test-discount', subject: 'Testing', title: 'Test code that depends on time', difficulty: 'medium', industry: 'Booking', minutes: 15,
    prompt: 'A last-minute discount of 20% applies when a trip starts in less than 48 hours. The code uses `DateTime.UtcNow`, so nobody can test the boundary. Make it testable and write the xUnit tests that matter.',
    starter: `public class PriceService
{
    public decimal Price(decimal basePrice, DateTimeOffset startsAt)
    {
        if (startsAt - DateTime.UtcNow < TimeSpan.FromHours(48))
            return basePrice * 0.8m;
        return basePrice;
    }
}`,
    hints: ['.NET has `TimeProvider`, and a `FakeTimeProvider` for tests.', 'What price should a trip that has already started have?'],
    solution: `public class PriceService(TimeProvider clock)
{
    public decimal Price(decimal basePrice, DateTimeOffset startsAt)
    {
        var left = startsAt - clock.GetUtcNow();
        if (left < TimeSpan.Zero)
            throw new ArgumentException("The trip has already started.", nameof(startsAt));
        return left < TimeSpan.FromHours(48) ? basePrice * 0.8m : basePrice;
    }
}

public class PriceServiceTests
{
    private static readonly DateTimeOffset Now = new(2026, 7, 1, 12, 0, 0, TimeSpan.Zero);
    private readonly PriceService _service = new(new FakeTimeProvider(Now));

    [Theory]
    [InlineData(0, 80)]
    [InlineData(47, 80)]
    [InlineData(48, 100)]
    [InlineData(72, 100)]
    public void Applies_discount_under_48_hours(int hours, int expected) =>
        Assert.Equal(expected, _service.Price(100m, Now.AddHours(hours)));

    [Fact]
    public void Rejects_a_trip_that_has_started() =>
        Assert.Throws<ArgumentException>(() => _service.Price(100m, Now.AddMinutes(-1)));
}`,
    explanation: 'Testing exactly 48 hours is the point, because `<` and `<=` look the same everywhere else. The original also gave a discount for trips in the past.',
    checklist: ['Time is injected', 'Tests the exact boundary', 'Handles trips in the past', 'Test names describe behaviour'],
  }),
  cs({
    id: 'cs-specification', subject: 'EF Core', title: 'Search with optional filters', difficulty: 'medium', industry: 'Medtech', minutes: 15,
    prompt: 'Build a patient search with optional filters for last name prefix, clinic and minimum age, plus paging. Only filters that are set should appear in the SQL. Return the page and the total count.',
    starter: `record PatientFilter(string? LastName, int? ClinicId, int? MinAge, int Page = 1, int Size = 20);

static async Task<(List<PatientRow> Rows, int Total)> SearchAsync(
    AppDb db, PatientFilter filter, DateOnly today, CancellationToken ct)
{
    // your code
}`,
    hints: ['`IQueryable` can be built step by step.', 'Turn the minimum age into a latest birth date, so an index can be used.'],
    solution: `static async Task<(List<PatientRow> Rows, int Total)> SearchAsync(
    AppDb db, PatientFilter filter, DateOnly today, CancellationToken ct)
{
    IQueryable<Patient> query = db.Patients;

    if (!string.IsNullOrWhiteSpace(filter.LastName))
        query = query.Where(p => p.LastName.StartsWith(filter.LastName));
    if (filter.ClinicId is { } clinicId)
        query = query.Where(p => p.ClinicId == clinicId);
    if (filter.MinAge is { } age)
    {
        var bornBy = today.AddYears(-age);
        query = query.Where(p => p.BornOn <= bornBy);
    }

    var total = await query.CountAsync(ct);
    var size = Math.Clamp(filter.Size, 1, 100);
    var rows = await query
        .OrderBy(p => p.LastName).ThenBy(p => p.Id)
        .Skip((Math.Max(filter.Page, 1) - 1) * size)
        .Take(size)
        .Select(p => new PatientRow(p.Id, p.LastName, p.BornOn))
        .ToListAsync(ct);

    return (rows, total);
}`,
    explanation: 'Sorting by name alone is not stable, so rows can repeat or vanish between pages. Adding `Id` fixes that. In medical systems, also record who searched for whom.',
    checklist: ['Unset filters are left out of the SQL', 'Order is unique', 'Page size has a maximum', 'The age filter does not calculate on the column'],
  }),
  cs({
    id: 'cs-missing-invoices', subject: 'LINQ', title: 'Reconcile invoices and payments', difficulty: 'medium', industry: 'Fintech', minutes: 15,
    prompt: 'Finance needs every invoice that is not fully paid. An invoice may have no payments or several. Return the invoice number and the amount still open, largest first.\n\nDo not search the payment list again for every invoice.',
    starter: `record Invoice(string Number, decimal Total);
record Payment(string InvoiceNumber, decimal Amount);
record OpenItem(string Number, decimal Open);

static List<OpenItem> OpenItems(List<Invoice> invoices, List<Payment> payments)
{
    // your code
}`,
    hints: ['Total the payments per invoice first.', 'What should happen when an invoice has no payments?'],
    solution: `static List<OpenItem> OpenItems(List<Invoice> invoices, List<Payment> payments)
{
    var paid = payments
        .GroupBy(p => p.InvoiceNumber)
        .ToDictionary(g => g.Key, g => g.Sum(p => p.Amount));

    return invoices
        .Select(i => new OpenItem(i.Number, i.Total - paid.GetValueOrDefault(i.Number)))
        .Where(o => o.Open > 0)
        .OrderByDescending(o => o.Open)
        .ToList();
}`,
    explanation: 'The dictionary makes this O(n + m). `payments.Where(...)` inside `Select` is O(n × m), and nobody notices until month end.',
    checklist: ['Invoices without payments are included', 'Payments are totalled once', 'Overpaid invoices are left out'],
  }),
  cs({
    id: 'cs-login-streak', subject: 'LINQ', title: 'Three failed logins in a row', difficulty: 'hard', industry: 'Security', minutes: 20,
    prompt: 'Find users with at least three failed logins in a row, with no success between them. Attempts are in one list, in any order. Return user names in alphabetical order.',
    starter: `record Attempt(string User, DateTimeOffset At, bool Success);

static List<string> Suspicious(IEnumerable<Attempt> attempts)
{
    // your code
}`,
    hints: ['Group by user, then sort by time.', 'A counter that resets on success is enough.'],
    solution: `static List<string> Suspicious(IEnumerable<Attempt> attempts) =>
    attempts
        .GroupBy(a => a.User)
        .Where(g => HasRun(g.OrderBy(a => a.At), 3))
        .Select(g => g.Key)
        .Order(StringComparer.Ordinal)
        .ToList();

static bool HasRun(IEnumerable<Attempt> ordered, int length)
{
    var failures = 0;
    foreach (var attempt in ordered)
    {
        failures = attempt.Success ? 0 : failures + 1;
        if (failures == length) return true;
    }
    return false;
}`,
    explanation: 'LINQ is good at sets and poor at "in a row". A small loop is clearer than a clever `Aggregate`, and it stops early.',
    checklist: ['Sorts by time within each user', 'A success resets the count', 'Stops as soon as a run is found'],
  }),
  cs({
    id: 'cs-bulk-update', subject: 'EF Core', title: 'Expire 200,000 quotes', difficulty: 'easy', industry: 'Insurance', minutes: 10,
    prompt: 'A nightly job loads all old quotes, sets `Status` to `Expired` and saves. It takes 15 minutes and a lot of memory. Rewrite it as one statement, and name two things that this approach skips.',
    starter: `var quotes = await db.Quotes
    .Where(q => q.Status == QuoteStatus.Open && q.ValidUntil < today)
    .ToListAsync(ct);

foreach (var quote in quotes)
{
    quote.Status = QuoteStatus.Expired;
    quote.ChangedAt = now;
}
await db.SaveChangesAsync(ct);`,
    hints: ['EF Core can send an `UPDATE` without loading entities.', 'What normally happens inside `SaveChanges`?'],
    solution: `var changed = await db.Quotes
    .Where(q => q.Status == QuoteStatus.Open && q.ValidUntil < today)
    .ExecuteUpdateAsync(s => s
        .SetProperty(q => q.Status, QuoteStatus.Expired)
        .SetProperty(q => q.ChangedAt, now), ct);

logger.LogInformation("Expired {Count} quotes", changed);

// Skipped: SaveChanges interceptors and events (audit, outbox),
// and entities already tracked by this DbContext keep their old values.`,
    explanation: '`ExecuteUpdateAsync` runs at once, not at `SaveChanges`. For very large tables, update in batches to keep locks short.',
    checklist: ['One UPDATE, no loading', 'Names skipped interceptors or events', 'Names stale tracked entities', 'Sets `ChangedAt` by hand'],
  }),
  cs({
    id: 'cs-concurrency', subject: 'EF Core', title: 'Two nurses edit one record', difficulty: 'medium', industry: 'Medtech', minutes: 18,
    prompt: 'Two nurses open the same care plan. Both save, and the first change disappears without a warning. Use optimistic concurrency so that the second nurse is told. Show the mapping and the endpoint.',
    starter: `public class CarePlan
{
    public int Id { get; set; }
    public string Notes { get; set; } = "";
}

app.MapPut("/care-plans/{id:int}", async (int id, UpdateCarePlan body, AppDb db, CancellationToken ct) =>
{
    var plan = await db.CarePlans.FindAsync([id], ct);
    plan!.Notes = body.Notes;
    await db.SaveChangesAsync(ct);
    return Results.NoContent();
});`,
    hints: ['SQL Server has a column type that changes on every update.', 'The version must come from what the nurse saw, not from a fresh read.'],
    solution: `public class CarePlan
{
    public int Id { get; set; }
    public string Notes { get; set; } = "";
    [Timestamp] public byte[] Version { get; set; } = [];
}

app.MapPut("/care-plans/{id:int}", async (int id, UpdateCarePlan body, AppDb db, CancellationToken ct) =>
{
    var plan = await db.CarePlans.FindAsync([id], ct);
    if (plan is null) return Results.NotFound();

    db.Entry(plan).Property(p => p.Version).OriginalValue = body.Version; // what the user saw
    plan.Notes = body.Notes;
    try
    {
        await db.SaveChangesAsync(ct);
        return Results.NoContent();
    }
    catch (DbUpdateConcurrencyException)
    {
        return Results.Conflict("Someone else changed this plan. Reload it and try again.");
    }
});`,
    explanation: 'The key line sets `OriginalValue`. Without it, EF compares with the version it read a moment ago, so the check nearly always passes.',
    checklist: ['Uses `rowversion`', 'The client sends back the version it loaded', 'Sets the original value', 'Returns 409 with a useful message'],
  }),
  cs({
    id: 'cs-strategy', subject: 'Design patterns', title: 'Replace a growing switch', difficulty: 'medium', industry: 'Insurance', minutes: 12,
    prompt: 'Premiums are calculated in one `switch` on product type, and every new product changes that file. Redesign it with the strategy pattern: one class for each product, found through dependency injection.\n\nShow the interface, two products, the calculator and the registration. An unknown product must give a clear error.',
    starter: `public decimal Calculate(Policy policy) => policy.Product switch
{
    "motor" => policy.Value * 0.04m + (policy.DriverAge < 25 ? 200 : 0),
    "home"  => policy.Value * 0.002m,
    _ => 0
};`,
    hints: ['Each strategy can say which product it handles.', 'Dependency injection can give you every registered `IEnumerable<IPremiumRule>`.'],
    solution: `public interface IPremiumRule
{
    string Product { get; }
    decimal Calculate(Policy policy);
}

public sealed class MotorRule : IPremiumRule
{
    public string Product => "motor";
    public decimal Calculate(Policy p) => p.Value * 0.04m + (p.DriverAge < 25 ? 200 : 0);
}

public sealed class HomeRule : IPremiumRule
{
    public string Product => "home";
    public decimal Calculate(Policy p) => p.Value * 0.002m;
}

public sealed class PremiumCalculator(IEnumerable<IPremiumRule> rules)
{
    private readonly Dictionary<string, IPremiumRule> _rules = rules.ToDictionary(r => r.Product);

    public decimal Calculate(Policy policy) =>
        _rules.TryGetValue(policy.Product, out var rule)
            ? rule.Calculate(policy)
            : throw new NotSupportedException($"No premium rule for '{policy.Product}'.");
}

services.AddSingleton<IPremiumRule, MotorRule>();
services.AddSingleton<IPremiumRule, HomeRule>();
services.AddSingleton<PremiumCalculator>();`,
    explanation: 'New products become new files with their own tests. `ToDictionary` also fails at once if two rules claim the same product. For two short cases that never change, the original switch is better: a pattern has to pay for its extra types.',
    checklist: ['Each product can be tested alone', 'Adding a product does not change the calculator', 'An unknown product fails instead of returning 0', 'You can say when a switch would be better'],
  }),
  cs({
    id: 'cs-decorator', subject: 'Design patterns', title: 'Add caching without touching the client', difficulty: 'medium', industry: 'Fintech', minutes: 12,
    prompt: '`IRateClient` calls a slow exchange-rate service. Add a 5-minute cache with the decorator pattern, without changing `HttpRateClient` or any code that uses the interface.\n\nShow the decorator and how to register it with only the built-in container.',
    starter: `public interface IRateClient
{
    Task<decimal> GetAsync(string pair, CancellationToken ct);
}

public sealed class HttpRateClient(HttpClient http) : IRateClient { /* exists */ }`,
    hints: ['The decorator implements the same interface and also receives one.', 'Register the inner client as its own type, then build the decorator in a factory.'],
    solution: `public sealed class CachedRateClient(IRateClient inner, HybridCache cache) : IRateClient
{
    private static readonly HybridCacheEntryOptions Options = new() { Expiration = TimeSpan.FromMinutes(5) };

    public async Task<decimal> GetAsync(string pair, CancellationToken ct) =>
        await cache.GetOrCreateAsync(
            $"rate:{pair}",
            async token => await inner.GetAsync(pair, token),
            Options,
            cancellationToken: ct);
}

services.AddHybridCache();
services.AddHttpClient<HttpRateClient>();
services.AddTransient<IRateClient>(sp => new CachedRateClient(
    sp.GetRequiredService<HttpRateClient>(),
    sp.GetRequiredService<HybridCache>()));`,
    explanation: '`HybridCache` lets one caller load a missing key while the others wait, which a simple `IMemoryCache` check does not. If the decorator asked the container for `IRateClient`, it would request itself forever.',
    checklist: ['Same interface, and the original class is unchanged', 'The cache key includes the currency pair', 'Many callers at once cause one request', 'The registration does not resolve itself'],
  }),
];

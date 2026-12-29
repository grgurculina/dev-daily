import { completeAnyWord, completeFromList, snippetCompletion, type Completion, type CompletionContext, type CompletionSource } from '@codemirror/autocomplete';
import type { SQLNamespace } from '@codemirror/lang-sql';

const words = (type: string, list: string): Completion[] => list.split(' ').map((label) => ({ label, type }));

/** Members after a dot, everything else at the start of a word. */
function source(members: Completion[], globals: Completion[]): CompletionSource {
  return (context: CompletionContext) => {
    const dot = context.matchBefore(/\.\w*$/);
    if (dot) {
      // A number such as 1.5 is not a member access.
      if (/\d$/.test(context.state.sliceDoc(Math.max(0, dot.from - 1), dot.from)) && !dot.text.slice(1)) return null;
      return { from: dot.from + 1, options: members, validFor: /^\w*$/ };
    }
    const word = context.matchBefore(/[A-Za-z_]\w*$/);
    if (!word && !context.explicit) return null;
    return { from: word?.from ?? context.pos, options: globals, validFor: /^\w*$/ };
  };
}

/** Methods that take a lambda get one, with the cursor inside. */
const lambda = (names: string, body: string, detail: string) =>
  names.split(' ').map((name) => snippetCompletion(`${name}(\${x} => \${${body}})`, { label: name, type: 'method', detail }));
const call = (names: string, detail: string) =>
  names.split(' ').map((name) => snippetCompletion(`${name}(\${})`, { label: name, type: 'method', detail }));

const csharp = source(
  [
    ...lambda('Where Any All First FirstOrDefault Single SingleOrDefault Last LastOrDefault Count SkipWhile TakeWhile', 'condition', 'LINQ'),
    ...lambda('Select SelectMany GroupBy OrderBy OrderByDescending ThenBy ThenByDescending Sum Min Max Average MinBy MaxBy DistinctBy ToDictionary ToLookup CountBy', 'value', 'LINQ'),
    ...call('Join LeftJoin GroupJoin Zip Aggregate Concat Union Intersect Except Skip Take Chunk Append Contains', 'LINQ'),
    ...words('method', 'ToList() ToArray() ToHashSet() Distinct() Order() OrderDescending() Reverse() AsEnumerable() Index()'),
    ...lambda('Include ThenInclude AnyAsync FirstOrDefaultAsync SingleAsync SingleOrDefaultAsync SumAsync', 'value', 'EF Core'),
    ...call('ToListAsync CountAsync SaveChangesAsync FindAsync ExecuteDeleteAsync ExecuteUpdateAsync SetProperty', 'EF Core'),
    ...words('method', 'AsNoTracking() AsSplitQuery()'),
    ...call('Add AddRange Remove TryGetValue GetValueOrDefault ContainsKey Enqueue Dequeue Push Pop Equals CompareTo', 'method'),
    ...call('StartsWith EndsWith Split Replace Substring IndexOf PadLeft PadRight', 'string'),
    ...words('method', 'Trim() ToUpperInvariant() ToLowerInvariant() ToString()'),
    ...call('AddDays AddMonths AddYears AddHours AddMinutes', 'date'),
    ...words('property', 'Key Value Values Keys Length Count Result Now UtcNow Today'),
  ],
  [
    ...words('keyword', 'abstract as async await base bool break case catch class const continue decimal default delegate do double else enum false finally for foreach get global if in init int interface internal is lock long nameof namespace new not null object operator or out override params private protected public readonly record ref required return sealed set static string struct switch this throw true try typeof using var virtual void when where while with yield'),
    ...words('type', 'List Dictionary HashSet Queue Stack PriorityQueue IEnumerable IReadOnlyList IQueryable Task ValueTask CancellationToken CancellationTokenSource DateOnly DateTimeOffset TimeSpan TimeProvider Guid Math StringComparer StringBuilder Results ILogger HttpClient DbContext DbSet Channel Parallel Enumerable Console ArgumentException InvalidOperationException OperationCanceledException'),
    snippetCompletion('foreach (var ${item} in ${items})\n{\n\t${}\n}', { label: 'foreach', type: 'keyword', detail: 'loop', boost: 2 }),
    snippetCompletion('for (var ${i} = 0; ${i} < ${count}; ${i}++)\n{\n\t${}\n}', { label: 'for', type: 'keyword', detail: 'loop', boost: 2 }),
    snippetCompletion('if (${condition})\n{\n\t${}\n}', { label: 'if', type: 'keyword', detail: 'block', boost: 2 }),
    snippetCompletion('try\n{\n\t${}\n}\ncatch (${Exception} ex)\n{\n\t\n}', { label: 'try', type: 'keyword', detail: 'try / catch', boost: 2 }),
    snippetCompletion('${value} switch\n{\n\t${pattern} => ${result},\n\t_ => ${other},\n}', { label: 'switchexpr', type: 'keyword', detail: 'switch expression' }),
    snippetCompletion('record ${Name}(${string Value});', { label: 'record', type: 'keyword', detail: 'record type', boost: 1 }),
    snippetCompletion('[Fact]\npublic void ${Does_something}()\n{\n\t${}\n}', { label: 'fact', type: 'keyword', detail: 'xUnit test' }),
  ],
);

const typescript = source(
  [
    ...lambda('map filter find findIndex findLast some every flatMap forEach', 'value', 'array'),
    snippetCompletion('reduce((${sum}, ${x}) => ${sum + x}, ${0})', { label: 'reduce', type: 'method', detail: 'array' }),
    snippetCompletion('sort((a, b) => ${a - b})', { label: 'sort', type: 'method', detail: 'array' }),
    snippetCompletion('toSorted((a, b) => ${a - b})', { label: 'toSorted', type: 'method', detail: 'array' }),
    ...call('push unshift slice splice concat join includes indexOf at fill', 'array'),
    ...words('method', 'pop() shift() reverse() entries() keys() values()'),
    ...call('split replace replaceAll startsWith endsWith padStart padEnd charCodeAt repeat', 'string'),
    ...words('method', 'trim() toLowerCase() toUpperCase()'),
    ...call('get set has add delete', 'Map / Set'),
    ...call('then catch finally', 'Promise'),
    ...call('floor ceil round max min abs trunc', 'Math'),
    ...call('from isArray fromEntries stringify parse all allSettled race resolve', 'static'),
    ...words('property', 'length size'),
  ],
  [
    ...words('type', 'string number boolean unknown never void readonly Array Map Set Record Partial Pick Omit Promise Infinity Math Object JSON Number String'),
    ...words('function', 'signal computed effect linkedSignal inject input output'),
    ...words('keyword', 'undefined null true false satisfies as'),
    ...words('decorator', 'Component Injectable'),
  ],
);

const infrastructure = completeFromList([
  ...words('keyword', 'resource data variable output module provider terraform backend locals moved import lifecycle prevent_destroy depends_on for_each count identity type name location tags source version required_providers'),
  ...words('type', 'azurerm_resource_group azurerm_service_plan azurerm_linux_web_app azurerm_key_vault azurerm_role_assignment azurerm_mssql_server azurerm_mssql_database azurerm_storage_account azurerm_servicebus_namespace azurerm_container_app azurerm_user_assigned_identity SystemAssigned UserAssigned'),
  ...words('keyword', 'on push pull_request schedule workflow_dispatch branches jobs steps uses with run env needs if permissions environment concurrency runs-on ubuntu-latest secrets vars strategy matrix fail-fast include exclude services ports options timeout-minutes working-directory outputs cancel-in-progress contents id-token defaults'),
  ...words('keyword', 'trigger stages stage jobs job deployment dependsOn condition pool vmImage script task inputs publish artifact template parameters runOnce deploy displayName'),
  ...words('function', 'actions/checkout@v7 actions/setup-node@v7 actions/setup-dotnet@v5 azure/login@v2 actions/cache actions/upload-artifact'),
  ...words('keyword', 'FROM AS WORKDIR COPY RUN ENV EXPOSE USER ENTRYPOINT CMD ARG HEALTHCHECK'),
]);

export const EXTRA_COMPLETIONS = {
  csharp: [csharp, completeAnyWord],
  typescript: [typescript],
  infrastructure: [infrastructure, completeAnyWord],
};

/** Reads table and column names from CREATE TABLE statements, so SQL completion knows this task's tables. */
export function schemaFrom(setup: string): SQLNamespace {
  const tables: Record<string, string[]> = {};
  for (const [, name, columns] of setup.matchAll(/CREATE TABLE (\w+)\s*\(([^;]*)\)/gi)) {
    tables[name] = columns.split(',').map((c) => c.trim().split(/\s+/)[0]).filter((c) => /^\w+$/.test(c));
  }
  return tables;
}

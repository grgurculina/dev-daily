import type { TopicId } from '../shared/model.ts';

export interface Source {
  name: string;
  url: string;
  topics: TopicId[];
  /** Most items to take per run. */
  max?: number;
}
export interface ReleaseSource {
  name: string;
  repo: string;
  topic: TopicId;
  /** Use the tag list for projects that do not publish GitHub releases. */
  tags?: boolean;
  /** Only accept versions that match this. */
  match?: RegExp;
}

/** Add or remove feeds here. Any RSS or Atom URL works. */
export const SOURCES: Source[] = [
  { name: '.NET Blog', url: 'https://devblogs.microsoft.com/dotnet/feed/', topics: ['dotnet'] },
  { name: 'Visual Studio Blog', url: 'https://devblogs.microsoft.com/visualstudio/feed/', topics: ['dotnet'] },
  { name: 'Andrew Lock', url: 'https://andrewlock.net/rss.xml', topics: ['dotnet'] },
  { name: 'Milan Jovanović', url: 'https://www.milanjovanovic.tech/rss.xml', topics: ['dotnet', 'architecture'] },
  { name: 'JetBrains .NET', url: 'https://blog.jetbrains.com/dotnet/feed/', topics: ['dotnet'] },
  { name: 'TypeScript Blog', url: 'https://devblogs.microsoft.com/typescript/feed/', topics: ['typescript'] },
  { name: 'Angular Blog', url: 'https://blog.angular.dev/feed', topics: ['angular'] },
  { name: 'web.dev', url: 'https://web.dev/static/blog/feed.xml', topics: ['angular'] },
  { name: 'Node.js', url: 'https://nodejs.org/en/feed/blog.xml', topics: ['node'] },
  { name: 'Azure SQL Blog', url: 'https://devblogs.microsoft.com/azure-sql/feed/', topics: ['sql', 'azure'] },
  { name: 'Brent Ozar', url: 'https://www.brentozar.com/feed/', topics: ['sql'] },
  { name: 'PostgreSQL', url: 'https://www.postgresql.org/news.rss', topics: ['sql'], max: 4 },
  { name: 'Azure Blog', url: 'https://azure.microsoft.com/en-us/blog/feed/', topics: ['azure'] },
  { name: 'Azure Updates', url: 'https://www.microsoft.com/releasecommunications/api/v2/azure/rss', topics: ['azure'], max: 10 },
  { name: 'Azure DevOps Blog', url: 'https://devblogs.microsoft.com/devops/feed/', topics: ['devops', 'azure'] },
  { name: 'HashiCorp', url: 'https://www.hashicorp.com/blog/feed.xml', topics: ['devops'] },
  { name: 'GitHub Changelog', url: 'https://github.blog/changelog/feed/', topics: ['devops'] },
  { name: 'Docker', url: 'https://www.docker.com/blog/feed/', topics: ['devops'] },
  { name: 'Kubernetes', url: 'https://kubernetes.io/feed.xml', topics: ['devops'], max: 5 },
  { name: 'RabbitMQ', url: 'https://www.rabbitmq.com/blog/rss.xml', topics: ['messaging'] },
  { name: 'Confluent', url: 'https://www.confluent.io/rss.xml', topics: ['messaging'] },
  { name: 'Redis', url: 'https://redis.io/blog/feed/', topics: ['messaging'], max: 5 },
  { name: 'Microsoft Agent Framework', url: 'https://devblogs.microsoft.com/agent-framework/feed/', topics: ['ai', 'dotnet'] },
  { name: 'OpenAI', url: 'https://openai.com/news/rss.xml', topics: ['ai'] },
  { name: 'Google AI', url: 'https://blog.google/technology/ai/rss/', topics: ['ai'], max: 5 },
  { name: 'Hugging Face', url: 'https://huggingface.co/blog/feed.xml', topics: ['ai'], max: 5 },
  { name: 'Simon Willison', url: 'https://simonwillison.net/atom/everything/', topics: ['ai'], max: 5 },
  { name: 'Google Testing Blog', url: 'https://testing.googleblog.com/feeds/posts/default', topics: ['testing'] },
  { name: 'InfoQ', url: 'https://feed.infoq.com/', topics: ['architecture'] },
  { name: 'Martin Fowler', url: 'https://martinfowler.com/feed.atom', topics: ['architecture'] },
  { name: 'ByteByteGo', url: 'https://blog.bytebytego.com/feed', topics: ['architecture'] },
  { name: 'Microservices.io', url: 'https://microservices.io/feed.xml', topics: ['architecture'] },
  { name: 'Python', url: 'https://blog.python.org/rss.xml', topics: ['languages'], max: 4 },
  { name: 'Go', url: 'https://go.dev/blog/feed.atom', topics: ['languages'], max: 4 },
  { name: 'Rust', url: 'https://blog.rust-lang.org/feed.xml', topics: ['languages'], max: 4 },
  { name: 'Java', url: 'https://inside.java/feed.xml', topics: ['languages'], max: 4 },
  { name: 'Kotlin', url: 'https://blog.jetbrains.com/kotlin/feed/', topics: ['languages'], max: 4 },
  { name: 'PHP', url: 'https://www.php.net/feed.atom', topics: ['languages'], max: 3 },
  { name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', topics: ['security'] },
  { name: 'Finextra', url: 'https://www.finextra.com/rss/headlines.aspx', topics: ['fintech'] },
  { name: 'Insurance Journal', url: 'https://www.insurancejournal.com/feed/', topics: ['insurance'] },
  { name: 'Skift', url: 'https://skift.com/feed/', topics: ['travel'] },
  { name: 'Hacker News', url: 'https://hnrss.org/frontpage?points=150', topics: ['tech'], max: 12 },
  { name: 'Ars Technica', url: 'https://feeds.arstechnica.com/arstechnica/index', topics: ['tech'] },
  { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', topics: ['tech'] },
  { name: 'TechCrunch', url: 'https://techcrunch.com/feed/', topics: ['tech'] },
  { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', topics: ['world'], max: 12 },
  { name: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', topics: ['business'] },
  { name: 'BBC Health', url: 'https://feeds.bbci.co.uk/news/health/rss.xml', topics: ['health'] },
  { name: 'STAT Health Tech', url: 'https://www.statnews.com/category/health-tech/feed/', topics: ['health'] },
];

export const RELEASES: ReleaseSource[] = [
  { name: '.NET runtime', repo: 'dotnet/runtime', topic: 'dotnet' },
  { name: 'ASP.NET Core', repo: 'dotnet/aspnetcore', topic: 'dotnet' },
  { name: 'EF Core', repo: 'dotnet/efcore', topic: 'dotnet' },
  { name: 'MassTransit', repo: 'MassTransit/MassTransit', topic: 'messaging' },
  { name: 'Angular', repo: 'angular/angular', topic: 'angular' },
  { name: 'TypeScript', repo: 'microsoft/TypeScript', topic: 'typescript' },
  { name: 'Node.js', repo: 'nodejs/node', topic: 'node' },
  { name: 'Python', repo: 'python/cpython', topic: 'languages', tags: true, match: /^v3\.\d+\.\d+$/ },
  { name: 'Rust', repo: 'rust-lang/rust', topic: 'languages' },
  { name: 'Kotlin', repo: 'JetBrains/kotlin', topic: 'languages', match: /^v\d+\.\d+\.\d+$/ },
  { name: 'Terraform', repo: 'hashicorp/terraform', topic: 'devops' },
  { name: 'Terraform AzureRM', repo: 'hashicorp/terraform-provider-azurerm', topic: 'devops' },
  { name: 'RabbitMQ', repo: 'rabbitmq/rabbitmq-server', topic: 'messaging' },
  { name: 'Kafka', repo: 'apache/kafka', topic: 'messaging', tags: true },
  { name: 'Redis', repo: 'redis/redis', topic: 'messaging' },
  { name: 'Playwright', repo: 'microsoft/playwright', topic: 'testing' },
  { name: 'xUnit', repo: 'xunit/xunit', topic: 'testing', tags: true, match: /^(v3-|2\.)/ },
  { name: 'Keycloak', repo: 'keycloak/keycloak', topic: 'security' },
];

/** Extra topics added when the title or summary mentions them. */
export const KEYWORDS: [TopicId, RegExp][] = [
  ['dotnet', /(?<![\w])(\.NET|C#|ASP\.NET|Blazor|NuGet|Entity Framework|EF Core|MAUI)(?!\w)/i],
  ['angular', /\b(Angular|RxJS|NgRx|CSS|frontend|front-end)\b/i],
  ['typescript', /\bTypeScript\b/i],
  ['node', /\b(Node\.js|npm|Deno|Bun)\b/],
  ['languages', /\b(Python|Golang|Rust|Kotlin|Swift 6|Java(?!Script)|PHP 8|Elixir|Zig)\b/],
  ['sql', /\b(SQL|PostgreSQL|Postgres|MySQL|SQLite|T-SQL|Cosmos DB)\b/],
  ['azure', /\bAzure\b/],
  ['devops', /\b(Terraform|OpenTofu|Kubernetes|Docker|CI\/CD|GitHub Actions|DevOps|Bicep)\b/i],
  ['messaging', /\b(Kafka|RabbitMQ|Service Bus|Event Hubs|message queue|MassTransit|NATS)\b/i],
  ['ai', /\b(AI|LLMs?|GPT[-\w.]*|OpenAI|Anthropic|Claude|Gemini|Copilot|machine learning|MCP)\b/],
  ['testing', /\b(Playwright|xUnit|NUnit|unit test\w*|test automation|Cypress|Vitest)\b/i],
  ['security', /\b(vulnerabilit\w+|CVE-\d+|ransomware|malware|data breach|zero-day|phishing)\b/i],
  ['fintech', /\b(fintech|payments?|open banking|PSD[23])\b/i],
  ['insurance', /\b(insurtech|insurers?|underwriting)\b/i],
  ['health', /\b(medtech|healthcare|FHIR|digital health)\b/i],
];

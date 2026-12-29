import type { Exercise } from '../../shared/model.ts';

type Sql = Omit<Exercise, 'track' | 'starter' | 'checklist'>;
const sql = (e: Sql): Exercise => ({ ...e, track: 'sql', starter: '-- Write one SELECT statement\nSELECT ', checklist: [] });

/** Queries use syntax that works in both SQL Server and the in-browser SQLite engine unless the explanation says otherwise. */
export const SQL_TASKS: Exercise[] = [
  sql({
    id: 'sql-lapsed-policies', subject: 'Joins', title: 'Customers with no active policy', difficulty: 'easy', industry: 'Insurance', minutes: 10,
    prompt: 'The retention team wants to call customers who have no active policy, including people who never bought one.\n\nReturn `Name`, sorted by `Name`. A policy is active when `Status` is `Active`.',
    setup: `CREATE TABLE Customers (Id INT, Name TEXT);
CREATE TABLE Policies (Id INT, CustomerId INT, Status TEXT);
INSERT INTO Customers VALUES (1,'Ana'),(2,'Boris'),(3,'Clara'),(4,'Dino');
INSERT INTO Policies VALUES (10,1,'Active'),(11,1,'Expired'),(12,2,'Expired'),(13,4,'Cancelled'),(14,4,'Active');`,
    hints: ['You need rows that do not have a match.', 'Filter on Status inside the subquery, not outside it.'],
    solution: `SELECT c.Name
FROM Customers c
WHERE NOT EXISTS (
  SELECT 1 FROM Policies p
  WHERE p.CustomerId = c.Id AND p.Status = 'Active'
)
ORDER BY c.Name;`,
    explanation: '`NOT EXISTS` stops at the first match and is safe with NULLs. `NOT IN` returns nothing at all if the subquery yields a single NULL.',
  }),
  sql({
    id: 'sql-claims-ratio', subject: 'Aggregation', title: 'Loss ratio per product', difficulty: 'medium', industry: 'Insurance', minutes: 15,
    prompt: 'Loss ratio is paid claims divided by premiums. Return `Product` and `LossRatio` as a percentage rounded to 1 decimal, highest first.\n\nA policy can have several claims, and some have none. Take care not to count a premium twice.',
    setup: `CREATE TABLE Policies (Id INT, Product TEXT, Premium REAL);
CREATE TABLE Claims (Id INT, PolicyId INT, Paid REAL);
INSERT INTO Policies VALUES (1,'Motor',400),(2,'Motor',600),(3,'Home',500),(4,'Travel',100);
INSERT INTO Claims VALUES (1,1,300),(2,1,150),(3,2,200),(4,3,125);`,
    hints: ['Joining claims directly repeats the premium for each claim.', 'Sum the claims per policy first, then join.'],
    solution: `WITH PaidPerPolicy AS (
  SELECT PolicyId, SUM(Paid) AS Paid
  FROM Claims
  GROUP BY PolicyId
)
SELECT p.Product,
       ROUND(100.0 * SUM(COALESCE(c.Paid, 0)) / SUM(p.Premium), 1) AS LossRatio
FROM Policies p
LEFT JOIN PaidPerPolicy c ON c.PolicyId = p.Id
GROUP BY p.Product
ORDER BY LossRatio DESC;`,
    explanation: 'This is join fan-out: a one-to-many join before `SUM` inflates the "one" side. Aggregating first keeps one row per policy.',
  }),
  sql({
    id: 'sql-running-balance', subject: 'Window functions', title: 'Running account balance', difficulty: 'medium', industry: 'Fintech', minutes: 12,
    prompt: 'Show the balance after every transaction. Return `AccountId`, `Id`, `Amount` and `Balance`, ordered by `AccountId` then `Id`.',
    setup: `CREATE TABLE Transactions (Id INT, AccountId INT, Amount REAL);
INSERT INTO Transactions VALUES (1,100,500),(2,200,80),(3,100,-120),(4,100,40),(5,200,-30);`,
    hints: ['`SUM` can be used with `OVER`.', 'Partition by account and order by transaction id.'],
    solution: `SELECT AccountId, Id, Amount,
       SUM(Amount) OVER (
         PARTITION BY AccountId ORDER BY Id
         ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
       ) AS Balance
FROM Transactions
ORDER BY AccountId, Id;`,
    explanation: 'Stating `ROWS` matters. The default `RANGE` frame treats equal sort values as one group, and it is slower in SQL Server.',
  }),
  sql({
    id: 'sql-overlapping-bookings', subject: 'Self join', title: 'Find double bookings', difficulty: 'medium', industry: 'Booking', minutes: 15,
    prompt: 'Find pairs of bookings for the same boat whose dates overlap. A boat can be handed over on the same day, so one booking may start on the day another ends.\n\nReturn `FirstId` and `SecondId`, with the lower id first, ordered by both.',
    setup: `CREATE TABLE Bookings (Id INT, BoatId INT, StartDate TEXT, EndDate TEXT);
INSERT INTO Bookings VALUES
(1,7,'2026-07-01','2026-07-08'),(2,7,'2026-07-08','2026-07-15'),
(3,7,'2026-07-14','2026-07-20'),(4,8,'2026-07-01','2026-07-30'),
(5,8,'2026-07-10','2026-07-12');`,
    hints: ['Two ranges overlap when each one starts before the other ends.', 'Use `a.Id < b.Id` to avoid duplicate pairs.'],
    solution: `SELECT a.Id AS FirstId, b.Id AS SecondId
FROM Bookings a
JOIN Bookings b
  ON b.BoatId = a.BoatId
 AND a.Id < b.Id
 AND a.StartDate < b.EndDate
 AND b.StartDate < a.EndDate
ORDER BY a.Id, b.Id;`,
    explanation: 'The two-condition overlap test covers partial overlap and full containment. Strict `<` allows same-day handover.',
  }),
  sql({
    id: 'sql-latest-reading', subject: 'Window functions', title: 'Latest reading per patient', difficulty: 'easy', industry: 'Medtech', minutes: 10,
    prompt: 'A dashboard needs the newest heart rate for each patient. Return `PatientId`, `Bpm` and `TakenAt`, ordered by `PatientId`.\n\nIf two readings have the same time, use the one with the higher `Id`.',
    setup: `CREATE TABLE Readings (Id INT, PatientId INT, Bpm INT, TakenAt TEXT);
INSERT INTO Readings VALUES
(1,1,72,'2026-01-01T08:00'),(2,1,80,'2026-01-01T12:00'),
(3,2,65,'2026-01-01T09:00'),(4,2,66,'2026-01-01T09:00'),(5,3,90,'2026-01-02T07:00');`,
    hints: ['Number the rows within each patient, newest first.', 'A window function cannot be used in `WHERE`, so wrap it in a CTE.'],
    solution: `WITH Ranked AS (
  SELECT PatientId, Bpm, TakenAt,
         ROW_NUMBER() OVER (PARTITION BY PatientId ORDER BY TakenAt DESC, Id DESC) AS rn
  FROM Readings
)
SELECT PatientId, Bpm, TakenAt
FROM Ranked
WHERE rn = 1
ORDER BY PatientId;`,
    explanation: 'This is the standard "top one per group" pattern. In SQL Server, `CROSS APPLY (SELECT TOP 1 ...)` can be faster with few groups and many rows, given an index on `(PatientId, TakenAt DESC)`.',
  }),
  sql({
    id: 'sql-duplicate-payments', subject: 'Aggregation', title: 'Suspected duplicate payments', difficulty: 'easy', industry: 'Fintech', minutes: 8,
    prompt: 'A retry bug may have charged people twice. Find each combination of `CustomerId`, `Amount` and `PaidOn` that appears more than once.\n\nReturn those three columns and `Times`, ordered by `CustomerId`.',
    setup: `CREATE TABLE Payments (Id INT, CustomerId INT, Amount REAL, PaidOn TEXT);
INSERT INTO Payments VALUES (1,1,50,'2026-03-01'),(2,1,50,'2026-03-01'),(3,1,50,'2026-04-01'),
(4,2,20,'2026-03-02'),(5,3,99,'2026-03-05'),(6,3,99,'2026-03-05'),(7,3,99,'2026-03-05');`,
    hints: ['Filter groups with `HAVING`, not `WHERE`.'],
    solution: `SELECT CustomerId, Amount, PaidOn, COUNT(*) AS Times
FROM Payments
GROUP BY CustomerId, Amount, PaidOn
HAVING COUNT(*) > 1
ORDER BY CustomerId;`,
    explanation: 'The query finds the damage. An idempotency key with a unique index prevents it.',
  }),
  sql({
    id: 'sql-machine-downtime', subject: 'Window functions', title: 'Minutes between machine states', difficulty: 'hard', industry: 'Manufacturing', minutes: 20,
    prompt: 'Each row says when a machine entered a state, in minutes since the shift began. Calculate the total minutes each machine was `Down`. The shift ends at minute 480.\n\nReturn `MachineId` and `DownMinutes` for machines that were down, ordered by `MachineId`.',
    setup: `CREATE TABLE MachineEvents (MachineId INT, State TEXT, AtMinute INT);
INSERT INTO MachineEvents VALUES
(1,'Running',0),(1,'Down',100),(1,'Running',130),(1,'Down',450),
(2,'Running',0),(3,'Down',0),(3,'Running',45);`,
    hints: ['Each state lasts until the next event for the same machine.', '`LEAD` accepts a default value for the last row.'],
    solution: `WITH Spans AS (
  SELECT MachineId, State, AtMinute,
         LEAD(AtMinute, 1, 480) OVER (PARTITION BY MachineId ORDER BY AtMinute) AS EndsAt
  FROM MachineEvents
)
SELECT MachineId, SUM(EndsAt - AtMinute) AS DownMinutes
FROM Spans
WHERE State = 'Down'
GROUP BY MachineId
ORDER BY MachineId;`,
    explanation: '`LEAD` turns a list of events into time spans. Compute it before filtering, or the next event disappears and the durations are wrong.',
  }),
  sql({
    id: 'sql-monthly-pivot', subject: 'Conditional aggregation', title: 'Orders per status in columns', difficulty: 'medium', industry: 'E-commerce', minutes: 12,
    prompt: 'Return one row per `Month` with the number of orders in columns `Paid`, `Refunded` and `Pending`, ordered by `Month`. Show 0 when there are none.',
    setup: `CREATE TABLE Orders (Id INT, Month TEXT, Status TEXT);
INSERT INTO Orders VALUES (1,'2026-01','Paid'),(2,'2026-01','Paid'),(3,'2026-01','Refunded'),
(4,'2026-02','Pending'),(5,'2026-02','Paid'),(6,'2026-03','Refunded');`,
    hints: ['Put a `CASE` expression inside `SUM`.'],
    solution: `SELECT Month,
       SUM(CASE WHEN Status = 'Paid' THEN 1 ELSE 0 END) AS Paid,
       SUM(CASE WHEN Status = 'Refunded' THEN 1 ELSE 0 END) AS Refunded,
       SUM(CASE WHEN Status = 'Pending' THEN 1 ELSE 0 END) AS Pending
FROM Orders
GROUP BY Month
ORDER BY Month;`,
    explanation: 'Conditional aggregation reads the table once and is easier to extend than T-SQL `PIVOT`.',
  }),
  sql({
    id: 'sql-org-chart', subject: 'Recursive CTE', title: 'Everyone under a manager', difficulty: 'hard', industry: 'HR', minutes: 20,
    prompt: 'Return everyone who reports to Ivana (Id 1), directly or indirectly. Return `Name` and `Depth`, where direct reports have depth 1. Order by `Depth`, then `Name`.',
    setup: `CREATE TABLE Employees (Id INT, Name TEXT, ManagerId INT);
INSERT INTO Employees VALUES (1,'Ivana',NULL),(2,'Marko',1),(3,'Sara',1),(4,'Tin',2),(5,'Lea',4),(6,'Zoran',NULL);`,
    hints: ['Start with the direct reports.', 'The second half joins employees to the CTE itself.'],
    solution: `WITH RECURSIVE Team AS (
  SELECT Id, Name, 1 AS Depth
  FROM Employees
  WHERE ManagerId = 1
  UNION ALL
  SELECT e.Id, e.Name, t.Depth + 1
  FROM Employees e
  JOIN Team t ON e.ManagerId = t.Id
)
SELECT Name, Depth
FROM Team
ORDER BY Depth, Name;`,
    explanation: 'SQL Server uses the same query without the word `RECURSIVE`, and stops at 100 levels unless you set `OPTION (MAXRECURSION n)`.',
  }),
  sql({
    id: 'sql-sargable', subject: 'Performance', title: 'Rewrite a slow date filter', difficulty: 'medium', industry: 'Fintech', minutes: 12,
    prompt: 'This filter cannot seek on an index over `CreatedAt`: `WHERE YEAR(CreatedAt) = 2026 AND MONTH(CreatedAt) = 2`.\n\nWrite a query that can. Return `Id` for invoices created in February 2026, ordered by `Id`. Values include a time.',
    setup: `CREATE TABLE Invoices (Id INT, CreatedAt TEXT);
INSERT INTO Invoices VALUES (1,'2026-01-31 23:59:59'),(2,'2026-02-01 00:00:00'),
(3,'2026-02-28 18:30:00'),(4,'2026-03-01 00:00:00'),(5,'2025-02-10 09:00:00');`,
    hints: ['Leave the column alone and compare it with constants.', 'Use a range that includes the start and excludes the end.'],
    solution: `SELECT Id
FROM Invoices
WHERE CreatedAt >= '2026-02-01'
  AND CreatedAt < '2026-03-01'
ORDER BY Id;`,
    explanation: 'Wrapping a column in a function makes the filter non-sargable, so the engine scans. A half-open range also avoids the `BETWEEN ... 23:59:59` bug that loses fractions of a second.',
  }),
];

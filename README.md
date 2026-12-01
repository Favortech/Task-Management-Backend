# Task Management – Backend API

REST API for a simple task manager. Built with **Node.js, Express 5 and TypeScript**, storing data in **Microsoft SQL Server** and tested with **Mocha**.

The React front end lives in the companion repository: [Task-Management-Frontend](https://github.com/Favortech/Task-Management-Frontend).

## Tech stack

| Concern         | Choice                                                                 |
| --------------- | ---------------------------------------------------------------------- |
| Runtime         | Node.js 20.12+ (CI uses Node 24)                                       |
| Web framework   | Express 5                                                              |
| Language        | TypeScript (strict mode)                                               |
| Database        | SQL Server via [`mssql`](https://www.npmjs.com/package/mssql), parameterised queries |
| DB drivers      | `tedious` for SQL logins, `msnodesqlv8` (optional) for Windows Authentication |
| Validation      | [Zod](https://zod.dev)                                                 |
| Security basics | `helmet`, `cors`, JSON body size limit                                 |
| Tests           | Mocha + Supertest + Node's built-in `assert`                           |
| CI              | GitHub Actions (`.github/workflows/ci.yml`)                            |

## Architecture

The API follows **Clean Architecture**: code is split into layers, and dependencies only point **inward**.

```
main  ──▶  presentation / infrastructure  ──▶  application  ──▶  domain
```

| Layer | Folder | Contains | Depends on |
| --- | --- | --- | --- |
| Domain | `src/domain` | `Task` entity, statuses, business rules (`createNewTask`), `ValidationError` / `NotFoundError` | nothing |
| Application | `src/application` | use cases (`ListTasks`, `CreateTask`, `UpdateTaskStatus`) and **ports** (`TaskRepository`, `Logger` interfaces) | domain |
| Infrastructure | `src/infrastructure` | **adapters**: SQL Server repository, connection pool, schema setup, env config, console logger | application, domain |
| Presentation | `src/presentation/http` | Express app, routes, controllers, Zod request schemas, presenters, error → HTTP mapping | application, domain |
| Main | `src/main` | composition root that builds the real objects and wires them together; server entry point | everything |

- **Ports and adapters:** use cases depend on the `TaskRepository` *interface*. `MssqlTaskRepository` implements it in production, and `InMemoryTaskRepository` implements it in tests.
- **Errors are translated at the edge:** the domain throws `NotFoundError`; only the HTTP error handler knows that means `404`.
- **Validation is split by responsibility:** Zod (presentation) checks the *shape* of the request, and the domain enforces the *business rules* (title required, length limits) however a task is created.
- **The dependency rule is tested:** `test/architecture/dependency-rule.test.ts` fails if, for example, the domain imports Express or a use case imports `mssql`.

## Project structure

```
├── database/                         # SQL scripts: create-database, schema, seed
├── scripts/setup-database.ts         # npm run db:setup
├── src/
│   ├── domain/
│   │   ├── task.ts                   # Task entity, statuses, createNewTask() rules
│   │   └── errors.ts                 # DomainError, ValidationError, NotFoundError
│   ├── application/
│   │   ├── ports/                    # TaskRepository, Logger (interfaces)
│   │   ├── use-cases/                # list-tasks, create-task, update-task-status
│   │   └── task-use-cases.ts
│   ├── infrastructure/
│   │   ├── config/env.ts             # loads + validates environment variables
│   │   ├── database/                 # connection pool, schema setup, MssqlTaskRepository
│   │   └── logging/console-logger.ts
│   ├── presentation/http/
│   │   ├── app.ts                    # builds the Express app (no I/O)
│   │   └── controllers/ routes/ validation/ presenters/ middleware/
│   └── main/
│       ├── container.ts              # composition root
│       └── server.ts                 # entry point
└── test/
    ├── unit/domain/                  # business rules
    ├── unit/application/             # use cases with an in-memory repository
    ├── api/                          # HTTP tests through the real app (no database)
    ├── architecture/                 # enforces the dependency rule
    └── helpers/in-memory-task.repository.ts
```

## Getting started

### 1. Prerequisites

- Node.js **20.12 or newer** and npm
- SQL Server 2017+ (Express, Developer, Docker or Azure SQL)
- For **Windows Authentication**: Windows, plus *ODBC Driver 17 or 18 for SQL Server* (installed with SSMS / SQL Server in most cases)

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env      # PowerShell: Copy-Item .env.example .env
```

| Variable                      | Description                                                         | Default                         |
| ----------------------------- | ------------------------------------------------------------------- | ------------------------------- |
| `NODE_ENV`                    | `development`, `test` or `production`                               | `development`                   |
| `PORT`                        | Port the API listens on                                             | `5000`                          |
| `CORS_ORIGIN`                 | Comma-separated origins allowed to call the API                     | `http://localhost:5173`         |
| `DB_AUTH_TYPE`                | `windows` (your Windows login, like SSMS) or `sql` (username/password) | `sql`                        |
| `DB_SERVER`                   | SQL Server host                                                     | –                               |
| `DB_INSTANCE`                 | Named instance, e.g. `SQLEXPRESS`. Empty for the default instance.  | –                               |
| `DB_PORT`                     | Port (SQL auth without a named instance only)                       | `1433`                          |
| `DB_NAME`                     | Database name (spaces are fine, e.g. `Task Management`)             | –                               |
| `DB_USER` / `DB_PASSWORD`     | SQL login – required only when `DB_AUTH_TYPE=sql`                   | –                               |
| `DB_ENCRYPT`                  | `true` for Azure SQL / encrypted connections                        | `false`                         |
| `DB_TRUST_SERVER_CERTIFICATE` | `true` for local servers with self-signed certificates              | `true`                          |
| `DB_ODBC_DRIVER`              | ODBC driver name (Windows auth only)                                | `ODBC Driver 18 for SQL Server` |
| `DB_AUTO_SETUP`               | Create the database, table and sample data on startup               | `true`                          |

The app validates these on startup and stops with a clear message if anything is missing or invalid.

**Which server name?** Use what you type in SSMS's *Connect* dialog. `localhost` (or `.`) for a default instance; for `localhost\SQLEXPRESS` set `DB_SERVER=localhost` and `DB_INSTANCE=SQLEXPRESS`.

### 4. Database

**Nothing to do by hand.** With `DB_AUTO_SETUP=true` (the default), starting the API will:

1. create the database named in `DB_NAME` if it doesn't exist,
2. create the `dbo.tasks` table if it doesn't exist,
3. insert 5 sample tasks **only if the table is empty**.

All of it is idempotent, so it's safe on every restart and never duplicates or overwrites your data.

Alternatives:

- `npm run db:setup` does the same without starting the API (`-- --no-seed` to skip the sample data).
- Or run the scripts in SSMS in this order: `create-database.sql`, `schema.sql`, `seed.sql`.

### 5. Run the API

```bash
npm run dev     # development, restarts when you save a file
```

or, production-style:

```bash
npm run build
npm start
```

The API is available at `http://localhost:5000`. Check it with `GET /api/health`.

## Running the tests

```bash
npm test
```

No database is needed: the use cases run against an in-memory repository, locally and in CI. There are four groups of tests:

- **unit/domain**: the business rules in `createNewTask` (trimming, defaults, required title, length limits)
- **unit/application**: each use case on its own (e.g. `UpdateTaskStatus` throws `NotFoundError` for an unknown id)
- **architecture**: inner layers never import outer layers or frameworks
- **api**: Supertest against the real Express app, covering:
- retrieving tasks (filtered by status, searched by title, empty list, per-status counts)
- pagination (requested page, partial last page, page past the end, defaults, invalid `page`/`pageSize`)
- creating a task (defaults, trimming, explicit status)
- rejecting invalid/missing data (no title, blank title, too long, bad status, no body, malformed JSON)
- updating a task's status
- requesting a task that doesn't exist (404) and invalid ids (400)
- unknown routes (404) and unexpected failures (500 without leaking internals)

```bash
npm run typecheck   # tsc --noEmit over src, scripts and tests
npm run build       # compile to dist/
```

## API reference

All responses are JSON. Successful responses wrap the payload in `data`; errors use `error`.

Status values: `pending`, `in_progress`, `completed`. The front end turns these into labels ("In Progress").

### `GET /api/tasks`

Returns tasks newest first, **one page at a time** (SQL `OFFSET … FETCH`). All query parameters are optional:

| Parameter  | Description                                         | Default |
| ---------- | --------------------------------------------------- | ------- |
| `status`   | `pending`, `in_progress` or `completed`             | all     |
| `search`   | Case-insensitive match anywhere in the title (≤100 chars) | –  |
| `page`     | Page number, starting at 1                          | `1`     |
| `pageSize` | Tasks per page, 1–100                               | `10`    |

`GET /api/tasks?status=in_progress&search=api&page=1&pageSize=10`

```json
200 OK
{
  "data": [
    {
      "id": 3,
      "title": "Build REST API",
      "description": "Implement GET, POST and PATCH endpoints",
      "status": "in_progress",
      "createdAt": "2026-11-30T11:55:26.757Z",
      "updatedAt": "2026-11-30T11:55:26.757Z"
    }
  ],
  "pagination": { "page": 1, "pageSize": 10, "totalItems": 1, "totalPages": 1 },
  "statusCounts": { "pending": 0, "in_progress": 1, "completed": 0 }
}
```

- `pagination.totalItems` counts tasks matching **all** filters, across every page.
- `statusCounts` applies the search but **not** the status filter, so the UI can show a count on every status tab.
- A page past the end returns `data: []` (not an error).

### `POST /api/tasks`

| Field         | Type   | Rules                                              |
| ------------- | ------ | -------------------------------------------------- |
| `title`       | string | required, trimmed, 1–255 characters                |
| `description` | string | optional, up to 2000 characters (stored as `''` when absent) |
| `status`      | string | optional, one of the statuses, default `pending`   |

```json
201 Created
Location: /api/tasks/6
{ "message": "Task created successfully", "data": { "id": 6, ... } }
```

### `PATCH /api/tasks/:id/status`

```json
// request
{ "status": "completed" }

// 200 OK
{ "message": "Task status updated successfully", "data": { "id": 6, "status": "completed", ... } }
```

### Errors

| Status | When                                                                |
| ------ | ------------------------------------------------------------------- |
| 400    | Validation failed, malformed JSON, invalid id                       |
| 404    | Task not found, or unknown route                                    |
| 500    | Unexpected server/database error (details are logged, not returned) |

```json
400 Bad Request
{
  "error": {
    "message": "Validation failed",
    "details": [{ "field": "title", "message": "Title is required" }]
  }
}
```

## Design notes

- **Clean Architecture** (see above): business rules have no framework or database dependencies, so they are unit-tested directly and the storage or web framework can be replaced without touching them.
- **Raw, parameterised SQL** instead of an ORM: the assessment asks for the queries themselves, and every value goes through `request.input(...)`, so there's no SQL injection risk. Search text also has its LIKE wildcards (`%`, `_`, `[`) escaped, so searching for "50%" finds that literal text.
- **Server-side pagination**: only one page of rows leaves the database, so the API stays fast as the table grows. The page query and the `GROUP BY status` count query run in parallel.
- `INSERT … OUTPUT INSERTED.*` and `UPDATE … OUTPUT INSERTED.*` return the saved row in the same round trip. An `UPDATE` that matches no rows returns nothing, which is how the service knows to send a 404.
- **The database enforces the rules too** (`CHECK` on `status`, non-blank `title`), so bad data can't get in even if something bypasses the API.
- **Status codes, not labels**, are stored (`in_progress`, not `In Progress`), so UI wording can change without a data migration.
- Timestamps are stored in UTC (`SYSUTCDATETIME()`) and returned as ISO strings; the browser converts them to local time.
- Express 5 forwards errors from `async` handlers automatically, so controllers don't need `try/catch`. One error middleware turns everything into a consistent JSON shape.

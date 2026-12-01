import sql from 'mssql';
import type {
  StatusCounts,
  TaskPage,
  TaskQuery,
  TaskRepository,
} from '../../application/ports/task-repository';
import { TASK_STATUSES, type NewTask, type Task, type TaskStatus } from '../../domain/task';

interface TaskRow {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  created_at: Date;
  updated_at: Date;
}

function toTask(row: TaskRow): Task {
  return {
    id: row.id,
    title: row.title,
    description: row.description,
    status: row.status,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
  };
}

const TASK_COLUMNS = 'id, title, description, status, created_at, updated_at';

const INSERTED_COLUMNS =
  'INSERTED.id, INSERTED.title, INSERTED.description, INSERTED.status, INSERTED.created_at, INSERTED.updated_at';

// Escape LIKE wildcards so searching for "50%" matches that literal text.
function toLikePattern(search: string): string {
  const escaped = search.replace(/[!%_[]/g, (char) => `!${char}`);
  return `%${escaped}%`;
}

function applyFilters(request: sql.Request, filters: { status?: TaskStatus; search?: string }): string {
  const conditions: string[] = [];

  if (filters.status) {
    request.input('status', sql.VarChar(20), filters.status);
    conditions.push('status = @status');
  }

  if (filters.search) {
    request.input('search', sql.NVarChar(300), toLikePattern(filters.search));
    conditions.push("title LIKE @search ESCAPE '!'");
  }

  return conditions.length > 0 ? `WHERE ${conditions.join(' AND ')}` : '';
}

export class MssqlTaskRepository implements TaskRepository {
  private readonly pool: sql.ConnectionPool;

  constructor(pool: sql.ConnectionPool) {
    this.pool = pool;
  }

  async findPage(query: TaskQuery): Promise<TaskPage> {
    const offset = (query.page - 1) * query.pageSize;

    const pageRequest = this.pool.request();
    const pageWhere = applyFilters(pageRequest, { status: query.status, search: query.search });
    pageRequest.input('offset', sql.BigInt, offset);
    pageRequest.input('pageSize', sql.Int, query.pageSize);

    const pagePromise = pageRequest.query<TaskRow>(`
      SELECT ${TASK_COLUMNS}
      FROM dbo.tasks
      ${pageWhere}
      ORDER BY created_at DESC, id DESC
      OFFSET @offset ROWS FETCH NEXT @pageSize ROWS ONLY;
    `);

    // Counts ignore the status filter so every tab can show its own total.
    const countRequest = this.pool.request();
    const countWhere = applyFilters(countRequest, { search: query.search });
    const countPromise = countRequest.query<{ status: TaskStatus; total: number }>(`
      SELECT status, COUNT(*) AS total
      FROM dbo.tasks
      ${countWhere}
      GROUP BY status;
    `);

    const [pageResult, countResult] = await Promise.all([pagePromise, countPromise]);

    const statusCounts = Object.fromEntries(TASK_STATUSES.map((status) => [status, 0])) as StatusCounts;
    for (const row of countResult.recordset) {
      statusCounts[row.status] = row.total;
    }

    const totalItems = query.status
      ? statusCounts[query.status]
      : Object.values(statusCounts).reduce((sum, count) => sum + count, 0);

    return {
      tasks: pageResult.recordset.map(toTask),
      totalItems,
      statusCounts,
    };
  }

  // OUTPUT INSERTED returns the saved row (new id, timestamps) in one round trip.
  async create(task: NewTask): Promise<Task> {
    const result = await this.pool
      .request()
      .input('title', sql.NVarChar(255), task.title)
      .input('description', sql.NVarChar(2000), task.description)
      .input('status', sql.VarChar(20), task.status)
      .query<TaskRow>(`
        INSERT INTO dbo.tasks (title, description, status)
        OUTPUT ${INSERTED_COLUMNS}
        VALUES (@title, @description, @status);
      `);

    const row = result.recordset[0];
    if (!row) {
      throw new Error('Insert into dbo.tasks did not return the new row');
    }
    return toTask(row);
  }

  async updateStatus(id: number, status: TaskStatus): Promise<Task | null> {
    const result = await this.pool
      .request()
      .input('id', sql.Int, id)
      .input('status', sql.VarChar(20), status)
      .query<TaskRow>(`
        UPDATE dbo.tasks
        SET status = @status,
            updated_at = SYSUTCDATETIME()
        OUTPUT ${INSERTED_COLUMNS}
        WHERE id = @id;
      `);

    const row = result.recordset[0];
    return row ? toTask(row) : null;
  }
}

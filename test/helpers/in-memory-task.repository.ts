import type {
  StatusCounts,
  TaskPage,
  TaskQuery,
  TaskRepository,
} from '../../src/application/ports/task-repository';
import { TASK_STATUSES, type NewTask, type Task, type TaskStatus } from '../../src/domain/task';

export interface SeedTask {
  title: string;
  description?: string;
  status?: TaskStatus;
}

export class InMemoryTaskRepository implements TaskRepository {
  private tasks: Task[] = [];
  private nextId = 1;

  constructor(seed: SeedTask[] = []) {
    for (const task of seed) {
      this.insert({
        title: task.title,
        description: task.description ?? '',
        status: task.status ?? 'pending',
      });
    }
  }

  async findPage(query: TaskQuery): Promise<TaskPage> {
    const search = query.search?.toLowerCase();

    const matchingSearch = this.tasks.filter((task) => !search || task.title.toLowerCase().includes(search));

    const statusCounts = Object.fromEntries(TASK_STATUSES.map((status) => [status, 0])) as StatusCounts;
    for (const task of matchingSearch) {
      statusCounts[task.status] += 1;
    }

    const filtered = matchingSearch
      .filter((task) => !query.status || task.status === query.status)
      .sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime() || b.id - a.id);

    const start = (query.page - 1) * query.pageSize;
    const pageOfTasks = filtered.slice(start, start + query.pageSize);

    return {
      tasks: pageOfTasks.map((task) => ({ ...task })),
      totalItems: filtered.length,
      statusCounts,
    };
  }

  async create(input: NewTask): Promise<Task> {
    return { ...this.insert(input) };
  }

  async updateStatus(id: number, status: TaskStatus): Promise<Task | null> {
    const task = this.tasks.find((t) => t.id === id);
    if (!task) {
      return null;
    }

    task.status = status;
    task.updatedAt = new Date();
    return { ...task };
  }

  private insert(input: NewTask): Task {
    const now = new Date();
    const task: Task = { id: this.nextId++, ...input, createdAt: now, updatedAt: now };
    this.tasks.push(task);
    return task;
  }
}

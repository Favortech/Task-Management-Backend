import type { Task } from '../../domain/task';
import type { StatusCounts, TaskQuery, TaskRepository } from '../ports/task-repository';

export interface Pagination {
  page: number;
  pageSize: number;
  totalItems: number;
  totalPages: number;
}

export interface ListTasksResult {
  tasks: Task[];
  pagination: Pagination;
  statusCounts: StatusCounts;
}

export class ListTasksUseCase {
  private readonly tasks: TaskRepository;

  constructor(tasks: TaskRepository) {
    this.tasks = tasks;
  }

  async execute(query: TaskQuery): Promise<ListTasksResult> {
    const { tasks, totalItems, statusCounts } = await this.tasks.findPage(query);

    return {
      tasks,
      pagination: {
        page: query.page,
        pageSize: query.pageSize,
        totalItems,
        totalPages: Math.ceil(totalItems / query.pageSize),
      },
      statusCounts,
    };
  }
}

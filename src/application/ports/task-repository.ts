import type { NewTask, Task, TaskStatus } from '../../domain/task';

export interface TaskQuery {
  status?: TaskStatus;
  search?: string;
  page: number;
  pageSize: number;
}

export type StatusCounts = Record<TaskStatus, number>;

export interface TaskPage {
  tasks: Task[];
  totalItems: number;
  statusCounts: StatusCounts;
}

export interface TaskRepository {
  findPage(query: TaskQuery): Promise<TaskPage>;
  create(task: NewTask): Promise<Task>;
  updateStatus(id: number, status: TaskStatus): Promise<Task | null>;
}

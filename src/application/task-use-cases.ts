import type { CreateTaskUseCase } from './use-cases/create-task';
import type { ListTasksUseCase } from './use-cases/list-tasks';
import type { UpdateTaskStatusUseCase } from './use-cases/update-task-status';

export interface TaskUseCases {
  listTasks: ListTasksUseCase;
  createTask: CreateTaskUseCase;
  updateTaskStatus: UpdateTaskStatusUseCase;
}

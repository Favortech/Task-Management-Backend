import type { TaskRepository } from '../application/ports/task-repository';
import type { TaskUseCases } from '../application/task-use-cases';
import { CreateTaskUseCase } from '../application/use-cases/create-task';
import { ListTasksUseCase } from '../application/use-cases/list-tasks';
import { UpdateTaskStatusUseCase } from '../application/use-cases/update-task-status';

export function createTaskUseCases(repository: TaskRepository): TaskUseCases {
  return {
    listTasks: new ListTasksUseCase(repository),
    createTask: new CreateTaskUseCase(repository),
    updateTaskStatus: new UpdateTaskStatusUseCase(repository),
  };
}

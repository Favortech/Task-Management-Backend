import { NotFoundError } from '../../domain/errors';
import type { Task, TaskStatus } from '../../domain/task';
import type { TaskRepository } from '../ports/task-repository';

export interface UpdateTaskStatusInput {
  id: number;
  status: TaskStatus;
}

export class UpdateTaskStatusUseCase {
  private readonly tasks: TaskRepository;

  constructor(tasks: TaskRepository) {
    this.tasks = tasks;
  }

  async execute({ id, status }: UpdateTaskStatusInput): Promise<Task> {
    const task = await this.tasks.updateStatus(id, status);

    if (!task) {
      throw new NotFoundError(`Task with id ${id} was not found`);
    }

    return task;
  }
}

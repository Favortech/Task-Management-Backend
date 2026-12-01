import { createNewTask, type NewTaskDetails, type Task } from '../../domain/task';
import type { TaskRepository } from '../ports/task-repository';

export class CreateTaskUseCase {
  private readonly tasks: TaskRepository;

  constructor(tasks: TaskRepository) {
    this.tasks = tasks;
  }

  async execute(details: NewTaskDetails): Promise<Task> {
    const newTask = createNewTask(details);
    return this.tasks.create(newTask);
  }
}

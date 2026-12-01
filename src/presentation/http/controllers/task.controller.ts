import type { Request, Response } from 'express';
import type { TaskUseCases } from '../../../application/task-use-cases';
import { toTaskResponse } from '../presenters/task.presenter';
import {
  createTaskBodySchema,
  listTasksQuerySchema,
  taskIdParamsSchema,
  updateTaskStatusBodySchema,
} from '../validation/task.schemas';

// No try/catch: Express 5 forwards errors from async handlers to the error middleware.
export class TaskController {
  private readonly useCases: TaskUseCases;

  constructor(useCases: TaskUseCases) {
    this.useCases = useCases;
  }

  list = async (req: Request, res: Response): Promise<void> => {
    const query = listTasksQuerySchema.parse(req.query);
    const { tasks, pagination, statusCounts } = await this.useCases.listTasks.execute(query);

    res.status(200).json({ data: tasks.map(toTaskResponse), pagination, statusCounts });
  };

  create = async (req: Request, res: Response): Promise<void> => {
    const body = createTaskBodySchema.parse(req.body ?? {});
    const task = await this.useCases.createTask.execute(body);

    res
      .status(201)
      .location(`/api/tasks/${task.id}`)
      .json({ message: 'Task created successfully', data: toTaskResponse(task) });
  };

  updateStatus = async (req: Request, res: Response): Promise<void> => {
    const { id } = taskIdParamsSchema.parse(req.params);
    const { status } = updateTaskStatusBodySchema.parse(req.body ?? {});
    const task = await this.useCases.updateTaskStatus.execute({ id, status });

    res.status(200).json({ message: 'Task status updated successfully', data: toTaskResponse(task) });
  };
}

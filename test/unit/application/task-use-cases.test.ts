import assert from 'node:assert/strict';
import { CreateTaskUseCase } from '../../../src/application/use-cases/create-task';
import { ListTasksUseCase } from '../../../src/application/use-cases/list-tasks';
import { UpdateTaskStatusUseCase } from '../../../src/application/use-cases/update-task-status';
import { NotFoundError, ValidationError } from '../../../src/domain/errors';
import { InMemoryTaskRepository } from '../../helpers/in-memory-task.repository';

describe('Use case: CreateTask', () => {
  it('applies the domain rules and saves the task', async () => {
    const repository = new InMemoryTaskRepository();
    const createTask = new CreateTaskUseCase(repository);

    const task = await createTask.execute({ title: '  Plan sprint  ' });

    assert.equal(task.id, 1);
    assert.equal(task.title, 'Plan sprint');
    assert.equal(task.status, 'pending');

    const page = await repository.findPage({ page: 1, pageSize: 10 });
    assert.equal(page.totalItems, 1, 'the task should be saved');
  });

  it('does not save anything when the domain rejects the task', async () => {
    const repository = new InMemoryTaskRepository();
    const createTask = new CreateTaskUseCase(repository);

    await assert.rejects(createTask.execute({ title: ' ' }), ValidationError);

    const page = await repository.findPage({ page: 1, pageSize: 10 });
    assert.equal(page.totalItems, 0);
  });
});

describe('Use case: UpdateTaskStatus', () => {
  it('updates the status of an existing task', async () => {
    const repository = new InMemoryTaskRepository([{ title: 'Ship it' }]);
    const updateStatus = new UpdateTaskStatusUseCase(repository);

    const task = await updateStatus.execute({ id: 1, status: 'completed' });

    assert.equal(task.status, 'completed');
  });

  it('throws NotFoundError for an unknown id', async () => {
    const updateStatus = new UpdateTaskStatusUseCase(new InMemoryTaskRepository());

    await assert.rejects(
      updateStatus.execute({ id: 42, status: 'completed' }),
      (error) => error instanceof NotFoundError && error.message === 'Task with id 42 was not found',
    );
  });
});

describe('Use case: ListTasks', () => {
  it('works out the number of pages', async () => {
    const seed = Array.from({ length: 23 }, (_, i) => ({ title: `Task ${i + 1}` }));
    const listTasks = new ListTasksUseCase(new InMemoryTaskRepository(seed));

    const result = await listTasks.execute({ page: 3, pageSize: 10 });

    assert.deepEqual(result.pagination, { page: 3, pageSize: 10, totalItems: 23, totalPages: 3 });
    assert.equal(result.tasks.length, 3);
  });

  it('reports zero pages when there are no tasks', async () => {
    const listTasks = new ListTasksUseCase(new InMemoryTaskRepository());

    const result = await listTasks.execute({ page: 1, pageSize: 10 });

    assert.equal(result.pagination.totalPages, 0);
  });
});

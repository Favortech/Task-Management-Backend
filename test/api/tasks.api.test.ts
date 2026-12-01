import assert from 'node:assert/strict';
import type { Express } from 'express';
import request from 'supertest';
import type { TaskRepository } from '../../src/application/ports/task-repository';
import { silentLogger } from '../../src/infrastructure/logging/console-logger';
import { createTaskUseCases } from '../../src/main/container';
import { createApp } from '../../src/presentation/http/app';
import { InMemoryTaskRepository } from '../helpers/in-memory-task.repository';

function buildApp(repository: TaskRepository = seededRepository()): Express {
  return createApp({ taskUseCases: createTaskUseCases(repository), logger: silentLogger, logRequests: false });
}

function seededRepository(): InMemoryTaskRepository {
  return new InMemoryTaskRepository([
    { title: 'Write the README', description: 'Setup and test instructions', status: 'pending' },
    { title: 'Build the API', status: 'in_progress' },
    { title: 'Create the tasks table', status: 'completed' },
  ]);
}

describe('Tasks API', () => {
  let app: Express;

  beforeEach(() => {
    app = buildApp();
  });

  describe('GET /api/tasks', () => {
    it('returns all tasks with a 200', async () => {
      const res = await request(app).get('/api/tasks').expect('Content-Type', /json/).expect(200);

      assert.ok(Array.isArray(res.body.data));
      assert.equal(res.body.data.length, 3);

      const [task] = res.body.data;
      assert.equal(typeof task.id, 'number');
      assert.equal(typeof task.title, 'string');
      assert.ok(['pending', 'in_progress', 'completed'].includes(task.status));
      assert.ok(!Number.isNaN(Date.parse(task.createdAt)), 'createdAt should be an ISO date string');
    });

    it('filters tasks by status', async () => {
      const res = await request(app).get('/api/tasks').query({ status: 'completed' }).expect(200);

      assert.equal(res.body.data.length, 1);
      assert.equal(res.body.data[0].title, 'Create the tasks table');
    });

    it('returns an empty list when there are no tasks', async () => {
      const res = await request(buildApp(new InMemoryTaskRepository())).get('/api/tasks').expect(200);

      assert.deepEqual(res.body.data, []);
      assert.equal(res.body.pagination.totalItems, 0);
      assert.equal(res.body.pagination.totalPages, 0);
    });

    it('rejects an unknown status filter with a 400', async () => {
      const res = await request(app).get('/api/tasks').query({ status: 'done' }).expect(400);

      assert.equal(res.body.error.message, 'Validation failed');
      assert.equal(res.body.error.details[0].field, 'status');
    });

    it('includes pagination info and per-status counts', async () => {
      const res = await request(app).get('/api/tasks').query({ status: 'pending' }).expect(200);

      assert.deepEqual(res.body.pagination, { page: 1, pageSize: 10, totalItems: 1, totalPages: 1 });
      assert.deepEqual(res.body.statusCounts, { pending: 1, in_progress: 1, completed: 1 });
    });

    it('searches titles case-insensitively', async () => {
      const res = await request(app).get('/api/tasks').query({ search: 'API' }).expect(200);

      assert.equal(res.body.data.length, 1);
      assert.equal(res.body.data[0].title, 'Build the API');
      assert.deepEqual(res.body.statusCounts, { pending: 0, in_progress: 1, completed: 0 });
    });
  });

  describe('GET /api/tasks pagination', () => {
    const manyTasks = () =>
      new InMemoryTaskRepository(Array.from({ length: 25 }, (_, i) => ({ title: `Task ${i + 1}` })));

    it('returns the requested page', async () => {
      const res = await request(buildApp(manyTasks()))
        .get('/api/tasks')
        .query({ page: 2, pageSize: 10 })
        .expect(200);

      assert.equal(res.body.data.length, 10);
      assert.equal(res.body.data[0].title, 'Task 15');
      assert.deepEqual(res.body.pagination, { page: 2, pageSize: 10, totalItems: 25, totalPages: 3 });
    });

    it('returns a partial last page', async () => {
      const res = await request(buildApp(manyTasks()))
        .get('/api/tasks')
        .query({ page: 3, pageSize: 10 })
        .expect(200);

      assert.equal(res.body.data.length, 5);
    });

    it('returns an empty list for a page past the end', async () => {
      const res = await request(buildApp(manyTasks())).get('/api/tasks').query({ page: 99 }).expect(200);

      assert.deepEqual(res.body.data, []);
      assert.equal(res.body.pagination.totalPages, 3);
    });

    it('defaults to page 1 with 10 tasks per page', async () => {
      const res = await request(buildApp(manyTasks())).get('/api/tasks').expect(200);

      assert.equal(res.body.data.length, 10);
      assert.equal(res.body.pagination.page, 1);
      assert.equal(res.body.pagination.pageSize, 10);
    });

    it('rejects invalid page and pageSize values', async () => {
      const invalid = [{ page: 0 }, { page: 'abc' }, { pageSize: 0 }, { pageSize: 101 }, { pageSize: 2.5 }];

      for (const query of invalid) {
        const res = await request(app).get('/api/tasks').query(query).expect(400);
        const field = Object.keys(query)[0];
        assert.equal(res.body.error.details[0].field, field, `${JSON.stringify(query)} should be rejected`);
      }
    });
  });

  describe('POST /api/tasks', () => {
    it('creates a task and returns it with a 201', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: '  Review pull request  ', description: 'Check the CI run first' })
        .expect(201);

      const created = res.body.data;
      assert.equal(res.body.message, 'Task created successfully');
      assert.equal(res.headers.location, `/api/tasks/${created.id}`);
      assert.equal(created.title, 'Review pull request', 'title should be trimmed');
      assert.equal(created.description, 'Check the CI run first');
      assert.equal(created.status, 'pending', 'status should default to pending');

      const list = await request(app).get('/api/tasks').expect(200);
      assert.ok(list.body.data.some((t: { id: number }) => t.id === created.id));
    });

    it('accepts an explicit valid status and no description', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'Deploy to staging', status: 'in_progress' })
        .expect(201);

      assert.equal(res.body.data.status, 'in_progress');
      assert.equal(res.body.data.description, '');
    });

    it('rejects a task with no title', async () => {
      const res = await request(app).post('/api/tasks').send({ description: 'No title here' }).expect(400);

      assert.equal(res.body.error.message, 'Validation failed');
      assert.deepEqual(res.body.error.details, [{ field: 'title', message: 'Title is required' }]);
    });

    it('rejects a title that is only whitespace', async () => {
      const res = await request(app).post('/api/tasks').send({ title: '    ' }).expect(400);

      assert.equal(res.body.error.details[0].field, 'title');
    });

    it('rejects a title that is too long', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'x'.repeat(256) })
        .expect(400);

      assert.match(res.body.error.details[0].message, /255 characters/);
    });

    it('rejects an invalid status', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .send({ title: 'Valid title', status: 'archived' })
        .expect(400);

      assert.equal(res.body.error.details[0].field, 'status');
    });

    it('rejects a request with no body', async () => {
      await request(app).post('/api/tasks').expect(400);
    });

    it('rejects malformed JSON', async () => {
      const res = await request(app)
        .post('/api/tasks')
        .set('Content-Type', 'application/json')
        .send('{"title": "oops"')
        .expect(400);

      assert.equal(res.body.error.message, 'Request body must be valid JSON');
    });
  });

  describe('PATCH /api/tasks/:id/status', () => {
    it("updates a task's status", async () => {
      const res = await request(app)
        .patch('/api/tasks/1/status')
        .send({ status: 'completed' })
        .expect(200);

      assert.equal(res.body.message, 'Task status updated successfully');
      assert.equal(res.body.data.id, 1);
      assert.equal(res.body.data.status, 'completed');

      const list = await request(app).get('/api/tasks').query({ status: 'completed' }).expect(200);
      assert.ok(list.body.data.some((t: { id: number }) => t.id === 1));
    });

    it('returns 404 for a task that does not exist', async () => {
      const res = await request(app)
        .patch('/api/tasks/9999/status')
        .send({ status: 'completed' })
        .expect(404);

      assert.equal(res.body.error.message, 'Task with id 9999 was not found');
    });

    it('rejects an invalid status value', async () => {
      const res = await request(app)
        .patch('/api/tasks/1/status')
        .send({ status: 'finished' })
        .expect(400);

      assert.equal(res.body.error.details[0].field, 'status');
    });

    it('rejects a missing status', async () => {
      await request(app).patch('/api/tasks/1/status').send({}).expect(400);
    });

    it('rejects an id that is not a positive whole number', async () => {
      for (const badId of ['abc', '0', '-4', '1.5']) {
        const res = await request(app)
          .patch(`/api/tasks/${badId}/status`)
          .send({ status: 'completed' })
          .expect(400);

        assert.equal(res.body.error.details[0].field, 'id', `id "${badId}" should be rejected`);
      }
    });
  });

  describe('error handling', () => {
    it('returns 404 JSON for unknown routes', async () => {
      const res = await request(app).get('/api/does-not-exist').expect(404);

      assert.match(res.body.error.message, /does not exist/);
    });

    it('returns a generic 500 when the database fails', async () => {
      const brokenRepository: TaskRepository = {
        findPage: () => Promise.reject(new Error('Connection lost: ECONNRESET')),
        create: () => Promise.reject(new Error('unused')),
        updateStatus: () => Promise.reject(new Error('unused')),
      };

      const res = await request(buildApp(brokenRepository)).get('/api/tasks').expect(500);

      assert.equal(res.body.error.message, 'Something went wrong on our side. Please try again later.');
      assert.doesNotMatch(JSON.stringify(res.body), /ECONNRESET/, 'internal details must not leak');
    });
  });
});

describe('GET /api/health', () => {
  it('reports that the API is up', async () => {
    const res = await request(buildApp()).get('/api/health').expect(200);

    assert.deepEqual(res.body, { status: 'ok' });
  });
});

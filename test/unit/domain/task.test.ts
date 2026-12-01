import assert from 'node:assert/strict';
import { ValidationError } from '../../../src/domain/errors';
import { createNewTask, isTaskStatus } from '../../../src/domain/task';

describe('Domain: createNewTask', () => {
  it('trims the title and description', () => {
    const task = createNewTask({ title: '  Write docs  ', description: '  for the API  ' });

    assert.equal(task.title, 'Write docs');
    assert.equal(task.description, 'for the API');
  });

  it('defaults status to pending and description to an empty string', () => {
    const task = createNewTask({ title: 'Write docs' });

    assert.equal(task.status, 'pending');
    assert.equal(task.description, '');
  });

  it('treats a null description as empty', () => {
    assert.equal(createNewTask({ title: 'Write docs', description: null }).description, '');
  });

  it('keeps an explicit status', () => {
    assert.equal(createNewTask({ title: 'Write docs', status: 'completed' }).status, 'completed');
  });

  it('rejects a blank title', () => {
    assert.throws(
      () => createNewTask({ title: '   ' }),
      (error) =>
        error instanceof ValidationError &&
        error.details.length === 1 &&
        error.details[0]?.field === 'title' &&
        error.details[0]?.message === 'Title is required',
    );
  });

  it('rejects a title longer than 255 characters but accepts exactly 255', () => {
    assert.doesNotThrow(() => createNewTask({ title: 'x'.repeat(255) }));
    assert.throws(() => createNewTask({ title: 'x'.repeat(256) }), ValidationError);
  });

  it('rejects a description longer than 2000 characters', () => {
    assert.throws(
      () => createNewTask({ title: 'ok', description: 'x'.repeat(2001) }),
      (error) => error instanceof ValidationError && error.details[0]?.field === 'description',
    );
  });

  it('reports every broken rule at once', () => {
    assert.throws(
      () => createNewTask({ title: '', description: 'x'.repeat(2001) }),
      (error) => error instanceof ValidationError && error.details.length === 2,
    );
  });
});

describe('Domain: isTaskStatus', () => {
  it('accepts the three statuses and nothing else', () => {
    assert.ok(isTaskStatus('pending'));
    assert.ok(isTaskStatus('in_progress'));
    assert.ok(isTaskStatus('completed'));
    assert.ok(!isTaskStatus('Pending'));
    assert.ok(!isTaskStatus('done'));
  });
});

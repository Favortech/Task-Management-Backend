import { ValidationError, type FieldError } from './errors';

export const TASK_STATUSES = ['pending', 'in_progress', 'completed'] as const;

export type TaskStatus = (typeof TASK_STATUSES)[number];

export const TASK_TITLE_MAX_LENGTH = 255;
export const TASK_DESCRIPTION_MAX_LENGTH = 2000;
export const DEFAULT_TASK_STATUS: TaskStatus = 'pending';

export interface Task {
  id: number;
  title: string;
  description: string;
  status: TaskStatus;
  createdAt: Date;
  updatedAt: Date;
}

export interface NewTask {
  title: string;
  description: string;
  status: TaskStatus;
}

export interface NewTaskDetails {
  title: string;
  description?: string | null;
  status?: TaskStatus;
}

export function isTaskStatus(value: string): value is TaskStatus {
  return (TASK_STATUSES as readonly string[]).includes(value);
}

export function createNewTask(details: NewTaskDetails): NewTask {
  const title = details.title.trim();
  const description = (details.description ?? '').trim();
  const status = details.status ?? DEFAULT_TASK_STATUS;

  const problems: FieldError[] = [];

  if (title.length === 0) {
    problems.push({ field: 'title', message: 'Title is required' });
  } else if (title.length > TASK_TITLE_MAX_LENGTH) {
    problems.push({ field: 'title', message: `Title must be ${TASK_TITLE_MAX_LENGTH} characters or fewer` });
  }

  if (description.length > TASK_DESCRIPTION_MAX_LENGTH) {
    problems.push({
      field: 'description',
      message: `Description must be ${TASK_DESCRIPTION_MAX_LENGTH} characters or fewer`,
    });
  }

  if (!isTaskStatus(status)) {
    problems.push({ field: 'status', message: `Status must be one of: ${TASK_STATUSES.join(', ')}` });
  }

  if (problems.length > 0) {
    throw new ValidationError(problems);
  }

  return { title, description, status };
}

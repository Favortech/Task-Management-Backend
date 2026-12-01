import { z } from 'zod';
import { TASK_STATUSES } from '../../../domain/task';

export const SEARCH_MAX_LENGTH = 100;
export const DEFAULT_PAGE_SIZE = 10;
export const MAX_PAGE_SIZE = 100;

const INT_MAX = 2_147_483_647;

const statusSchema = z.enum(TASK_STATUSES, {
  error: `Status must be one of: ${TASK_STATUSES.join(', ')}`,
});

export const createTaskBodySchema = z.object({
  title: z.string({ error: 'Title is required' }),
  description: z.string({ error: 'Description must be text' }).nullish(),
  status: statusSchema.optional(),
});

export const updateTaskStatusBodySchema = z.object({
  status: statusSchema,
});

const invalidIdMessage = 'Task id must be a positive whole number';

export const taskIdParamsSchema = z.object({
  id: z.coerce
    .number({ error: invalidIdMessage })
    .int(invalidIdMessage)
    .positive(invalidIdMessage)
    .max(INT_MAX, invalidIdMessage),
});

const pageMessage = 'Page must be a positive whole number';
const pageSizeMessage = `Page size must be a whole number between 1 and ${MAX_PAGE_SIZE}`;

export const listTasksQuerySchema = z.object({
  status: statusSchema.optional(),
  search: z
    .string()
    .trim()
    .max(SEARCH_MAX_LENGTH, `Search must be ${SEARCH_MAX_LENGTH} characters or fewer`)
    .optional()
    .transform((value) => value || undefined),
  page: z.coerce.number({ error: pageMessage }).int(pageMessage).min(1, pageMessage).max(INT_MAX, pageMessage).default(1),
  pageSize: z.coerce
    .number({ error: pageSizeMessage })
    .int(pageSizeMessage)
    .min(1, pageSizeMessage)
    .max(MAX_PAGE_SIZE, pageSizeMessage)
    .default(DEFAULT_PAGE_SIZE),
});

import cors from 'cors';
import express, { type Express } from 'express';
import helmet from 'helmet';
import morgan from 'morgan';
import type { Logger } from '../../application/ports/logger';
import type { TaskUseCases } from '../../application/task-use-cases';
import { TaskController } from './controllers/task.controller';
import { createErrorHandler } from './middleware/error-handler';
import { notFoundHandler } from './middleware/not-found';
import { createTaskRouter } from './routes/task.routes';

export interface AppOptions {
  taskUseCases: TaskUseCases;
  logger: Logger;
  corsOrigins?: string[];
  logRequests?: boolean;
}

export function createApp({
  taskUseCases,
  logger,
  corsOrigins = ['http://localhost:5173'],
  logRequests = true,
}: AppOptions): Express {
  const app = express();

  app.use(helmet());
  app.use(cors({ origin: corsOrigins }));
  app.use(express.json({ limit: '100kb' }));

  if (logRequests) {
    app.use(morgan('dev'));
  }

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  app.use('/api/tasks', createTaskRouter(new TaskController(taskUseCases)));

  // Keep these two last.
  app.use(notFoundHandler);
  app.use(createErrorHandler(logger));

  return app;
}

import type { Logger } from '../../application/ports/logger';

export const consoleLogger: Logger = console;

export const silentLogger: Logger = {
  info: () => {},
  error: () => {},
};

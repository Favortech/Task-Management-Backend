export interface FieldError {
  field: string;
  message: string;
}

export abstract class DomainError extends Error {
  constructor(message: string) {
    super(message);
    this.name = new.target.name;
  }
}

export class NotFoundError extends DomainError {}

export class ValidationError extends DomainError {
  readonly details: FieldError[];

  constructor(details: FieldError[]) {
    super('Validation failed');
    this.details = details;
  }
}

import type { Queryable } from './store';

export interface RepositoryContext {
  readonly db: Queryable;
  readonly deviceId: string;
  now(): number;
  newId(): string;
}

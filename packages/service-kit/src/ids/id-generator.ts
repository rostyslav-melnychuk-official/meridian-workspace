import { v7 as uuidv7 } from 'uuid';

/** Port for new entity ids. Inject it instead of generating ids inline, so tests get stable ids. */
export abstract class IdGenerator {
  /** A new unique id (a UUID string in production). */
  abstract next(): string;
}

/** UUIDv7: time-ordered, so new rows land at the end of B-tree indexes. */
export class UuidV7IdGenerator extends IdGenerator {
  next(): string {
    return uuidv7();
  }
}

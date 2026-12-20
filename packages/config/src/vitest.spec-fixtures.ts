// Dependencies declared in another module, as Nest providers usually are.
export abstract class Clock {
  abstract now(): Date;
}

export class Repository {
  find(id: string): string | undefined {
    return id || undefined;
  }
}

import type { User } from '../../domain/user.js';

export abstract class UserRepository {
  abstract findById(id: string): Promise<User | null>;
  abstract findByGoogleSubject(subject: string): Promise<User | null>;
}

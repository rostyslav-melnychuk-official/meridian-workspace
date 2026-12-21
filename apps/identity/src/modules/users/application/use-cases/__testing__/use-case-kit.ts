import { Actor } from '@meridian/service-kit';
import { FixedClock, SequentialIdGenerator } from '@meridian/service-kit/testing';
import { AdminEmail } from '../../../domain/admin-email.js';
import type { GoogleProfile } from '../../../domain/google-profile.js';
import {
  InMemoryIdentityData,
  InMemoryPermissionGrantRepository,
  InMemorySessionRepository,
  InMemorySignInStore,
  InMemoryUserRepository,
} from '../../ports/__fakes__/in-memory-identity.store.js';
import { SequentialTokenGenerator } from '../../ports/__fakes__/sequential-token.generator.js';
import { StubOAuthProvider } from '../../ports/__fakes__/stub-oauth.provider.js';
import { CompleteSignInUseCase } from '../complete-sign-in.use-case.js';
import { GetUserProfilesUseCase } from '../get-user-profiles.use-case.js';
import { GrantPermissionUseCase } from '../grant-permission.use-case.js';
import { ListUsersUseCase } from '../list-users.use-case.js';
import { RevokePermissionUseCase } from '../revoke-permission.use-case.js';
import { SetUpAdminUseCase } from '../set-up-admin.use-case.js';
import { SignOutUseCase } from '../sign-out.use-case.js';
import { StartSignInUseCase } from '../start-sign-in.use-case.js';
import { ValidateSessionUseCase } from '../validate-session.use-case.js';

export const champion: GoogleProfile = {
  subject: 'google-1',
  email: 'champion@example.com',
  emailVerified: true,
  displayName: 'Чемпіон',
  avatarUrl: 'https://lh3.googleusercontent.com/a/photo',
};

/** A verified profile for `name`, as the fake provider would make it. */
export function profileOf(name: string, email = `${name}@example.com`): GoogleProfile {
  return {
    subject: `google-${name}`,
    email,
    emailVerified: true,
    displayName: name,
    avatarUrl: null,
  };
}

/** Every identity use case over shared in-memory adapters, with a fixed clock. */
export function useCaseKit({ adminEmail }: { adminEmail?: string } = {}) {
  const data = new InMemoryIdentityData();
  const users = new InMemoryUserRepository(data);
  const sessions = new InMemorySessionRepository(data);
  const signIns = new InMemorySignInStore(data);
  const grants = new InMemoryPermissionGrantRepository(data);
  const provider = new StubOAuthProvider();
  const tokens = new SequentialTokenGenerator();
  const ids = new SequentialIdGenerator();
  const clock = new FixedClock('2026-12-20T10:00:00.000Z');
  let admin = AdminEmail.of(adminEmail);

  const start = new StartSignInUseCase(signIns, provider, tokens, clock);
  const complete = () =>
    new CompleteSignInUseCase(signIns, users, grants, admin, provider, tokens, ids, clock);
  const validate = new ValidateSessionUseCase(sessions, users, grants, tokens, clock);
  const signOut = new SignOutUseCase(sessions, tokens);
  const setUpAdmin = () => new SetUpAdminUseCase(users, grants, admin, clock);
  const listUsers = new ListUsersUseCase(users, grants);
  const grant = new GrantPermissionUseCase(users, grants, clock);
  const revoke = new RevokePermissionUseCase(users, grants);
  const profiles = new GetUserProfilesUseCase(users);

  let codes = 0;
  /** A whole sign-in with `profile`. */
  async function signIn(profile: GoogleProfile = champion, returnTo = '/') {
    codes += 1;
    const code = `code-${codes.toString()}`;
    provider.profiles.set(code, profile);
    const { state } = await start.execute({ returnTo });
    return complete().execute({ state, code });
  }

  return {
    data,
    users,
    sessions,
    grants,
    provider,
    clock,
    start,
    get complete() {
      return complete();
    },
    validate,
    signOut,
    get setUpAdmin() {
      return setUpAdmin();
    },
    listUsers,
    grant,
    revoke,
    profiles,
    signIn,
    /** Restarts with a different ADMIN_EMAIL (data is kept). */
    setAdminEmail(value: string | undefined) {
      admin = AdminEmail.of(value);
    },
    /** The actor a user's requests carry, with the permissions identity stored for them. */
    async actorOf(userId: string, claimed?: readonly string[]) {
      const held = (await grants.listForUser(userId)).map((g) => g.permission);
      return new Actor(userId, claimed ?? held);
    },
  };
}

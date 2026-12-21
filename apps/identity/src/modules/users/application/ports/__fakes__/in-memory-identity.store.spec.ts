import { identityStoreContract } from '../__contracts__/identity-store.contract.js';
import {
  InMemoryIdentityData,
  InMemoryPermissionGrantRepository,
  InMemorySessionRepository,
  InMemorySignInStore,
  InMemoryUserRepository,
} from './in-memory-identity.store.js';

identityStoreContract(() => {
  const data = new InMemoryIdentityData();
  return Promise.resolve({
    users: new InMemoryUserRepository(data),
    sessions: new InMemorySessionRepository(data),
    signIns: new InMemorySignInStore(data),
    grants: new InMemoryPermissionGrantRepository(data),
  });
});

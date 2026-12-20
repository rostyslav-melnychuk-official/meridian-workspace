import { pingRepositoryContract } from '../__contracts__/ping-repository.contract.js';
import { InMemoryPingRepository } from './in-memory-ping.repository.js';

pingRepositoryContract(() => new InMemoryPingRepository());

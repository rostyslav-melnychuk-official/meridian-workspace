import { campaignRepositoryContract } from '../__contracts__/campaign-repository.contract.js';
import { InMemoryCampaignRepository } from './in-memory-campaign.repository.js';

campaignRepositoryContract(() => Promise.resolve(new InMemoryCampaignRepository()));

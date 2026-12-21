import { Module } from '@nestjs/common';
import { RepositoryCampaignsFacade } from './application/facade/repository-campaigns.facade.js';
import { CampaignRepository } from './application/ports/campaign.repository.js';
import { InviteCodeGenerator } from './application/ports/invite-code.generator.js';
import { CreateCampaignUseCase } from './application/use-cases/create-campaign.use-case.js';
import { GetCampaignUseCase } from './application/use-cases/get-campaign.use-case.js';
import { GetInviteUseCase } from './application/use-cases/get-invite.use-case.js';
import { JoinCampaignUseCase } from './application/use-cases/join-campaign.use-case.js';
import { ListMyCampaignsUseCase } from './application/use-cases/list-my-campaigns.use-case.js';
import { RegenerateInviteCodeUseCase } from './application/use-cases/regenerate-invite-code.use-case.js';
import { RemoveMemberUseCase } from './application/use-cases/remove-member.use-case.js';
import { RenameCampaignUseCase } from './application/use-cases/rename-campaign.use-case.js';
import { CryptoInviteCodeGenerator } from './infrastructure/invite-codes/crypto-invite-code.generator.js';
import { PrismaCampaignRepository } from './infrastructure/persistence/prisma-campaign.repository.js';
import { CampaignsFacade } from './campaigns.facade.js';
import { CampaignsGrpcController } from './presentation/grpc/campaigns.grpc-controller.js';

/** Campaigns, their members and invite links (campaigns spec, ADR-020). */
@Module({
  controllers: [CampaignsGrpcController],
  providers: [
    CreateCampaignUseCase,
    ListMyCampaignsUseCase,
    GetCampaignUseCase,
    RenameCampaignUseCase,
    RegenerateInviteCodeUseCase,
    GetInviteUseCase,
    JoinCampaignUseCase,
    RemoveMemberUseCase,
    { provide: CampaignRepository, useClass: PrismaCampaignRepository },
    { provide: InviteCodeGenerator, useClass: CryptoInviteCodeGenerator },
    { provide: CampaignsFacade, useClass: RepositoryCampaignsFacade },
  ],
  exports: [CampaignsFacade],
})
export class CampaignsModule {}

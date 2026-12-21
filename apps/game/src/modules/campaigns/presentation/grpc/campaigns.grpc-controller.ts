import type { Metadata } from '@grpc/grpc-js';
import {
  CAMPAIGN_SERVICE_NAME,
  type CampaignServiceController,
  type CreateCampaignRequest,
  type CreateCampaignResponse,
  type GetCampaignRequest,
  type GetCampaignResponse,
  type GetInviteRequest,
  type GetInviteResponse,
  type JoinCampaignRequest,
  type JoinCampaignResponse,
  type ListMyCampaignsRequest,
  type ListMyCampaignsResponse,
  type RegenerateInviteCodeRequest,
  type RegenerateInviteCodeResponse,
  type RemoveMemberRequest,
  type RemoveMemberResponse,
  type RenameCampaignRequest,
  type RenameCampaignResponse,
} from '@meridian/contracts/game/v1/campaign_service';
import { actorFromMetadata } from '@meridian/service-kit/grpc';
import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { CreateCampaignUseCase } from '../../application/use-cases/create-campaign.use-case.js';
import { GetCampaignUseCase } from '../../application/use-cases/get-campaign.use-case.js';
import { GetInviteUseCase } from '../../application/use-cases/get-invite.use-case.js';
import { JoinCampaignUseCase } from '../../application/use-cases/join-campaign.use-case.js';
import { ListMyCampaignsUseCase } from '../../application/use-cases/list-my-campaigns.use-case.js';
import { RegenerateInviteCodeUseCase } from '../../application/use-cases/regenerate-invite-code.use-case.js';
import { RemoveMemberUseCase } from '../../application/use-cases/remove-member.use-case.js';
import { RenameCampaignUseCase } from '../../application/use-cases/rename-campaign.use-case.js';
import { CampaignsGrpcMapper as M } from './campaigns.grpc-mapper.js';

/**
 * CampaignService (ADR-020). Every RPC needs the actor in metadata. Requests can carry invite
 * codes, so nothing here logs a request.
 */
@Controller()
export class CampaignsGrpcController implements CampaignServiceController {
  constructor(
    private readonly createUseCase: CreateCampaignUseCase,
    private readonly listMineUseCase: ListMyCampaignsUseCase,
    private readonly getUseCase: GetCampaignUseCase,
    private readonly renameUseCase: RenameCampaignUseCase,
    private readonly regenerateUseCase: RegenerateInviteCodeUseCase,
    private readonly getInviteUseCase: GetInviteUseCase,
    private readonly joinUseCase: JoinCampaignUseCase,
    private readonly removeUseCase: RemoveMemberUseCase,
  ) {}

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'createCampaign')
  async createCampaign(req: CreateCampaignRequest, md: Metadata): Promise<CreateCampaignResponse> {
    const view = await this.createUseCase.execute({ actor: actorFromMetadata(md), name: req.name });
    return { campaign: M.campaign(view) };
  }

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'listMyCampaigns')
  async listMyCampaigns(
    _req: ListMyCampaignsRequest,
    md: Metadata,
  ): Promise<ListMyCampaignsResponse> {
    const listings = await this.listMineUseCase.execute({ actor: actorFromMetadata(md) });
    return { campaigns: listings.map((l) => M.summary(l)) };
  }

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'getCampaign')
  async getCampaign(req: GetCampaignRequest, md: Metadata): Promise<GetCampaignResponse> {
    const view = await this.getUseCase.execute({
      actor: actorFromMetadata(md),
      campaignId: req.campaignId,
    });
    return { campaign: M.campaign(view) };
  }

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'renameCampaign')
  async renameCampaign(req: RenameCampaignRequest, md: Metadata): Promise<RenameCampaignResponse> {
    const view = await this.renameUseCase.execute({
      actor: actorFromMetadata(md),
      campaignId: req.campaignId,
      name: req.name,
    });
    return { campaign: M.campaign(view) };
  }

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'regenerateInviteCode')
  async regenerateInviteCode(
    req: RegenerateInviteCodeRequest,
    md: Metadata,
  ): Promise<RegenerateInviteCodeResponse> {
    const inviteCode = await this.regenerateUseCase.execute({
      actor: actorFromMetadata(md),
      campaignId: req.campaignId,
    });
    return { inviteCode };
  }

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'getInvite')
  async getInvite(req: GetInviteRequest, md: Metadata): Promise<GetInviteResponse> {
    return M.invite(
      await this.getInviteUseCase.execute({ actor: actorFromMetadata(md), code: req.inviteCode }),
    );
  }

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'joinCampaign')
  async joinCampaign(req: JoinCampaignRequest, md: Metadata): Promise<JoinCampaignResponse> {
    const campaignId = await this.joinUseCase.execute({
      actor: actorFromMetadata(md),
      code: req.inviteCode,
    });
    return { campaignId };
  }

  @GrpcMethod(CAMPAIGN_SERVICE_NAME, 'removeMember')
  async removeMember(req: RemoveMemberRequest, md: Metadata): Promise<RemoveMemberResponse> {
    await this.removeUseCase.execute({
      actor: actorFromMetadata(md),
      campaignId: req.campaignId,
      userId: req.userId,
    });
    return {};
  }
}

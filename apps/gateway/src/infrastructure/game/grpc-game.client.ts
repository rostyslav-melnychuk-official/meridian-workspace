import type { CampaignSummary } from '@meridian/api-schemas';
import {
  CAMPAIGN_SERVICE_NAME,
  type CampaignServiceClient,
} from '@meridian/contracts/game/v1/campaign_service';
import type { Actor } from '@meridian/service-kit';
import { grpcMetadataOf } from '@meridian/service-kit/grpc';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';
import { firstValueFrom, timeout, type Observable } from 'rxjs';
import { GatewayConfig } from '../../config/gateway.config.js';
import { GameClient, type GameCampaign, type GameInvite } from './game.client.js';
import { GameMapper } from './game.mapper.js';

export const GAME_GRPC = Symbol('GAME_GRPC');

/**
 * game over gRPC, always on behalf of the actor (x-user-id / x-user-permissions). Every call has the
 * configured deadline; errors propagate to ProblemDetailsFilter.
 */
@Injectable()
export class GrpcGameClient extends GameClient implements OnModuleInit {
  private campaigns!: CampaignServiceClient;

  constructor(
    @Inject(GAME_GRPC) private readonly grpc: ClientGrpc,
    private readonly config: GatewayConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    this.campaigns = this.grpc.getService<CampaignServiceClient>(CAMPAIGN_SERVICE_NAME);
  }

  async listMyCampaigns(actor: Actor): Promise<CampaignSummary[]> {
    return GameMapper.toCampaignSummaries(
      await this.call(this.campaigns.listMyCampaigns({}, grpcMetadataOf(actor))),
    );
  }

  async createCampaign(actor: Actor, name: string): Promise<GameCampaign> {
    const res = await this.call(this.campaigns.createCampaign({ name }, grpcMetadataOf(actor)));
    return GameMapper.toCampaign(res.campaign);
  }

  async getCampaign(actor: Actor, campaignId: string): Promise<GameCampaign> {
    const res = await this.call(this.campaigns.getCampaign({ campaignId }, grpcMetadataOf(actor)));
    return GameMapper.toCampaign(res.campaign);
  }

  async renameCampaign(actor: Actor, campaignId: string, name: string): Promise<GameCampaign> {
    const res = await this.call(
      this.campaigns.renameCampaign({ campaignId, name }, grpcMetadataOf(actor)),
    );
    return GameMapper.toCampaign(res.campaign);
  }

  async regenerateInviteCode(actor: Actor, campaignId: string): Promise<string> {
    const res = await this.call(
      this.campaigns.regenerateInviteCode({ campaignId }, grpcMetadataOf(actor)),
    );
    return res.inviteCode;
  }

  async getInvite(actor: Actor, inviteCode: string): Promise<GameInvite> {
    return GameMapper.toInvite(
      await this.call(this.campaigns.getInvite({ inviteCode }, grpcMetadataOf(actor))),
    );
  }

  async joinCampaign(actor: Actor, inviteCode: string): Promise<string> {
    const res = await this.call(this.campaigns.joinCampaign({ inviteCode }, grpcMetadataOf(actor)));
    return res.campaignId;
  }

  async removeMember(actor: Actor, campaignId: string, userId: string): Promise<void> {
    await this.call(this.campaigns.removeMember({ campaignId, userId }, grpcMetadataOf(actor)));
  }

  /** One unary call with the configured deadline. */
  private call<T>(request: Observable<T>): Promise<T> {
    return firstValueFrom(request.pipe(timeout(this.config.grpc.deadlineMs)));
  }
}

import {
  CampaignDetailSchema,
  CampaignListResponseSchema,
  CampaignMemberParamsSchema,
  CampaignParamsSchema,
  CreateCampaignRequestSchema,
  InviteCodeResponseSchema,
  ProblemSchema,
  RenameCampaignRequestSchema,
} from '@meridian/api-schemas';
import { Body, Controller, Delete, Get, HttpCode, Param, Patch, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { GameClient } from '../../../../infrastructure/game/game.client.js';
import type { Actor } from '../../../../presentation/http/auth/actor.js';
import { CurrentActor } from '../../../../presentation/http/auth/current-session.decorator.js';
import { RequirePermission } from '../../../../presentation/http/auth/require-permission.js';
import { CampaignViews } from './campaign-views.js';

class CampaignListResponseDto extends createZodDto(CampaignListResponseSchema) {}
class CampaignDetailDto extends createZodDto(CampaignDetailSchema) {}
class InviteCodeResponseDto extends createZodDto(InviteCodeResponseSchema) {}
class CreateCampaignRequestDto extends createZodDto(CreateCampaignRequestSchema) {}
class RenameCampaignRequestDto extends createZodDto(RenameCampaignRequestSchema) {}
class CampaignParamsDto extends createZodDto(CampaignParamsSchema) {}
class CampaignMemberParamsDto extends createZodDto(CampaignMemberParamsSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

/**
 * Campaigns and their members (campaigns spec, ADR-020). `game` decides every access question:
 * membership, being the GM, the create permission.
 */
@ApiTags('campaigns')
@Controller('campaigns')
export class CampaignsController {
  constructor(
    private readonly game: GameClient,
    private readonly views: CampaignViews,
  ) {}

  /** The campaigns the caller is a member of, by name. */
  @Get()
  @ZodResponse({ status: 200, type: CampaignListResponseDto, description: 'Your campaigns' })
  async list(@CurrentActor() actor: Actor) {
    return { campaigns: await this.game.listMyCampaigns(actor) };
  }

  /** Creates a campaign; the caller becomes its GM. */
  @Post()
  @RequirePermission('game.campaign.create')
  @ZodResponse({ status: 201, type: CampaignDetailDto, description: 'The new campaign' })
  @ApiResponse({ status: 400, type: ProblemDto, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 403, type: ProblemDto, description: 'PERMISSION_REQUIRED' })
  async create(@CurrentActor() actor: Actor, @Body() body: CreateCampaignRequestDto) {
    return this.views.detail(actor, await this.game.createCampaign(actor, body.name));
  }

  /** One campaign, as a member sees it; the invite code only for the GM. */
  @Get(':campaignId')
  @ZodResponse({ status: 200, type: CampaignDetailDto, description: 'The campaign' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'CAMPAIGN_NOT_FOUND' })
  async get(@CurrentActor() actor: Actor, @Param() params: CampaignParamsDto) {
    return this.views.detail(actor, await this.game.getCampaign(actor, params.campaignId));
  }

  /** Renames the campaign. GM only. */
  @Patch(':campaignId')
  @ZodResponse({ status: 200, type: CampaignDetailDto, description: 'The renamed campaign' })
  @ApiResponse({ status: 400, type: ProblemDto, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 403, type: ProblemDto, description: 'CAMPAIGN_GM_REQUIRED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'CAMPAIGN_NOT_FOUND' })
  async rename(
    @CurrentActor() actor: Actor,
    @Param() params: CampaignParamsDto,
    @Body() body: RenameCampaignRequestDto,
  ) {
    return this.views.detail(
      actor,
      await this.game.renameCampaign(actor, params.campaignId, body.name),
    );
  }

  /** A new invite code; the old link stops working. GM only. */
  @Post(':campaignId/invite-code')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: InviteCodeResponseDto, description: 'The new code' })
  @ApiResponse({ status: 403, type: ProblemDto, description: 'CAMPAIGN_GM_REQUIRED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'CAMPAIGN_NOT_FOUND' })
  async regenerateInviteCode(@CurrentActor() actor: Actor, @Param() params: CampaignParamsDto) {
    return { inviteCode: await this.game.regenerateInviteCode(actor, params.campaignId) };
  }

  /** The GM removes a player, or a player leaves (their own id). */
  @Delete(':campaignId/members/:userId')
  @HttpCode(204)
  @ApiResponse({ status: 204, description: 'Removed' })
  @ApiResponse({ status: 403, type: ProblemDto, description: 'CAMPAIGN_GM_REQUIRED' })
  @ApiResponse({
    status: 404,
    type: ProblemDto,
    description: 'CAMPAIGN_NOT_FOUND or MEMBER_NOT_FOUND',
  })
  @ApiResponse({ status: 422, type: ProblemDto, description: 'GM_CANNOT_LEAVE' })
  async removeMember(@CurrentActor() actor: Actor, @Param() params: CampaignMemberParamsDto) {
    await this.game.removeMember(actor, params.campaignId, params.userId);
  }
}

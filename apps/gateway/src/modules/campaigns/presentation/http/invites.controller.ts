import {
  InviteCodeRequestSchema,
  InvitePreviewSchema,
  JoinCampaignResponseSchema,
  ProblemSchema,
} from '@meridian/api-schemas';
import { Body, Controller, HttpCode, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { GameClient } from '../../../../infrastructure/game/game.client.js';
import type { Actor } from '../../../../presentation/http/auth/actor.js';
import { CurrentActor } from '../../../../presentation/http/auth/current-session.decorator.js';
import { CampaignViews } from './campaign-views.js';

class InviteCodeRequestDto extends createZodDto(InviteCodeRequestSchema) {}
class InvitePreviewDto extends createZodDto(InvitePreviewSchema) {}
class JoinCampaignResponseDto extends createZodDto(JoinCampaignResponseSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

/**
 * Invite links (campaigns spec). The code is a secret, so it comes in the body, never in the URL
 * that request logs and traces keep (design §8). Any signed-in user may use a code.
 */
@ApiTags('campaigns')
@Controller('invites')
@ApiResponse({ status: 404, type: ProblemDto, description: 'INVITE_NOT_FOUND' })
export class InvitesController {
  constructor(
    private readonly game: GameClient,
    private readonly views: CampaignViews,
  ) {}

  /** What the invite link leads to. A POST only to keep the code out of the URL. */
  @Post('preview')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: InvitePreviewDto, description: 'The invited campaign' })
  async preview(@CurrentActor() actor: Actor, @Body() body: InviteCodeRequestDto) {
    return this.views.invitePreview(actor, await this.game.getInvite(actor, body.code));
  }

  /** Joins the campaign as a player. Joining again changes nothing. */
  @Post('join')
  @HttpCode(200)
  @ZodResponse({ status: 200, type: JoinCampaignResponseDto, description: 'Joined' })
  async join(@CurrentActor() actor: Actor, @Body() body: InviteCodeRequestDto) {
    return { campaignId: await this.game.joinCampaign(actor, body.code) };
  }
}

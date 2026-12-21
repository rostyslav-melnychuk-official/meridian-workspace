import { Module } from '@nestjs/common';
import { CampaignViews } from './presentation/http/campaign-views.js';
import { CampaignsController } from './presentation/http/campaigns.controller.js';
import { InvitesController } from './presentation/http/invites.controller.js';

/** /api/campaigns and /api/invites: campaigns, members and invite links, served by game. */
@Module({ controllers: [CampaignsController, InvitesController], providers: [CampaignViews] })
export class CampaignsModule {}

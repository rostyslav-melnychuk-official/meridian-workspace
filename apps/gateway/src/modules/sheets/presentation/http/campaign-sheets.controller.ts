import {
  CampaignParamsSchema,
  CreateSheetRequestSchema,
  ProblemSchema,
  SheetDetailSchema,
  SheetListResponseSchema,
} from '@meridian/api-schemas';
import { Body, Controller, Get, Param, Post } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { CharacterClient } from '../../../../infrastructure/game/character.client.js';
import type { Actor } from '../../../../presentation/http/auth/actor.js';
import { CurrentActor } from '../../../../presentation/http/auth/current-session.decorator.js';
import { SheetViews } from './sheet-views.js';

class SheetListResponseDto extends createZodDto(SheetListResponseSchema) {}
class SheetDetailDto extends createZodDto(SheetDetailSchema) {}
class CreateSheetRequestDto extends createZodDto(CreateSheetRequestSchema) {}
class CampaignParamsDto extends createZodDto(CampaignParamsSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

/**
 * A campaign's sheets (character-sheets spec). No permission is checked here or in game: who sees
 * and creates sheets follows from campaign membership, which only game knows.
 */
@ApiTags('sheets')
@Controller('campaigns/:campaignId/sheets')
export class CampaignSheetsController {
  constructor(
    private readonly characters: CharacterClient,
    private readonly views: SheetViews,
  ) {}

  /** The sheets the caller sees: every sheet for the GM, their own for a player. */
  @Get()
  @ZodResponse({ status: 200, type: SheetListResponseDto, description: 'The sheets you see' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'CAMPAIGN_NOT_FOUND' })
  async list(@CurrentActor() actor: Actor, @Param() params: CampaignParamsDto) {
    const sheets = await this.characters.listSheets(actor, params.campaignId);
    return { sheets: await this.views.list(actor, sheets) };
  }

  /** Creates a sheet: the GM's is unassigned, a player's is assigned to them. */
  @Post()
  @ZodResponse({ status: 201, type: SheetDetailDto, description: 'The new sheet' })
  @ApiResponse({ status: 400, type: ProblemDto, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'CAMPAIGN_NOT_FOUND' })
  @ApiResponse({ status: 409, type: ProblemDto, description: 'ACTIVE_SHEET_EXISTS' })
  async create(
    @CurrentActor() actor: Actor,
    @Param() params: CampaignParamsDto,
    @Body() body: CreateSheetRequestDto,
  ) {
    const sheet = await this.characters.createSheet(actor, params.campaignId, body);
    return this.views.detail(actor, sheet);
  }
}

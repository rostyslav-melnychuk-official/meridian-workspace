import {
  AssignSheetRequestSchema,
  ProblemSchema,
  SetPowerReserveRequestSchema,
  SetSheetStatusRequestSchema,
  SheetDetailSchema,
  SheetParamsSchema,
  UpdateSheetRequestSchema,
} from '@meridian/api-schemas';
import { Body, Controller, Delete, Get, HttpCode, Param, Put } from '@nestjs/common';
import { ApiResponse, ApiTags } from '@nestjs/swagger';
import { createZodDto, ZodResponse } from 'nestjs-zod';
import { CharacterClient } from '../../../../infrastructure/game/character.client.js';
import type { Actor } from '../../../../presentation/http/auth/actor.js';
import { CurrentActor } from '../../../../presentation/http/auth/current-session.decorator.js';
import { SheetViews } from './sheet-views.js';

class SheetDetailDto extends createZodDto(SheetDetailSchema) {}
class UpdateSheetRequestDto extends createZodDto(UpdateSheetRequestSchema) {}
class SetPowerReserveRequestDto extends createZodDto(SetPowerReserveRequestSchema) {}
class AssignSheetRequestDto extends createZodDto(AssignSheetRequestSchema) {}
class SetSheetStatusRequestDto extends createZodDto(SetSheetStatusRequestSchema) {}
class SheetParamsDto extends createZodDto(SheetParamsSchema) {}
class ProblemDto extends createZodDto(ProblemSchema) {}

/**
 * One sheet (character-sheets spec). `game` decides every access question from the caller's
 * membership of the sheet's campaign and the sheet's assignee.
 */
@ApiTags('sheets')
@Controller('sheets/:sheetId')
export class SheetsController {
  constructor(
    private readonly characters: CharacterClient,
    private readonly views: SheetViews,
  ) {}

  /** The sheet, for the campaign's GM or its assigned player. */
  @Get()
  @ZodResponse({ status: 200, type: SheetDetailDto, description: 'The sheet' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'SHEET_NOT_FOUND' })
  async get(@CurrentActor() actor: Actor, @Param() params: SheetParamsDto) {
    return this.views.detail(actor, await this.characters.getSheet(actor, params.sheetId));
  }

  /** Replaces the whole content, if nobody saved since `version`. */
  @Put()
  @ZodResponse({ status: 200, type: SheetDetailDto, description: 'The saved sheet' })
  @ApiResponse({ status: 400, type: ProblemDto, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'SHEET_NOT_FOUND' })
  @ApiResponse({ status: 409, type: ProblemDto, description: 'SHEET_VERSION_CONFLICT' })
  @ApiResponse({ status: 422, type: ProblemDto, description: 'SHEET_ARCHIVED' })
  async update(
    @CurrentActor() actor: Actor,
    @Param() params: SheetParamsDto,
    @Body() body: UpdateSheetRequestDto,
  ) {
    const sheet = await this.characters.updateSheet(
      actor,
      params.sheetId,
      body.version,
      body.content,
    );
    return this.views.detail(actor, sheet);
  }

  /** Sets only the power reserve, with an optional reason; last write wins. */
  @Put('power-reserve')
  @ZodResponse({ status: 200, type: SheetDetailDto, description: 'The sheet' })
  @ApiResponse({ status: 400, type: ProblemDto, description: 'VALIDATION_FAILED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'SHEET_NOT_FOUND' })
  @ApiResponse({ status: 422, type: ProblemDto, description: 'SHEET_ARCHIVED' })
  async setPowerReserve(
    @CurrentActor() actor: Actor,
    @Param() params: SheetParamsDto,
    @Body() body: SetPowerReserveRequestDto,
  ) {
    const sheet = await this.characters.setPowerReserve(
      actor,
      params.sheetId,
      body.level,
      body.reason,
    );
    return this.views.detail(actor, sheet);
  }

  /** Assigns the sheet to a player of its campaign, or unassigns it. GM only. */
  @Put('assignee')
  @ZodResponse({ status: 200, type: SheetDetailDto, description: 'The sheet' })
  @ApiResponse({ status: 403, type: ProblemDto, description: 'CAMPAIGN_GM_REQUIRED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'SHEET_NOT_FOUND' })
  @ApiResponse({ status: 409, type: ProblemDto, description: 'ACTIVE_SHEET_EXISTS' })
  @ApiResponse({ status: 422, type: ProblemDto, description: 'NOT_A_PLAYER' })
  async assign(
    @CurrentActor() actor: Actor,
    @Param() params: SheetParamsDto,
    @Body() body: AssignSheetRequestDto,
  ) {
    const sheet = await this.characters.assignSheet(actor, params.sheetId, body.userId);
    return this.views.detail(actor, sheet);
  }

  /** Archives or restores the sheet. GM only. */
  @Put('status')
  @ZodResponse({ status: 200, type: SheetDetailDto, description: 'The sheet' })
  @ApiResponse({ status: 403, type: ProblemDto, description: 'CAMPAIGN_GM_REQUIRED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'SHEET_NOT_FOUND' })
  @ApiResponse({ status: 409, type: ProblemDto, description: 'ACTIVE_SHEET_EXISTS' })
  async setStatus(
    @CurrentActor() actor: Actor,
    @Param() params: SheetParamsDto,
    @Body() body: SetSheetStatusRequestDto,
  ) {
    const sheet = await this.characters.setSheetStatus(actor, params.sheetId, body.status);
    return this.views.detail(actor, sheet);
  }

  /** Deletes the sheet for good. GM only. */
  @Delete()
  @HttpCode(204)
  @ApiResponse({ status: 204, description: 'Deleted' })
  @ApiResponse({ status: 403, type: ProblemDto, description: 'CAMPAIGN_GM_REQUIRED' })
  @ApiResponse({ status: 404, type: ProblemDto, description: 'SHEET_NOT_FOUND' })
  async remove(@CurrentActor() actor: Actor, @Param() params: SheetParamsDto): Promise<void> {
    await this.characters.deleteSheet(actor, params.sheetId);
  }
}

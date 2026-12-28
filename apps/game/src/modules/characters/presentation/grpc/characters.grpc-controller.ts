import type { Metadata } from '@grpc/grpc-js';
import {
  CHARACTER_SERVICE_NAME,
  type AssignSheetRequest,
  type AssignSheetResponse,
  type CharacterServiceController,
  type CreateSheetRequest,
  type CreateSheetResponse,
  type DeleteSheetRequest,
  type DeleteSheetResponse,
  type GetSheetRequest,
  type GetSheetResponse,
  type ListSheetsRequest,
  type ListSheetsResponse,
  type SetPowerReserveRequest,
  type SetPowerReserveResponse,
  type SetSheetStatusRequest,
  type SetSheetStatusResponse,
  type UpdateSheetRequest,
  type UpdateSheetResponse,
} from '@meridian/contracts/game/v1/character_service';
import { actorFromMetadata } from '@meridian/service-kit/grpc';
import { Controller } from '@nestjs/common';
import { GrpcMethod } from '@nestjs/microservices';
import { AssignSheetUseCase } from '../../application/use-cases/assign-sheet.use-case.js';
import { CreateSheetUseCase } from '../../application/use-cases/create-sheet.use-case.js';
import { DeleteSheetUseCase } from '../../application/use-cases/delete-sheet.use-case.js';
import { GetSheetUseCase } from '../../application/use-cases/get-sheet.use-case.js';
import { ListSheetsUseCase } from '../../application/use-cases/list-sheets.use-case.js';
import { SetPowerReserveUseCase } from '../../application/use-cases/set-power-reserve.use-case.js';
import { SetSheetStatusUseCase } from '../../application/use-cases/set-sheet-status.use-case.js';
import { UpdateSheetUseCase } from '../../application/use-cases/update-sheet.use-case.js';
import { CharactersGrpcMapper as M } from './characters.grpc-mapper.js';

/** CharacterService (character-sheets spec). Every RPC needs the actor in metadata. */
@Controller()
export class CharactersGrpcController implements CharacterServiceController {
  constructor(
    private readonly createUseCase: CreateSheetUseCase,
    private readonly listUseCase: ListSheetsUseCase,
    private readonly getUseCase: GetSheetUseCase,
    private readonly updateUseCase: UpdateSheetUseCase,
    private readonly powerReserveUseCase: SetPowerReserveUseCase,
    private readonly assignUseCase: AssignSheetUseCase,
    private readonly statusUseCase: SetSheetStatusUseCase,
    private readonly deleteUseCase: DeleteSheetUseCase,
  ) {}

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'createSheet')
  async createSheet(req: CreateSheetRequest, md: Metadata): Promise<CreateSheetResponse> {
    const view = await this.createUseCase.execute({
      actor: actorFromMetadata(md),
      campaignId: req.campaignId,
      content: M.contentInput(req.content),
    });
    return { sheet: M.sheet(view) };
  }

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'listSheets')
  async listSheets(req: ListSheetsRequest, md: Metadata): Promise<ListSheetsResponse> {
    const views = await this.listUseCase.execute({
      actor: actorFromMetadata(md),
      campaignId: req.campaignId,
    });
    return { sheets: views.map((v) => M.summary(v)) };
  }

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'getSheet')
  async getSheet(req: GetSheetRequest, md: Metadata): Promise<GetSheetResponse> {
    const view = await this.getUseCase.execute({
      actor: actorFromMetadata(md),
      sheetId: req.sheetId,
    });
    return { sheet: M.sheet(view) };
  }

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'updateSheet')
  async updateSheet(req: UpdateSheetRequest, md: Metadata): Promise<UpdateSheetResponse> {
    const view = await this.updateUseCase.execute({
      actor: actorFromMetadata(md),
      sheetId: req.sheetId,
      expectedVersion: req.expectedVersion,
      content: M.contentInput(req.content),
    });
    return { sheet: M.sheet(view) };
  }

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'setPowerReserve')
  async setPowerReserve(
    req: SetPowerReserveRequest,
    md: Metadata,
  ): Promise<SetPowerReserveResponse> {
    const view = await this.powerReserveUseCase.execute({
      actor: actorFromMetadata(md),
      sheetId: req.sheetId,
      level: req.level,
      reason: M.reason(req.reason),
    });
    return { sheet: M.sheet(view) };
  }

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'assignSheet')
  async assignSheet(req: AssignSheetRequest, md: Metadata): Promise<AssignSheetResponse> {
    const view = await this.assignUseCase.execute({
      actor: actorFromMetadata(md),
      sheetId: req.sheetId,
      assigneeId: req.assigneeUserId ?? null,
    });
    return { sheet: M.sheet(view) };
  }

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'setSheetStatus')
  async setSheetStatus(req: SetSheetStatusRequest, md: Metadata): Promise<SetSheetStatusResponse> {
    const actor = actorFromMetadata(md);
    const view = await this.statusUseCase.execute({
      actor,
      sheetId: req.sheetId,
      status: M.status(req.status),
    });
    return { sheet: M.sheet(view) };
  }

  @GrpcMethod(CHARACTER_SERVICE_NAME, 'deleteSheet')
  async deleteSheet(req: DeleteSheetRequest, md: Metadata): Promise<DeleteSheetResponse> {
    await this.deleteUseCase.execute({ actor: actorFromMetadata(md), sheetId: req.sheetId });
    return {};
  }
}

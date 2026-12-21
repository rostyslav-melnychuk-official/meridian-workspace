import { Module } from '@nestjs/common';
import { CampaignsModule } from '../campaigns/campaigns.module.js';
import { SheetRepository } from './application/ports/sheet.repository.js';
import { AssignSheetUseCase } from './application/use-cases/assign-sheet.use-case.js';
import { CreateSheetUseCase } from './application/use-cases/create-sheet.use-case.js';
import { DeleteSheetUseCase } from './application/use-cases/delete-sheet.use-case.js';
import { GetSheetUseCase } from './application/use-cases/get-sheet.use-case.js';
import { ListSheetsUseCase } from './application/use-cases/list-sheets.use-case.js';
import { SetPowerReserveUseCase } from './application/use-cases/set-power-reserve.use-case.js';
import { SetSheetStatusUseCase } from './application/use-cases/set-sheet-status.use-case.js';
import { UpdateSheetUseCase } from './application/use-cases/update-sheet.use-case.js';
import { PrismaSheetRepository } from './infrastructure/persistence/prisma-sheet.repository.js';
import { CharactersGrpcController } from './presentation/grpc/characters.grpc-controller.js';

/**
 * Character sheets in a campaign (character-sheets spec, ADR-020). Reads membership only through
 * the campaigns module's exported facade.
 */
@Module({
  imports: [CampaignsModule],
  controllers: [CharactersGrpcController],
  providers: [
    CreateSheetUseCase,
    ListSheetsUseCase,
    GetSheetUseCase,
    UpdateSheetUseCase,
    SetPowerReserveUseCase,
    AssignSheetUseCase,
    SetSheetStatusUseCase,
    DeleteSheetUseCase,
    { provide: SheetRepository, useClass: PrismaSheetRepository },
  ],
})
export class CharactersModule {}

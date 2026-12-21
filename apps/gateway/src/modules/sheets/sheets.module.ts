import { Module } from '@nestjs/common';
import { CampaignSheetsController } from './presentation/http/campaign-sheets.controller.js';
import { SheetsController } from './presentation/http/sheets.controller.js';
import { SheetViews } from './presentation/http/sheet-views.js';

/** /api/campaigns/{id}/sheets and /api/sheets: character sheets, served by game. */
@Module({ controllers: [CampaignSheetsController, SheetsController], providers: [SheetViews] })
export class SheetsModule {}

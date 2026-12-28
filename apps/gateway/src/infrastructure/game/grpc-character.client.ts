import type { SheetContent, SheetStatus } from '@meridian/api-schemas';
import {
  CHARACTER_SERVICE_NAME,
  type CharacterServiceClient,
} from '@meridian/contracts/game/v1/character_service';
import type { Actor } from '@meridian/service-kit';
import { grpcMetadataOf } from '@meridian/service-kit/grpc';
import { Inject, Injectable, type OnModuleInit } from '@nestjs/common';
import type { ClientGrpc } from '@nestjs/microservices';
import { firstValueFrom, timeout, type Observable } from 'rxjs';
import { GatewayConfig } from '../../config/gateway.config.js';
import { CharacterClient, type GameSheet, type GameSheetSummary } from './character.client.js';
import { CharacterMapper as M } from './character.mapper.js';
import { GAME_GRPC } from './grpc-game.client.js';

/**
 * game's CharacterService over gRPC, on behalf of the actor, over the same connection as the
 * campaign client. Every call has the configured deadline; errors propagate to
 * ProblemDetailsFilter.
 */
@Injectable()
export class GrpcCharacterClient extends CharacterClient implements OnModuleInit {
  private sheets!: CharacterServiceClient;

  constructor(
    @Inject(GAME_GRPC) private readonly grpc: ClientGrpc,
    private readonly config: GatewayConfig,
  ) {
    super();
  }

  onModuleInit(): void {
    this.sheets = this.grpc.getService<CharacterServiceClient>(CHARACTER_SERVICE_NAME);
  }

  async createSheet(actor: Actor, campaignId: string, content: SheetContent): Promise<GameSheet> {
    const res = await this.call(
      this.sheets.createSheet(
        { campaignId, content: M.contentToProto(content) },
        grpcMetadataOf(actor),
      ),
    );
    return M.toSheet(res.sheet);
  }

  async listSheets(actor: Actor, campaignId: string): Promise<GameSheetSummary[]> {
    return M.toSummaries(
      await this.call(this.sheets.listSheets({ campaignId }, grpcMetadataOf(actor))),
    );
  }

  async getSheet(actor: Actor, sheetId: string): Promise<GameSheet> {
    const res = await this.call(this.sheets.getSheet({ sheetId }, grpcMetadataOf(actor)));
    return M.toSheet(res.sheet);
  }

  async updateSheet(
    actor: Actor,
    sheetId: string,
    version: number,
    content: SheetContent,
  ): Promise<GameSheet> {
    const res = await this.call(
      this.sheets.updateSheet(
        { sheetId, expectedVersion: version, content: M.contentToProto(content) },
        grpcMetadataOf(actor),
      ),
    );
    return M.toSheet(res.sheet);
  }

  async setPowerReserve(
    actor: Actor,
    sheetId: string,
    level: number,
    reason: string,
  ): Promise<GameSheet> {
    const res = await this.call(
      this.sheets.setPowerReserve({ sheetId, level, reason }, grpcMetadataOf(actor)),
    );
    return M.toSheet(res.sheet);
  }

  async assignSheet(actor: Actor, sheetId: string, userId: string | null): Promise<GameSheet> {
    const res = await this.call(
      this.sheets.assignSheet(
        { sheetId, ...(userId === null ? {} : { assigneeUserId: userId }) },
        grpcMetadataOf(actor),
      ),
    );
    return M.toSheet(res.sheet);
  }

  async setSheetStatus(actor: Actor, sheetId: string, status: SheetStatus): Promise<GameSheet> {
    const res = await this.call(
      this.sheets.setSheetStatus(
        { sheetId, status: M.statusToProto(status) },
        grpcMetadataOf(actor),
      ),
    );
    return M.toSheet(res.sheet);
  }

  async deleteSheet(actor: Actor, sheetId: string): Promise<void> {
    await this.call(this.sheets.deleteSheet({ sheetId }, grpcMetadataOf(actor)));
  }

  /** One unary call with the configured deadline. */
  private call<T>(request: Observable<T>): Promise<T> {
    return firstValueFrom(request.pipe(timeout(this.config.grpc.deadlineMs)));
  }
}

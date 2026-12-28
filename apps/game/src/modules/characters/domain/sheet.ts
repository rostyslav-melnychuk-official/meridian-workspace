import { checkedReason, type PowerReserveChange } from './power-reserve-change.js';
import type { SheetContent } from './sheet-content.js';

export type SheetStatus = 'active' | 'archived';

export interface SheetProps {
  readonly id: string;
  readonly campaignId: string;
  /** The player it is assigned to (an identity user id), or null. Kept if they leave. */
  readonly assigneeId: string | null;
  readonly status: SheetStatus;
  /** Starts at 1; every change adds one. */
  readonly version: number;
  readonly content: SheetContent;
  readonly createdBy: string;
  readonly createdAt: Date;
  readonly updatedAt: Date;
}

/**
 * A character sheet in one campaign (character-sheets spec). Immutable: each change returns a new
 * sheet with the next version. Who may make a change is `SheetPolicy`'s business.
 */
export class Sheet {
  private constructor(private readonly props: SheetProps) {}

  static create(input: {
    id: string;
    campaignId: string;
    assigneeId: string | null;
    content: SheetContent;
    createdBy: string;
    now: Date;
  }): Sheet {
    return new Sheet({
      id: input.id,
      campaignId: input.campaignId,
      assigneeId: input.assigneeId,
      status: 'active',
      version: 1,
      content: input.content,
      createdBy: input.createdBy,
      createdAt: input.now,
      updatedAt: input.now,
    });
  }

  static restore(props: SheetProps): Sheet {
    return new Sheet(props);
  }

  /**
   * New content, except the power reserve: the sheet keeps its level whatever `content` says, so
   * every level change goes through `changePowerReserve` and is recorded.
   */
  withContent(content: SheetContent, now: Date): Sheet {
    const level = this.props.content.powerReserve;
    return this.next({ content: content.withPowerReserve(level) }, now);
  }

  /**
   * Another power reserve level, with the record of the change to store beside it. Null when the
   * sheet already has that level: there is nothing to save. The input is checked either way.
   */
  changePowerReserve(input: {
    level: number;
    reason: string;
    /** Who changes it (an identity user id). */
    by: string;
    /** The record's id. */
    id: string;
    now: Date;
  }): { sheet: Sheet; change: PowerReserveChange } | null {
    const content = this.props.content.withPowerReserve(input.level);
    const reason = checkedReason(input.reason);
    const fromLevel = this.props.content.powerReserve;
    if (input.level === fromLevel) return null;
    const sheet = this.next({ content }, input.now);
    const change: PowerReserveChange = {
      id: input.id,
      sheetId: sheet.id,
      sheetVersion: sheet.version,
      fromLevel,
      toLevel: input.level,
      reason,
      changedBy: input.by,
      createdAt: input.now,
    };
    return { sheet, change };
  }

  /** Assigned to `assigneeId`, or unassigned with null. The same assignee changes nothing. */
  assignedTo(assigneeId: string | null, now: Date): Sheet {
    return assigneeId === this.props.assigneeId ? this : this.next({ assigneeId }, now);
  }

  /** Archived or restored. The same status changes nothing. */
  withStatus(status: SheetStatus, now: Date): Sheet {
    return status === this.props.status ? this : this.next({ status }, now);
  }

  private next(change: Partial<SheetProps>, now: Date): Sheet {
    return new Sheet({ ...this.props, ...change, version: this.props.version + 1, updatedAt: now });
  }

  get id(): string {
    return this.props.id;
  }
  get campaignId(): string {
    return this.props.campaignId;
  }
  get assigneeId(): string | null {
    return this.props.assigneeId;
  }
  get status(): SheetStatus {
    return this.props.status;
  }
  get isActive(): boolean {
    return this.props.status === 'active';
  }
  get version(): number {
    return this.props.version;
  }
  get content(): SheetContent {
    return this.props.content;
  }
  get createdBy(): string {
    return this.props.createdBy;
  }
  get createdAt(): Date {
    return this.props.createdAt;
  }
  get updatedAt(): Date {
    return this.props.updatedAt;
  }
}

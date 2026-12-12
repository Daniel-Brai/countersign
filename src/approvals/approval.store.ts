import type { Effect } from 'effect';
import { Context } from 'effect';

import type { StoreFailed, VersionConflict } from '../common/errors';
import type { Approval } from './approval';

export type { CreateOutcome } from '../common/entity';
import type { CreateOutcome } from '../common/entity';

export class ApprovalStore extends Context.Service<ApprovalStore, {
  readonly get: (id: string) => Effect.Effect<Approval | null, StoreFailed>;
  readonly latestForGate: (gateKey: string) => Effect.Effect<Approval | null, StoreFailed>;
  readonly listByScope: (scope: string, limit: number) => Effect.Effect<ReadonlyArray<Approval>, StoreFailed>;
  readonly listPending: (limit: number) => Effect.Effect<ReadonlyArray<Approval>, StoreFailed>;
  readonly create: (approval: Approval) => Effect.Effect<CreateOutcome, StoreFailed>;
  readonly replace: (next: Approval, expectedVersion: number) => Effect.Effect<void, StoreFailed | VersionConflict>;
}>()('countersign/ApprovalStore') {}

import type { Effect } from 'effect';
import { Context } from 'effect';

import type { CreateOutcome } from '../common/entity';
import type { StoreFailed, VersionConflict } from '../common/errors';
import type { Run } from './runbook';

export class RunStore extends Context.Service<RunStore, {
  readonly get: (id: string) => Effect.Effect<Run | null, StoreFailed>;
  readonly listByIssue: (issueKey: string, limit: number) => Effect.Effect<ReadonlyArray<Run>, StoreFailed>;
  readonly create: (run: Run) => Effect.Effect<CreateOutcome, StoreFailed>;
  readonly replace: (next: Run, expectedVersion: number) => Effect.Effect<void, StoreFailed | VersionConflict>;
}>()('countersign/RunStore') {}

import type { Effect } from 'effect';
import { Context } from 'effect';

import type { CallFailed } from '../common/errors';
import type { Runbook } from '../runbooks/runbook';

export type RunbookSummary = {
  readonly pageId: string;
  readonly title: string;
};

export class ConfluenceApi extends Context.Service<ConfluenceApi, {
  readonly searchRunbooks: (text: string | null, limit: number) => Effect.Effect<ReadonlyArray<RunbookSummary>, CallFailed>;
  readonly isRunbook: (pageId: string) => Effect.Effect<boolean, CallFailed>;
  readonly runbook: (pageId: string) => Effect.Effect<Runbook, CallFailed>;
  readonly pageVersion: (pageId: string) => Effect.Effect<number, CallFailed>;
}>()('countersign/ConfluenceApi') {}

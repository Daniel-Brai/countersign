import { Effect, Layer } from 'effect';

import { VersionConflict } from '../../src/common/errors';
import type { Approval } from '../../src/approvals/approval';
import { ApprovalStore } from '../../src/approvals/approval.store';
import type { CreateOutcome } from '../../src/approvals/approval.store';

const newestFirst = (left: Approval, right: Approval): number => right.createdAt - left.createdAt;

export const memoryApprovalStore = (seed: ReadonlyArray<Approval> = []) => {
  const rows = new Map<string, Approval>(seed.map((approval) => [approval.id, approval]));

  const select = (keep: (approval: Approval) => boolean, limit: number) =>
    Effect.sync(() => [...rows.values()].filter(keep).sort(newestFirst).slice(0, limit));

  const layer = Layer.succeed(ApprovalStore, {
    get: (id) => Effect.sync(() => rows.get(id) ?? null),
    latestForGate: (gateKey) =>
      select((approval) => approval.gateKey === gateKey, 1).pipe(Effect.map((found) => found[0] ?? null)),
    listByScope: (scope, limit) => select((approval) => approval.scope === scope, limit),
    listPending: (limit) => select((approval) => approval.status === 'pending', limit),
    create: (approval) =>
      Effect.sync((): CreateOutcome => {
        if (rows.has(approval.id)) {
          return 'exists';
        }

        rows.set(approval.id, approval);

        return 'created';
      }),
    replace: (next, expectedVersion) =>
      Effect.suspend(() => {
        const current = rows.get(next.id);

        if (current === undefined || current.version !== expectedVersion) {
          return Effect.fail(new VersionConflict({ entity: 'approval', id: next.id }));
        }

        rows.set(next.id, next);

        return Effect.void;
      }),
  });

  return { layer, rows };
};

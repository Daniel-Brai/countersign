import { Effect, Layer } from 'effect';

import { versionedEntity } from '../common/entity';
import { Approval } from './approval';
import { ApprovalStore } from './approval.store';

export const APPROVAL_ENTITY = 'approvals';

const entity = versionedEntity<Approval>({
  name: APPROVAL_ENTITY,
  schema: Approval,
  attributes: (approval) => ({
    gateKey: approval.gateKey,
    scope: approval.scope,
    status: approval.status,
    createdAt: approval.createdAt,
  }),
});

export const ApprovalStoreLive = Layer.succeed(ApprovalStore, {
  get: entity.get,
  latestForGate: (gateKey) => entity.newest('by-gate', gateKey, 1).pipe(Effect.map((rows) => rows[0] ?? null)),
  listByScope: (scope, limit) => entity.newest('by-scope', scope, limit),
  listPending: (limit) => entity.newest('by-status', 'pending', limit),
  create: entity.create,
  replace: entity.replace,
});

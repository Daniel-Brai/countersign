import { Clock, Effect, Result } from 'effect';

import { NotFound } from '../common/errors';
import type { Approval } from './approval';
import { decide, gateState, openRequest } from './approval.machine';
import type { DecisionInput, NewRequest } from './approval.machine';
import { ApprovalStore } from './approval.store';
import { Refused } from './refusal';

export type Opened = {
  readonly approval: Approval;
  readonly created: boolean;
};

export const openOrReuse = Effect.fn('approvals.openOrReuse')(function* (request: NewRequest) {
  const store = yield* ApprovalStore;
  const now = yield* Clock.currentTimeMillis;
  const latest = yield* store.latestForGate(request.gateKey);
  const state = gateState(latest, now);

  if (state.kind !== 'closed') {
    return { approval: state.approval, created: false } satisfies Opened;
  }

  const fresh = openRequest(request, state.previous, now);
  const outcome = yield* store.create(fresh);

  if (outcome === 'created') {
    return { approval: fresh, created: true } satisfies Opened;
  }

  const existing = yield* store.get(fresh.id);

  return { approval: existing ?? fresh, created: false } satisfies Opened;
});

export const load = Effect.fn('approvals.load')(function* (approvalId: string) {
  const store = yield* ApprovalStore;
  const approval = yield* store.get(approvalId);

  if (approval === null) {
    return yield* new NotFound({ what: 'approval', id: approvalId });
  }

  return approval;
});

export const save = Effect.fn('approvals.save')(function* (next: Approval, previous: Approval) {
  const store = yield* ApprovalStore;

  yield* store.replace(next, previous.version);

  return next;
});

export const applyDecision = Effect.fn('approvals.applyDecision')(function* (approval: Approval, input: DecisionInput) {
  const now = yield* Clock.currentTimeMillis;
  const decided = decide(approval, input, now);

  if (Result.isFailure(decided)) {
    return yield* new Refused({ refusal: decided.failure });
  }

  return yield* save(decided.success, approval);
});

import { createHash } from 'node:crypto';

import { Duration, Result } from 'effect';

import { MAX_CALLBACKS, REQUEST_LIFETIME } from '../config';
import type { Approval, ApprovalStatus, Check, Requester, Target, Verdict, Withdrawal } from './approval';

export type Refusal =
  | { readonly reason: 'not-open'; readonly status: ApprovalStatus }
  | { readonly reason: 'own-request' }
  | { readonly reason: 'reason-required' }
  | { readonly reason: 'checks-failed'; readonly failed: ReadonlyArray<string> };

export type GateState =
  | { readonly kind: 'open'; readonly approval: Approval }
  | { readonly kind: 'waiting'; readonly approval: Approval }
  | { readonly kind: 'closed'; readonly previous: Approval | null };

export type NewRequest = {
  readonly gateKey: string;
  readonly scope: string;
  readonly target: Target;
  readonly summary: string;
  readonly requester: Requester;
  readonly checks: ReadonlyArray<Check>;
};

export type DecisionInput = {
  readonly accountId: string;
  readonly name: string | null;
  readonly verdict: Verdict;
  readonly reason: string | null;
  readonly checks: ReadonlyArray<Check>;
};

const isLive = (status: ApprovalStatus): boolean => status === 'pending' || status === 'approved';

export const effectiveStatus = (approval: Approval, now: number): ApprovalStatus => {
  if (isLive(approval.status) && now >= approval.expiresAt) {
    return 'expired';
  }

  return approval.status;
};

export const failedChecks = (checks: ReadonlyArray<Check>): ReadonlyArray<string> =>
  checks.filter((check) => check.outcome === 'fail').map((check) => check.label);

export const gateState = (latest: Approval | null, now: number): GateState => {
  if (latest === null) {
    return { kind: 'closed', previous: null };
  }

  const status = effectiveStatus(latest, now);

  if (status === 'approved') {
    return { kind: 'open', approval: latest };
  }

  if (status === 'pending') {
    return { kind: 'waiting', approval: latest };
  }

  return { kind: 'closed', previous: latest };
};

// Same gate and same previous request always give the same id, so two callers racing to
// open a request both land on one record
export const requestId = (gateKey: string, previous: Approval | null): string => {
  const seed = `${gateKey}\n${previous?.id ?? 'first'}`;

  return createHash('sha256').update(seed).digest('hex').slice(0, 32);
};

export const openRequest = (request: NewRequest, previous: Approval | null, now: number): Approval => ({
  id: requestId(request.gateKey, previous),
  gateKey: request.gateKey,
  scope: request.scope,
  target: request.target,
  summary: request.summary,
  status: 'pending',
  requester: request.requester,
  checks: request.checks,
  decision: null,
  use: null,
  callbacks: [],
  release: null,
  createdAt: now,
  updatedAt: now,
  expiresAt: now + Duration.toMillis(REQUEST_LIFETIME),
  version: 1,
});

export const decide = (approval: Approval, input: DecisionInput, now: number): Result.Result<Approval, Refusal> => {
  const status = effectiveStatus(approval, now);

  if (status !== 'pending') {
    return Result.fail({ reason: 'not-open', status });
  }

  if (approval.requester.accountId === input.accountId) {
    return Result.fail({ reason: 'own-request' });
  }

  if (input.verdict === 'denied' && input.reason === null) {
    return Result.fail({ reason: 'reason-required' });
  }

  const failed = failedChecks(input.checks);

  if (input.verdict === 'approved' && failed.length > 0) {
    return Result.fail({ reason: 'checks-failed', failed });
  }

  return Result.succeed({
    ...approval,
    status: input.verdict,
    checks: input.checks,
    decision: {
      accountId: input.accountId,
      name: input.name,
      verdict: input.verdict,
      reason: input.reason,
      at: now,
    },
    updatedAt: now,
    version: approval.version + 1,
  });
};

export const markUsed = (approval: Approval, accountId: string | null, now: number): Result.Result<Approval, Refusal> => {
  const status = effectiveStatus(approval, now);

  if (status !== 'approved') {
    return Result.fail({ reason: 'not-open', status });
  }

  return Result.succeed({
    ...approval,
    status: 'used',
    use: { accountId, at: now },
    updatedAt: now,
    version: approval.version + 1,
  });
};

export const addCallback = (approval: Approval, callbackUrl: string, now: number): Approval | null => {
  if (approval.callbacks.includes(callbackUrl)) {
    return null;
  }

  const callbacks = [...approval.callbacks, callbackUrl].slice(-MAX_CALLBACKS);

  return {
    ...approval,
    callbacks,
    updatedAt: now,
    version: approval.version + 1,
  };
};

export const withdraw = (approval: Approval, reason: Withdrawal['reason'], now: number): Approval | null => {
  if (effectiveStatus(approval, now) !== 'pending') {
    return null;
  }

  return {
    ...approval,
    status: 'withdrawn',
    withdrawal: { reason, at: now },
    updatedAt: now,
    version: approval.version + 1,
  };
};

export const recordRelease = (approval: Approval, outcome: 'sent' | 'failed' | 'unknown', now: number): Approval => ({
  ...approval,
  release: { outcome, at: now },
  updatedAt: now,
  version: approval.version + 1,
});

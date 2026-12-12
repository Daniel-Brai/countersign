import { Schema } from 'effect';

import { ApprovalStatus, Check, Decision, Release, RequestSource, Withdrawal } from '../approvals/approval';

export const Person = Schema.Struct({
  accountId: Schema.String,
  name: Schema.String,
  avatarUrl: Schema.NullOr(Schema.String),
});

export type Person = typeof Person.Type;

export const Detail = Schema.Struct({
  label: Schema.String,
  value: Schema.String,
});

export const ApprovalView = Schema.Struct({
  id: Schema.String,
  kind: Schema.Literals([
    'jira',
    'runbook',
    'deploy',
    'merge',
  ]),
  status: ApprovalStatus,
  title: Schema.String,
  summary: Schema.String,
  requesterId: Schema.NullOr(Schema.String),
  requesterName: Schema.NullOr(Schema.String),
  agent: Schema.NullOr(Schema.String),
  source: RequestSource,
  details: Schema.Array(Detail),
  checks: Schema.Array(Check),
  decision: Schema.NullOr(Decision),
  release: Schema.NullOr(Release),
  withdrawal: Schema.NullOr(Withdrawal),
  createdAt: Schema.Number,
  expiresAt: Schema.Number,
  canDecide: Schema.Boolean,
  blockedBy: Schema.NullOr(Schema.String),
});

export type ApprovalView = typeof ApprovalView.Type;

export const BoardView = Schema.Struct({
  place: Schema.String,
  viewerId: Schema.String,
  approvals: Schema.Array(ApprovalView),
  people: Schema.Array(Person),
});

export type BoardView = typeof BoardView.Type;

export const DecideInput = Schema.Struct({
  approvalId: Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(64)),
  verdict: Schema.Literals([
    'approved',
    'denied',
  ]),
  reason: Schema.NullOr(Schema.Trim.check(Schema.isMaxLength(500))),
});

export type DecideInput = typeof DecideInput.Type;

export const Reply = <A>(value: Schema.Codec<A, unknown>) =>
  Schema.Union([
    Schema.Struct({
      ok: Schema.Literal(true),
      value,
    }),
    Schema.Struct({
      ok: Schema.Literal(false),
      message: Schema.String,
    }),
  ]);

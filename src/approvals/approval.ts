import { Schema } from 'effect';

export const ApprovalStatus = Schema.Literals([
  'pending',
  'approved',
  'denied',
  'expired',
  'used',
  'withdrawn',
]);

export type ApprovalStatus = typeof ApprovalStatus.Type;

export const JiraTransitionTarget = Schema.TaggedStruct('JiraTransition', {
  issueKey: Schema.String,
  fromStatusId: Schema.String,
  fromStatusName: Schema.String,
  toStatusId: Schema.String,
  toStatusName: Schema.String,
});

export type JiraTransitionTarget = typeof JiraTransitionTarget.Type;

export const DeploymentTarget = Schema.TaggedStruct('Deployment', {
  workspaceUuid: Schema.String,
  repositoryUuid: Schema.String,
  repositoryName: Schema.String,
  environmentUuid: Schema.String,
  environmentName: Schema.String,
  pipelineUuid: Schema.String,
  pipelineNumber: Schema.NullOr(Schema.Number),
  commitHash: Schema.String,
  commitMessage: Schema.String,
  branch: Schema.NullOr(Schema.String),
});

export type DeploymentTarget = typeof DeploymentTarget.Type;

export const MergeTarget = Schema.TaggedStruct('Merge', {
  workspaceUuid: Schema.String,
  repositoryUuid: Schema.String,
  repositoryName: Schema.String,
  pullRequestId: Schema.Number,
  title: Schema.String,
  sourceBranch: Schema.String,
  destinationBranch: Schema.String,
  commitHash: Schema.String,
});

export type MergeTarget = typeof MergeTarget.Type;

export const RunbookStepTarget = Schema.TaggedStruct('RunbookStep', {
  runId: Schema.String,
  issueKey: Schema.String,
  pageId: Schema.String,
  pageTitle: Schema.String,
  pageVersion: Schema.Int,
  stepNumber: Schema.Int,
  stepText: Schema.String,
});

export type RunbookStepTarget = typeof RunbookStepTarget.Type;

export const Target = Schema.Union([
  JiraTransitionTarget,
  RunbookStepTarget,
  DeploymentTarget,
  MergeTarget,
]);

export type Target = typeof Target.Type;

export const RequestSource = Schema.Literals([
  'tool',
  'workflow',
  'pipeline',
  'pull-request',
]);

export type RequestSource = typeof RequestSource.Type;

export const Requester = Schema.Struct({
  accountId: Schema.NullOr(Schema.String),
  name: Schema.NullOr(Schema.String),
  agent: Schema.NullOr(Schema.String),
  source: RequestSource,
});

export type Requester = typeof Requester.Type;

export const CheckOutcome = Schema.Literals([
  'pass',
  'warn',
  'fail',
]);

export type CheckOutcome = typeof CheckOutcome.Type;

export const Check = Schema.Struct({
  id: Schema.String,
  label: Schema.String,
  outcome: CheckOutcome,
  detail: Schema.NullOr(Schema.String),
});

export type Check = typeof Check.Type;

export const Verdict = Schema.Literals([
  'approved',
  'denied',
]);

export type Verdict = typeof Verdict.Type;

export const Decision = Schema.Struct({
  accountId: Schema.String,
  name: Schema.NullOr(Schema.String),
  verdict: Verdict,
  reason: Schema.NullOr(Schema.String),
  at: Schema.Number,
});

export type Decision = typeof Decision.Type;

export const ReleaseOutcome = Schema.Literals([
  'sent',
  'failed',
  'unknown',
]);

export const Release = Schema.Struct({
  outcome: ReleaseOutcome,
  at: Schema.Number,
});

export type Release = typeof Release.Type;

// The thing went ahead or away outside Countersign, so there is nothing left to countersign
export const Withdrawal = Schema.Struct({
  reason: Schema.Literals([
    'merged',
    'declined',
  ]),
  at: Schema.Number,
});

export type Withdrawal = typeof Withdrawal.Type;

export const Use = Schema.Struct({
  accountId: Schema.NullOr(Schema.String),
  at: Schema.Number,
});

export type Use = typeof Use.Type;

export const Approval = Schema.Struct({
  id: Schema.String,
  gateKey: Schema.String,
  scope: Schema.String,
  target: Target,
  summary: Schema.String,
  status: ApprovalStatus,
  requester: Requester,
  checks: Schema.Array(Check),
  decision: Schema.NullOr(Decision),
  use: Schema.NullOr(Use),
  callbacks: Schema.Array(Schema.String),
  release: Schema.NullOr(Release),
  withdrawal: Schema.optionalKey(Schema.NullOr(Withdrawal)),
  createdAt: Schema.Number,
  updatedAt: Schema.Number,
  expiresAt: Schema.Number,
  version: Schema.Int,
});

export type Approval = typeof Approval.Type;

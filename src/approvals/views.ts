import type { Approval, Check } from './approval';
import { effectiveStatus, failedChecks } from './approval.machine';
import type { ApprovalView } from '../shared/view';

type Detail = ApprovalView['details'][number];

const shortHash = (hash: string): string => hash.slice(0, 8);

const firstLine = (text: string): string => text.split('\n')[0]?.trim() ?? '';

const title = (approval: Approval): string => {
  const target = approval.target;

  if (target._tag === 'JiraTransition') {
    return `Move ${target.issueKey} to ${target.toStatusName}`;
  }

  if (target._tag === 'Deployment') {
    return `Deploy ${target.repositoryName} to ${target.environmentName}`;
  }

  if (target._tag === 'RunbookStep') {
    return `Step ${target.stepNumber}: ${target.stepText}`;
  }

  return `Merge #${target.pullRequestId} into ${target.destinationBranch}`;
};

const kind = (approval: Approval): ApprovalView['kind'] => {
  if (approval.target._tag === 'JiraTransition') {
    return 'jira';
  }

  if (approval.target._tag === 'Deployment') {
    return 'deploy';
  }

  if (approval.target._tag === 'RunbookStep') {
    return 'runbook';
  }

  return 'merge';
};

const details = (approval: Approval): ReadonlyArray<Detail> => {
  const target = approval.target;

  if (target._tag === 'JiraTransition') {
    return [
      { label: 'From', value: target.fromStatusName },
      { label: 'To', value: target.toStatusName },
    ];
  }

  if (target._tag === 'Deployment') {
    return [
      { label: 'Environment', value: target.environmentName },
      { label: 'Commit', value: `${shortHash(target.commitHash)} ${firstLine(target.commitMessage)}` },
      { label: 'Branch', value: target.branch ?? 'none' },
      { label: 'Pipeline', value: target.pipelineNumber === null ? 'unknown' : `#${target.pipelineNumber}` },
    ];
  }

  if (target._tag === 'RunbookStep') {
    return [
      { label: 'Runbook', value: target.pageTitle },
      { label: 'Page version', value: `v${target.pageVersion}` },
      { label: 'Step', value: `${target.stepNumber}` },
    ];
  }

  return [
    { label: 'Pull request', value: `#${target.pullRequestId} ${target.title}` },
    { label: 'Branches', value: `${target.sourceBranch} → ${target.destinationBranch}` },
    { label: 'Commit', value: shortHash(target.commitHash) },
  ];
};

export type ViewInput = {
  readonly approval: Approval;
  readonly checks: ReadonlyArray<Check>;
  readonly viewerId: string;
  readonly now: number;
};

const blockedBy = (input: ViewInput, status: ApprovalView['status']): string | null => {
  if (status !== 'pending') {
    return null;
  }

  if (input.approval.requester.accountId === input.viewerId) {
    return 'You asked for this, so a teammate has to countersign it.';
  }

  const failed = failedChecks(input.checks);

  if (failed.length > 0) {
    return failed.length === 1 ? 'Approve once the failed check passes.' : 'Approve once the failed checks pass.';
  }

  return null;
};

export const approvalView = (input: ViewInput): ApprovalView => {
  const status = effectiveStatus(input.approval, input.now);

  return {
    id: input.approval.id,
    kind: kind(input.approval),
    status,
    title: title(input.approval),
    summary: input.approval.summary,
    requesterId: input.approval.requester.accountId,
    requesterName: input.approval.requester.name,
    agent: input.approval.requester.agent,
    source: input.approval.requester.source,
    details: details(input.approval),
    checks: input.checks,
    decision: input.approval.decision,
    release: input.approval.release,
    withdrawal: input.approval.withdrawal ?? null,
    createdAt: input.approval.createdAt,
    expiresAt: input.approval.expiresAt,
    canDecide: status === 'pending' && input.approval.requester.accountId !== input.viewerId,
    blockedBy: blockedBy(input, status),
  };
};

export const peopleIn = (approvals: ReadonlyArray<Approval>, viewerId: string): ReadonlyArray<string> => {
  const ids = approvals.flatMap((approval) => [
    approval.requester.accountId,
    approval.decision?.accountId ?? null,
  ]);

  return [...new Set([viewerId, ...ids.filter((id): id is string => id !== null)])];
};

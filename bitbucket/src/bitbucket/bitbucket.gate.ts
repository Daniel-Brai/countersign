import { Clock, Effect } from 'effect';

import type { Approval, DeploymentTarget, MergeTarget, Withdrawal } from '../../../src/approvals/approval';
import { addCallback, effectiveStatus, gateState, recordRelease, withdraw } from '../../../src/approvals/approval.machine';
import { applyDecision, load, openOrReuse, save } from '../../../src/approvals/approval.ops';
import { ApprovalStore } from '../../../src/approvals/approval.store';
import { deployChecks, withViewer } from '../../../src/approvals/checks';
import { approvalView, peopleIn } from '../../../src/approvals/views';
import { issueKeysIn } from '../../../src/common/issue-keys';
import { NotFound } from '../../../src/common/errors';
import { deciderName } from '../../../src/shared/names';
import type { CallFailed } from '../../../src/common/errors';
import { LIST_LIMIT } from '../../../src/config';
import type { BoardView, DecideInput } from '../../../src/shared/view';
import { BitbucketApi } from './bitbucket.api';
import type { PullRequest, RepoRef } from './bitbucket.api';
import {
  denialOf,
  deployGateKey,
  deployMessages,
  mergeGateKey,
  mergeMessages,
  releaseOutcome,
  releaseSignal,
  repositoryOfCallback,
} from './bitbucket.helpers';

export type DeploymentEvent = RepoRef & {
  readonly environmentUuid: string;
  readonly pipelineUuid: string;
  readonly callbackUrl: string;
};

export type DeploymentReply = {
  readonly status: 'SUCCESS' | 'FAILED' | 'AWAITING';
  readonly message: string;
};

export type MergeEvent = RepoRef & {
  readonly pullRequestId: number;
};

export type MergeReply = {
  readonly success: boolean;
  readonly message?: string;
};

const describeDeployment = Effect.fn('bitbucket.describeDeployment')(function* (event: DeploymentEvent) {
  const bitbucket = yield* BitbucketApi;

  const [pipeline, environmentName, repository] = yield* Effect.all(
    [
      bitbucket.pipeline(event, event.pipelineUuid),
      bitbucket.environmentName(event, event.environmentUuid),
      bitbucket.repository(event),
    ],
    { concurrency: 3 },
  );

  const commit = yield* bitbucket.commit(event, pipeline.commitHash);
  const commitMessage = commit.message;

  const target: DeploymentTarget = {
    _tag: 'Deployment',
    workspaceUuid: event.workspaceUuid,
    repositoryUuid: event.repositoryUuid,
    repositoryName: repository.name,
    environmentUuid: event.environmentUuid,
    environmentName,
    pipelineUuid: event.pipelineUuid,
    pipelineNumber: pipeline.number,
    commitHash: pipeline.commitHash,
    commitMessage,
    branch: pipeline.branch,
  };

  const checks = deployChecks({
    branch: pipeline.branch,
    mainBranch: repository.mainBranch,
    linkedIssueKeys: issueKeysIn(`${commitMessage} ${pipeline.branch ?? ''}`),
  });

  if (pipeline.creatorId !== null) {
    return { target, checks, requester: { accountId: pipeline.creatorId, name: pipeline.creatorName } };
  }

  return { target, checks, requester: { accountId: commit.authorId, name: commit.authorName } };
});

const attachCallback = Effect.fn('bitbucket.attachCallback')(function* (approvalId: string, callbackUrl: string) {
  const approval = yield* load(approvalId);
  const now = yield* Clock.currentTimeMillis;
  const next = addCallback(approval, callbackUrl, now);

  if (next === null) {
    return approval;
  }

  return yield* save(next, approval);
});

const attachWithRetry = (approvalId: string, callbackUrl: string) =>
  attachCallback(approvalId, callbackUrl).pipe(
    Effect.retry({
      times: 3,
      while: (error) => error._tag === 'VersionConflict',
    }),
  );

// An existing request answers the check; null means the gate has nothing open and a new request is needed
const answerFromGate = Effect.fn('bitbucket.answerFromGate')(function* (gateKey: string, callbackUrl: string) {
  const store = yield* ApprovalStore;
  const now = yield* Clock.currentTimeMillis;
  const state = gateState(yield* store.latestForGate(gateKey), now);

  if (state.kind === 'open') {
    // A check that passes on retry is the release landing, so an earlier failed release no longer stands
    if (state.approval.release !== null && state.approval.release.outcome !== 'sent') {
      yield* save(recordRelease(state.approval, 'sent', now), state.approval).pipe(Effect.ignore);
    }

    return { status: 'SUCCESS', message: deployMessages.approved(deciderName({ name: state.approval.decision?.name ?? null }, null)) } satisfies DeploymentReply;
  }

  if (state.kind === 'waiting') {
    yield* attachWithRetry(state.approval.id, callbackUrl);

    return { status: 'AWAITING', message: deployMessages.waiting } satisfies DeploymentReply;
  }

  const denial = denialOf(state.previous);

  if (denial !== null) {
    return { status: 'FAILED', message: deployMessages.denied(denial) } satisfies DeploymentReply;
  }

  return null;
});

export const onDeploymentPending = Effect.fn('bitbucket.onDeploymentPending')(function* (event: DeploymentEvent) {
  const gateKey = deployGateKey(event.repositoryUuid, event.environmentUuid, event.pipelineUuid);
  const answer = yield* answerFromGate(gateKey, event.callbackUrl);

  if (answer !== null) {
    return answer;
  }

  const described = yield* describeDeployment(event);

  const opened = yield* openOrReuse({
    gateKey,
    scope: event.repositoryUuid,
    target: described.target,
    summary: `Pipeline #${described.target.pipelineNumber ?? '?'} wants to deploy to ${described.target.environmentName}`,
    requester: { ...described.requester, agent: null, source: 'pipeline' },
    checks: described.checks,
  });

  yield* attachWithRetry(opened.approval.id, event.callbackUrl);

  return { status: 'AWAITING', message: deployMessages.waiting } satisfies DeploymentReply;
});

const UNMATCHED: DeploymentReply = {
  status: 'FAILED',
  message: deployMessages.unmatched,
};

const isOpenDeploy = (approval: Approval) =>
  approval.target._tag === 'Deployment' && (approval.status === 'pending' || approval.status === 'approved');

// A retried check carries only its callback, so the request is found by that callback, or as the repository's only open deploy
export const onDeploymentRetry = Effect.fn('bitbucket.onDeploymentRetry')(function* (callbackUrl: string) {
  const store = yield* ApprovalStore;
  const repositoryUuid = repositoryOfCallback(callbackUrl);

  if (repositoryUuid === null) {
    return UNMATCHED;
  }

  const approvals = yield* store.listByScope(repositoryUuid, LIST_LIMIT);
  const known = approvals.find((approval) => approval.callbacks.includes(callbackUrl));
  const open = approvals.filter(isOpenDeploy);
  const match = known ?? (open.length === 1 ? open[0] : undefined);

  if (match === undefined) {
    return UNMATCHED;
  }

  const answer = yield* answerFromGate(match.gateKey, callbackUrl);

  return answer ?? UNMATCHED;
});

const describeMerge = Effect.fn('bitbucket.describeMerge')(function* (event: MergeEvent) {
  const bitbucket = yield* BitbucketApi;

  const [pullRequest, repository] = yield* Effect.all(
    [
      bitbucket.pullRequest(event, event.pullRequestId),
      bitbucket.repository(event),
    ],
    { concurrency: 2 },
  );

  const target: MergeTarget = {
    _tag: 'Merge',
    workspaceUuid: event.workspaceUuid,
    repositoryUuid: event.repositoryUuid,
    repositoryName: repository.name,
    pullRequestId: event.pullRequestId,
    title: pullRequest.title,
    sourceBranch: pullRequest.sourceBranch,
    destinationBranch: pullRequest.destinationBranch,
    commitHash: pullRequest.commitHash,
  };

  return { target, requester: { accountId: pullRequest.authorId, name: pullRequest.authorName } };
});

export const onMerge = Effect.fn('bitbucket.onMerge')(function* (event: MergeEvent) {
  const store = yield* ApprovalStore;
  const described = yield* describeMerge(event);
  const now = yield* Clock.currentTimeMillis;
  const gateKey = mergeGateKey(event.repositoryUuid, event.pullRequestId, described.target.commitHash);
  const state = gateState(yield* store.latestForGate(gateKey), now);

  if (state.kind === 'open') {
    return { success: true } satisfies MergeReply;
  }

  if (state.kind === 'waiting') {
    return { success: false, message: mergeMessages.waiting } satisfies MergeReply;
  }

  const denial = denialOf(state.previous);

  if (denial !== null) {
    return { success: false, message: mergeMessages.denied(denial) } satisfies MergeReply;
  }

  yield* openOrReuse({
    gateKey,
    scope: event.repositoryUuid,
    target: described.target,
    summary: `Merge "${described.target.title}" into ${described.target.destinationBranch}`,
    requester: { ...described.requester, agent: null, source: 'pull-request' },
    checks: [],
  });

  return { success: false, message: mergeMessages.waiting } satisfies MergeReply;
});

type Delivery = 'sent' | 'failed' | 'unknown';

const deliveryOf = (error: CallFailed): Delivery => (error.kind === 'unknown' ? 'unknown' : 'failed');

const releaseOne = Effect.fn('bitbucket.releaseOne')(function* (callbackUrl: string, approval: Approval) {
  const bitbucket = yield* BitbucketApi;
  const signal = releaseSignal(approval);

  return yield* bitbucket.release(callbackUrl, signal.status, signal.message).pipe(
    Effect.as<Delivery>('sent'),
    Effect.catchTag('CallFailed', (error) => Effect.succeed(deliveryOf(error))),
  );
});

const releaseDeployment = Effect.fn('bitbucket.releaseDeployment')(function* (approval: Approval) {
  if (approval.callbacks.length === 0) {
    return approval;
  }

  const outcomes = yield* Effect.forEach(approval.callbacks, (url) => releaseOne(url, approval));
  const now = yield* Clock.currentTimeMillis;
  const released = recordRelease(approval, releaseOutcome(outcomes), now);

  return yield* save(released, approval).pipe(
    Effect.catchTag('VersionConflict', () => Effect.succeed(approval)),
  );
});

export const decideInBitbucket = Effect.fn('bitbucket.decide')(function* (repositoryUuid: string, viewerId: string, input: DecideInput) {
  const approval = yield* load(input.approvalId);

  if (approval.scope !== repositoryUuid) {
    return yield* new NotFound({ what: 'approval', id: input.approvalId });
  }

  const bitbucket = yield* BitbucketApi;
  const name = yield* bitbucket.person(viewerId).pipe(
    Effect.map((person) => person.name),
    Effect.orElseSucceed(() => null),
  );

  const decided = yield* applyDecision(approval, {
    accountId: viewerId,
    name,
    verdict: input.verdict,
    reason: input.reason,
    checks: withViewer(approval.checks, approval.requester.accountId, viewerId),
  });

  if (decided.target._tag !== 'Deployment') {
    return decided;
  }

  return yield* releaseDeployment(decided);
});

const closedReason = (state: PullRequest['state']): Withdrawal['reason'] | null => {
  if (state === 'MERGED') {
    return 'merged';
  }

  if (state === 'DECLINED' || state === 'SUPERSEDED') {
    return 'declined';
  }

  return null;
};

// Without a required merge check Bitbucket merges past a waiting request, so the page closes
// requests whose pull request is already gone; any failure leaves the request as it was
const closeIfGone = Effect.fn('bitbucket.closeIfGone')(function* (approval: Approval, now: number) {
  if (approval.target._tag !== 'Merge' || effectiveStatus(approval, now) !== 'pending') {
    return approval;
  }

  const bitbucket = yield* BitbucketApi;
  const target = approval.target;
  const pullRequest = yield* bitbucket.pullRequest(target, target.pullRequestId);
  const reason = closedReason(pullRequest.state);
  const closed = reason === null ? null : withdraw(approval, reason, now);

  if (closed === null) {
    return approval;
  }

  return yield* save(closed, approval);
}, (effect, approval) => effect.pipe(Effect.orElseSucceed(() => approval)));

export const bitbucketBoard = Effect.fn('bitbucket.board')(function* (repositoryUuid: string, viewerId: string) {
  const store = yield* ApprovalStore;
  const bitbucket = yield* BitbucketApi;
  const now = yield* Clock.currentTimeMillis;
  const listed = yield* store.listByScope(repositoryUuid, LIST_LIMIT);
  const approvals = yield* Effect.forEach(listed, (approval) => closeIfGone(approval, now), { concurrency: 4 });

  const views = approvals.map((approval) => {
    const checks = approval.status === 'pending' ? withViewer(approval.checks, approval.requester.accountId, viewerId) : approval.checks;

    return approvalView({ approval, checks, viewerId, now });
  });

  const people = yield* Effect.forEach(
    peopleIn(approvals, viewerId),
    (accountId) => bitbucket.person(accountId).pipe(Effect.option),
    { concurrency: 4 },
  );

  return {
    place: repositoryUuid,
    viewerId,
    approvals: views,
    people: people.flatMap((found) => (found._tag === 'Some' ? [found.value] : [])),
  } satisfies BoardView;
});

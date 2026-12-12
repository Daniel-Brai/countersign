import { Clock, Effect, Result } from 'effect';

import type { Approval, JiraTransitionTarget } from '../approvals/approval';
import { gateState, markUsed } from '../approvals/approval.machine';
import { applyDecision, load, openOrReuse, save } from '../approvals/approval.ops';
import { ApprovalStore } from '../approvals/approval.store';
import { jiraChecks } from '../approvals/checks';
import { approvalView, peopleIn } from '../approvals/views';
import { BadInput, NotFound } from '../common/errors';
import { LIST_LIMIT } from '../config';
import type { BoardView, DecideInput } from '../shared/view';
import { JiraApi } from './jira.api';
import { displayName } from './jira.names';
import { recordDecision, recordRequest, recordUse } from './jira.record';
import type { JiraTarget } from './jira.audit';
import { runbookStepChecks } from '../runbooks/runbook.gate';
import { blockedMessage, findTransition, jiraGateKey, jiraTarget, nextStep, noSuchMove, waitingMessage } from './jira.helpers';

export type TransitionRequest = {
  readonly issueKey: string;
  readonly moveTo: string;
  readonly summary: string;
  readonly agent: string | null;
};

export type Receipt = {
  readonly approvalId: string;
  readonly status: string;
  readonly next: string;
};

export type ValidatorEvent = {
  readonly issueKey: string;
  readonly fromStatusId: string | null;
  readonly toStatusId: string;
  readonly accountId: string | null;
};

export type ValidatorResult = {
  readonly result: boolean;
  readonly errorMessage?: string;
};

const jiraTargetOf = (approval: Approval): Effect.Effect<JiraTarget, NotFound> => {
  const target = approval.target;

  if (target._tag === 'JiraTransition' || target._tag === 'RunbookStep') {
    return Effect.succeed(target);
  }

  return Effect.fail(new NotFound({ what: 'Jira approval', id: approval.id }));
};

export const requestTransition = Effect.fn('jira.requestTransition')(function* (input: TransitionRequest, accountId: string | null) {
  const jira = yield* JiraApi;

  const [transitions, current] = yield* Effect.all(
    [
      jira.transitionsForUser(input.issueKey),
      jira.issueStatus(input.issueKey),
    ],
    { concurrency: 2 },
  );

  const transition = findTransition(transitions, input.moveTo);

  if (transition === null) {
    return yield* new BadInput({ where: 'moveTo', message: noSuchMove(input.issueKey, input.moveTo, transitions) });
  }

  const target = jiraTarget(input.issueKey, current, transition);

  const opened = yield* openOrReuse({
    gateKey: jiraGateKey(target.issueKey, target.toStatusId),
    scope: target.issueKey,
    target,
    summary: input.summary,
    requester: { accountId, name: yield* displayName(accountId), agent: input.agent, source: 'tool' },
    checks: [],
  });

  if (opened.created) {
    yield* recordRequest(opened.approval, target);
  }

  const now = yield* Clock.currentTimeMillis;

  return {
    approvalId: opened.approval.id,
    status: opened.approval.status,
    next: nextStep(opened.approval, target, now),
  } satisfies Receipt;
});

const describeMove = Effect.fn('jira.describeMove')(function* (event: ValidatorEvent) {
  const jira = yield* JiraApi;

  const [current, toName] = yield* Effect.all(
    [
      jira.issueStatus(event.issueKey),
      jira.statusName(event.toStatusId),
    ],
    { concurrency: 2 },
  );

  return {
    _tag: 'JiraTransition',
    issueKey: event.issueKey,
    fromStatusId: current.id,
    fromStatusName: current.name,
    toStatusId: event.toStatusId,
    toStatusName: toName,
  } satisfies JiraTransitionTarget;
});

const useApproval = Effect.fn('jira.useApproval')(function* (approval: Approval, event: ValidatorEvent) {
  const now = yield* Clock.currentTimeMillis;
  const used = markUsed(approval, event.accountId, now);

  if (Result.isFailure(used)) {
    return false;
  }

  return yield* save(used.success, approval).pipe(
    Effect.as(true),
    Effect.catchTag('VersionConflict', () => Effect.succeed(false)),
  );
});

// Runs inside Jira's 25 second validator window: only reads storage and Jira, never waits on a person
export const validateTransition = Effect.fn('jira.validateTransition')(function* (event: ValidatorEvent) {
  const store = yield* ApprovalStore;
  const now = yield* Clock.currentTimeMillis;
  const latest = yield* store.latestForGate(jiraGateKey(event.issueKey, event.toStatusId));
  const state = gateState(latest, now);

  if (state.kind === 'open' && state.approval.target._tag === 'JiraTransition') {
    const target = state.approval.target;
    const used = yield* useApproval(state.approval, event);

    if (used) {
      yield* recordUse(state.approval, target, event.accountId, now);

      return { result: true } satisfies ValidatorResult;
    }
  }

  if (state.kind === 'waiting' && state.approval.target._tag === 'JiraTransition') {
    return { result: false, errorMessage: waitingMessage(state.approval.target) } satisfies ValidatorResult;
  }

  const target = yield* describeMove(event);

  const opened = yield* openOrReuse({
    gateKey: jiraGateKey(target.issueKey, target.toStatusId),
    scope: target.issueKey,
    target,
    summary: `Move ${target.issueKey} from ${target.fromStatusName} to ${target.toStatusName}`,
    requester: { accountId: event.accountId, name: yield* displayName(event.accountId), agent: null, source: 'workflow' },
    checks: [],
  });

  if (opened.created) {
    yield* recordRequest(opened.approval, target);
  }

  const previous = state.kind === 'closed' ? state.previous : null;

  return { result: false, errorMessage: blockedMessage(target, previous) } satisfies ValidatorResult;
});

const transitionChecks = Effect.fn('jira.transitionChecks')(function* (approval: Approval, target: JiraTransitionTarget, viewerId: string) {
  const jira = yield* JiraApi;

  const [canTransition, current] = yield* Effect.all(
    [
      jira.userCanTransition(target.issueKey),
      jira.issueStatus(target.issueKey),
    ],
    { concurrency: 2 },
  );

  return jiraChecks({
    target,
    requesterId: approval.requester.accountId,
    approverId: viewerId,
    canTransition,
    currentStatusId: current.id,
    currentStatusName: current.name,
  });
});

const checksFor = Effect.fn('jira.checksFor')(function* (approval: Approval, viewerId: string) {
  const target = yield* jiraTargetOf(approval);

  if (target._tag === 'RunbookStep') {
    return yield* runbookStepChecks(approval, target, viewerId);
  }

  return yield* transitionChecks(approval, target, viewerId);
});

export const jiraBoard = Effect.fn('jira.board')(function* (issueKey: string, viewerId: string) {
  const store = yield* ApprovalStore;
  const jira = yield* JiraApi;
  const now = yield* Clock.currentTimeMillis;
  const approvals = yield* store.listByScope(issueKey, LIST_LIMIT);

  const views = yield* Effect.forEach(
    approvals,
    (approval) => {
      if (approval.status !== 'pending') {
        return Effect.succeed(approvalView({ approval, checks: approval.checks, viewerId, now }));
      }

      return checksFor(approval, viewerId).pipe(Effect.map((checks) => approvalView({ approval, checks, viewerId, now })));
    },
    { concurrency: 4 },
  );

  const people = yield* jira.people(peopleIn(approvals, viewerId)).pipe(Effect.orElseSucceed(() => []));

  return {
    place: issueKey,
    viewerId,
    approvals: views,
    people,
  } satisfies BoardView;
});

export const decideInJira = Effect.fn('jira.decide')(function* (issueKey: string, viewerId: string, input: DecideInput) {
  const approval = yield* load(input.approvalId);

  if (approval.scope !== issueKey) {
    return yield* new NotFound({ what: 'approval', id: input.approvalId });
  }

  const target = yield* jiraTargetOf(approval);
  const checks = yield* checksFor(approval, viewerId);

  const decided = yield* applyDecision(approval, {
    accountId: viewerId,
    name: yield* displayName(viewerId),
    verdict: input.verdict,
    reason: input.reason,
    checks,
  });

  yield* recordDecision(decided, target);

  return decided;
});

export const approvalStatus = Effect.fn('jira.approvalStatus')(function* (approvalId: string) {
  const approval = yield* load(approvalId);
  const target = yield* jiraTargetOf(approval);
  const now = yield* Clock.currentTimeMillis;
  const view = approvalView({ approval, checks: approval.checks, viewerId: '', now });

  return {
    approvalId: approval.id,
    status: view.status,
    title: view.title,
    decidedBy: approval.decision?.accountId ?? null,
    reason: approval.decision?.reason ?? null,
    next: nextStep(approval, target, now),
  };
});

export const auditTrail = Effect.fn('jira.auditTrail')(function* (issueKey: string) {
  const jira = yield* JiraApi;

  return yield* jira.readAudit(issueKey);
});

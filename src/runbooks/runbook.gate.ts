import { Clock, Effect, Result } from 'effect';

import type { Approval, RunbookStepTarget } from '../approvals/approval';
import { markUsed } from '../approvals/approval.machine';
import { openOrReuse, save } from '../approvals/approval.ops';
import { ApprovalStore } from '../approvals/approval.store';
import { runbookChecks } from '../approvals/checks';
import { BadInput, NotFound } from '../common/errors';
import { LIST_LIMIT } from '../config';
import { ConfluenceApi } from '../confluence/confluence.api';
import { JiraApi } from '../jira/jira.api';
import { displayName } from '../jira/jira.names';
import { recordRequest, recordUse } from '../jira/jira.record';
import { attachApproval, findStep, recordRiskyStep, recordSafeStep, runbookGateKey, startRun, stepTarget, unfinishedBefore } from './run.machine';
import type { StepDone, StepRefusal } from './run.machine';
import { RunStore } from './run.store';
import type { Run } from './runbook';
import { driftNote, stepStatuses, StepRefused } from './runbook.helpers';

export type StartInput = {
  readonly issueKey: string;
  readonly pageId: string;
  readonly agent: string | null;
};

export type StepInput = {
  readonly runId: string;
  readonly stepNumber: number;
  readonly note: string | null;
};

export type StepRequest = {
  readonly runId: string;
  readonly stepNumber: number;
  readonly summary: string;
  readonly agent: string | null;
};

const UPDATE_ATTEMPTS = 3;

const loadRun = Effect.fn('runbooks.loadRun')(function* (runId: string) {
  const runs = yield* RunStore;
  const run = yield* runs.get(runId);

  if (run === null) {
    return yield* new NotFound({ what: 'run', id: runId });
  }

  return run;
});

const refusedOr = (result: Result.Result<Run, StepRefusal>) => {
  if (Result.isFailure(result)) {
    return Effect.fail(new StepRefused({ refusal: result.failure }));
  }

  return Effect.succeed(result.success);
};

const updateRun = (runId: string, change: (run: Run) => Result.Result<Run, StepRefusal>) =>
  Effect.gen(function* () {
    const runs = yield* RunStore;
    const run = yield* loadRun(runId);
    const next = yield* refusedOr(change(run));

    if (next !== run) {
      yield* runs.replace(next, run.version);
    }

    return next;
  }).pipe(
    Effect.retry({
      times: UPDATE_ATTEMPTS,
      while: (error) => error._tag === 'VersionConflict',
    }),
  );

const latestApproval = Effect.fn('runbooks.latestApproval')(function* (run: Run, stepNumber: number) {
  const store = yield* ApprovalStore;

  return yield* store.latestForGate(runbookGateKey(run.id, stepNumber));
});

export const listRunbooks = Effect.fn('runbooks.list')(function* (text: string | null) {
  const confluence = yield* ConfluenceApi;

  return yield* confluence.searchRunbooks(text, LIST_LIMIT);
});

export const runStatus = Effect.fn('runbooks.status')(function* (runId: string) {
  const confluence = yield* ConfluenceApi;
  const store = yield* ApprovalStore;
  const run = yield* loadRun(runId);
  const now = yield* Clock.currentTimeMillis;

  const approvals = yield* Effect.forEach(
    run.steps.flatMap((step) => (step.approvalId === null ? [] : [step.approvalId])),
    (approvalId) => store.get(approvalId),
    { concurrency: 4 },
  );

  const byId = new Map(approvals.flatMap((approval) => (approval === null ? [] : [[approval.id, approval] as const])));
  const currentVersion = yield* confluence.pageVersion(run.pageId).pipe(Effect.orElseSucceed(() => null));

  return {
    runId: run.id,
    issueKey: run.issueKey,
    runbook: run.pageTitle,
    pageVersion: run.pageVersion,
    steps: stepStatuses(run, byId, now),
    drift: driftNote(run, currentVersion),
  };
});

export const startRunbook = Effect.fn('runbooks.start')(function* (input: StartInput, accountId: string | null) {
  const confluence = yield* ConfluenceApi;
  const jira = yield* JiraApi;
  const runs = yield* RunStore;

  const [labelled] = yield* Effect.all(
    [
      confluence.isRunbook(input.pageId),
      jira.issueStatus(input.issueKey),
    ],
    { concurrency: 2 },
  );

  if (!labelled) {
    return yield* new BadInput({ where: 'pageId', message: 'That page isn\'t labelled as a runbook. Add the countersign-runbook label to use it.' });
  }

  const runbook = yield* confluence.runbook(input.pageId);

  if (runbook.steps.length === 0) {
    return yield* new BadInput({ where: 'pageId', message: `"${runbook.title}" has no numbered list, so there are no steps to run.` });
  }

  const now = yield* Clock.currentTimeMillis;
  const name = yield* displayName(accountId);
  const run = startRun(input.issueKey, runbook, { accountId, name, agent: input.agent, source: 'tool' }, now);

  yield* runs.create(run);

  return yield* runStatus(run.id);
});

const stepChecks = Effect.fn('runbooks.stepChecks')(function* (target: RunbookStepTarget, requesterId: string | null, viewerId: string) {
  const confluence = yield* ConfluenceApi;
  const run = yield* loadRun(target.runId);
  const currentVersion = yield* confluence.pageVersion(target.pageId);

  return runbookChecks({
    requesterId,
    approverId: viewerId,
    pinnedVersion: target.pageVersion,
    currentVersion,
    unfinishedBefore: unfinishedBefore(run, target.stepNumber),
  });
});

export const runbookStepChecks = (approval: Approval, target: RunbookStepTarget, viewerId: string) =>
  stepChecks(target, approval.requester.accountId, viewerId);

export const requestRunbookStep = Effect.fn('runbooks.requestStep')(function* (input: StepRequest, accountId: string | null) {
  const run = yield* loadRun(input.runId);
  const found = findStep(run, input.stepNumber);

  if (Result.isFailure(found)) {
    return yield* new StepRefused({ refusal: found.failure });
  }

  const step = found.success;

  if (!step.risky) {
    return yield* new StepRefused({ refusal: { reason: 'not-risky', stepNumber: step.number } });
  }

  const target = stepTarget(run, step);
  const checks = yield* stepChecks(target, accountId, '');

  const opened = yield* openOrReuse({
    gateKey: runbookGateKey(run.id, step.number),
    scope: run.issueKey,
    target,
    summary: input.summary,
    requester: { accountId, name: yield* displayName(accountId), agent: input.agent, source: 'tool' },
    checks: checks.filter((check) => check.id !== 'two-people'),
  });

  const now = yield* Clock.currentTimeMillis;

  yield* updateRun(run.id, (current) => attachApproval(current, step.number, opened.approval.id, now));

  if (opened.created) {
    yield* recordRequest(opened.approval, target);
  }

  return {
    approvalId: opened.approval.id,
    status: opened.approval.status,
    next: `Waiting for a teammate to countersign step ${step.number} in the Countersign panel on ${run.issueKey}. Don't run it until get-runbook-run says it's countersigned.`,
  };
});

const useStepApproval = Effect.fn('runbooks.useStepApproval')(function* (approval: Approval, accountId: string | null) {
  const now = yield* Clock.currentTimeMillis;
  const used = markUsed(approval, accountId, now);

  if (Result.isFailure(used)) {
    return;
  }

  yield* save(used.success, approval).pipe(Effect.catchTag('VersionConflict', () => Effect.void));

  if (used.success.target._tag === 'RunbookStep') {
    yield* recordUse(used.success, used.success.target, accountId, now);
  }
});

export const recordRunbookStep = Effect.fn('runbooks.recordStep')(function* (input: StepInput, accountId: string | null) {
  const run = yield* loadRun(input.runId);
  const now = yield* Clock.currentTimeMillis;
  const done: StepDone = { accountId, note: input.note, now };
  const approval = yield* latestApproval(run, input.stepNumber);

  yield* updateRun(run.id, (current) => {
    const step = current.steps.find((candidate) => candidate.number === input.stepNumber);

    if (step?.risky === true) {
      return recordRiskyStep(current, approval, input.stepNumber, done);
    }

    return recordSafeStep(current, input.stepNumber, done);
  });

  if (approval !== null && approval.status === 'approved') {
    yield* useStepApproval(approval, accountId);
  }

  return yield* runStatus(run.id);
});

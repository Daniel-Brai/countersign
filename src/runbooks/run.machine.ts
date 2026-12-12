import { createHash } from 'node:crypto';

import { Result } from 'effect';

import type { Approval, Requester, RunbookStepTarget } from '../approvals/approval';
import { effectiveStatus } from '../approvals/approval.machine';
import type { Run, RunStep, Runbook } from './runbook';

export type StepRefusal =
  | { readonly reason: 'no-such-step'; readonly stepNumber: number; readonly stepCount: number }
  | { readonly reason: 'already-done'; readonly stepNumber: number }
  | { readonly reason: 'needs-countersign'; readonly stepNumber: number }
  | { readonly reason: 'not-risky'; readonly stepNumber: number }
  | { readonly reason: 'waiting'; readonly stepNumber: number; readonly approvalId: string }
  | { readonly reason: 'not-countersigned'; readonly stepNumber: number; readonly status: string };

export type StepDone = {
  readonly accountId: string | null;
  readonly note: string | null;
  readonly now: number;
};

export const runId = (issueKey: string, runbook: Runbook): string =>
  createHash('sha256').update(`${issueKey}\n${runbook.pageId}\n${runbook.version}`).digest('hex').slice(0, 32);

export const startRun = (issueKey: string, runbook: Runbook, requester: Requester, now: number): Run => ({
  id: runId(issueKey, runbook),
  issueKey,
  pageId: runbook.pageId,
  pageTitle: runbook.title,
  pageVersion: runbook.version,
  steps: runbook.steps.map((step) => ({
    number: step.number,
    text: step.text,
    risky: step.risky,
    state: 'todo',
    approvalId: null,
    doneBy: null,
    doneAt: null,
    note: null,
  })),
  requester,
  createdAt: now,
  updatedAt: now,
  version: 1,
});

export const findStep = (run: Run, stepNumber: number): Result.Result<RunStep, StepRefusal> => {
  const step = run.steps.find((candidate) => candidate.number === stepNumber);

  if (step === undefined) {
    return Result.fail({ reason: 'no-such-step', stepNumber, stepCount: run.steps.length });
  }

  if (step.state === 'done') {
    return Result.fail({ reason: 'already-done', stepNumber });
  }

  return Result.succeed(step);
};

export const unfinishedBefore = (run: Run, stepNumber: number): ReadonlyArray<number> =>
  run.steps.filter((step) => step.number < stepNumber && step.state !== 'done').map((step) => step.number);

const replaceStep = (run: Run, next: RunStep, now: number): Run => ({
  ...run,
  steps: run.steps.map((step) => (step.number === next.number ? next : step)),
  updatedAt: now,
  version: run.version + 1,
});

const finished = (step: RunStep, done: StepDone): RunStep => ({
  ...step,
  state: 'done',
  doneBy: done.accountId,
  doneAt: done.now,
  note: done.note,
});

export const recordSafeStep = (run: Run, stepNumber: number, done: StepDone): Result.Result<Run, StepRefusal> =>
  Result.flatMap(findStep(run, stepNumber), (step): Result.Result<Run, StepRefusal> => {
    if (step.risky) {
      return Result.fail({ reason: 'needs-countersign', stepNumber });
    }

    return Result.succeed(replaceStep(run, finished(step, done), done.now));
  });

export const attachApproval = (run: Run, stepNumber: number, approvalId: string, now: number): Result.Result<Run, StepRefusal> =>
  Result.flatMap(findStep(run, stepNumber), (step): Result.Result<Run, StepRefusal> => {
    if (!step.risky) {
      return Result.fail({ reason: 'not-risky', stepNumber });
    }

    if (step.approvalId === approvalId) {
      return Result.succeed(run);
    }

    return Result.succeed(replaceStep(run, { ...step, state: 'waiting', approvalId }, now));
  });

export const recordRiskyStep = (run: Run, approval: Approval | null, stepNumber: number, done: StepDone): Result.Result<Run, StepRefusal> =>
  Result.flatMap(findStep(run, stepNumber), (step): Result.Result<Run, StepRefusal> => {
    if (!step.risky) {
      return Result.fail({ reason: 'not-risky', stepNumber });
    }

    if (approval === null) {
      return Result.fail({ reason: 'needs-countersign', stepNumber });
    }

    const status = effectiveStatus(approval, done.now);

    if (status === 'pending') {
      return Result.fail({ reason: 'waiting', stepNumber, approvalId: approval.id });
    }

    if (status !== 'approved') {
      return Result.fail({ reason: 'not-countersigned', stepNumber, status });
    }

    return Result.succeed(replaceStep(run, finished(step, done), done.now));
  });

export const stepTarget = (run: Run, step: RunStep): RunbookStepTarget => ({
  _tag: 'RunbookStep',
  runId: run.id,
  issueKey: run.issueKey,
  pageId: run.pageId,
  pageTitle: run.pageTitle,
  pageVersion: run.pageVersion,
  stepNumber: step.number,
  stepText: step.text,
});

export const runbookGateKey = (runIdValue: string, stepNumber: number): string => `runbook:${runIdValue}:${stepNumber}`;

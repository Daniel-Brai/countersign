import { Data } from 'effect';

import type { Approval } from '../approvals/approval';
import { effectiveStatus } from '../approvals/approval.machine';
import type { StepRefusal } from './run.machine';
import type { Run, RunStep } from './runbook';

export const stepRefusalMessage = (refusal: StepRefusal): string => {
  if (refusal.reason === 'no-such-step') {
    return `There's no step ${refusal.stepNumber}. This runbook has ${refusal.stepCount} steps.`;
  }

  if (refusal.reason === 'already-done') {
    return `Step ${refusal.stepNumber} is already done.`;
  }

  if (refusal.reason === 'needs-countersign') {
    return `Step ${refusal.stepNumber} is marked risky. Ask for a countersign with request-runbook-step and don't run it until a teammate approves.`;
  }

  if (refusal.reason === 'not-risky') {
    return `Step ${refusal.stepNumber} isn't marked risky, so it needs no countersign. Run it and record it as done.`;
  }

  if (refusal.reason === 'waiting') {
    return `Step ${refusal.stepNumber} is still waiting for a countersign. Don't run it yet.`;
  }

  return `Step ${refusal.stepNumber} wasn't countersigned (it's ${refusal.status}). Don't run it.`;
};

const stepLine = (step: RunStep, approval: Approval | null, now: number): string => {
  if (step.state === 'done') {
    return 'done';
  }

  if (!step.risky) {
    return 'safe, run it and record it';
  }

  if (approval === null) {
    return 'risky, ask for a countersign first';
  }

  const status = effectiveStatus(approval, now);

  if (status === 'approved') {
    return 'countersigned, run it now and record it';
  }

  if (status === 'pending') {
    return 'risky, waiting for a countersign';
  }

  return `risky, request was ${status}`;
};

export type StepStatus = {
  readonly number: number;
  readonly text: string;
  readonly risky: boolean;
  readonly state: string;
  readonly approvalId: string | null;
};

export const stepStatuses = (run: Run, approvals: ReadonlyMap<string, Approval>, now: number): ReadonlyArray<StepStatus> =>
  run.steps.map((step) => {
    const approval = step.approvalId === null ? null : (approvals.get(step.approvalId) ?? null);

    return {
      number: step.number,
      text: step.text,
      risky: step.risky,
      state: stepLine(step, approval, now),
      approvalId: step.approvalId,
    };
  });

export const driftNote = (run: Run, currentVersion: number | null): string | null => {
  if (currentVersion === null || currentVersion === run.pageVersion) {
    return null;
  }

  return `"${run.pageTitle}" was edited after this run started (v${run.pageVersion} to v${currentVersion}). This run keeps the steps it started with; risky steps can't be countersigned until someone checks them and starts a new run.`;
};

export class StepRefused extends Data.TaggedError('StepRefused')<{
  readonly refusal: StepRefusal;
}> {}

import { Result } from 'effect';
import { describe, expect, it } from 'vitest';

import { T0 } from '../../test/fixtures';
import type { Approval } from '../approvals/approval';
import { decide, openRequest } from '../approvals/approval.machine';
import { attachApproval, recordRiskyStep, recordSafeStep, runbookGateKey, startRun, stepTarget, unfinishedBefore } from './run.machine';
import type { Run } from './runbook';

const LATER = T0 + 60_000;

const run: Run = startRun(
  'INC-118',
  {
    pageId: '98304',
    title: 'Checkout API failover',
    version: 3,
    steps: [
      { number: 1, text: 'Check the error rate', risky: false },
      { number: 2, text: 'Fail over to the replica', risky: true },
    ],
  },
  { accountId: 'ana', name: 'Ana Okafor', agent: 'Incident agent', source: 'tool' },
  T0,
);

const done = { accountId: 'ana', note: null, now: LATER };

const stepApproval = (): Approval => {
  const [, step] = run.steps;

  if (step === undefined) {
    throw new Error('fixture has two steps');
  }

  return openRequest(
    {
      gateKey: runbookGateKey(run.id, 2),
      scope: 'INC-118',
      target: stepTarget(run, step),
      summary: 'Error rate is still 12%',
      requester: { accountId: 'ana', name: 'Ana Okafor', agent: 'Incident agent', source: 'tool' },
      checks: [],
    },
    null,
    T0,
  );
};

describe('runbook runs', () => {
  it('records a safe step', () => {
    const next = Result.getOrThrow(recordSafeStep(run, 1, done));

    expect(next.steps[0]?.state).toBe('done');
    expect(unfinishedBefore(next, 2)).toStrictEqual([]);
  });

  it('refuses to record a risky step as a safe one', () => {
    expect(recordSafeStep(run, 2, done)).toStrictEqual(Result.fail({ reason: 'needs-countersign', stepNumber: 2 }));
  });

  it('refuses a risky step while its countersign is pending', () => {
    const approval = stepApproval();
    const waiting = Result.getOrThrow(attachApproval(run, 2, approval.id, LATER));

    expect(recordRiskyStep(waiting, approval, 2, done)).toStrictEqual(Result.fail({ reason: 'waiting', stepNumber: 2, approvalId: approval.id }));
  });

  it('records a risky step once a teammate countersigns it', () => {
    const approval = Result.getOrThrow(decide(stepApproval(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER));

    const next = Result.getOrThrow(recordRiskyStep(run, approval, 2, done));

    expect(next.steps[1]?.state).toBe('done');
  });

  it('refuses a risky step that was turned down', () => {
    const approval = Result.getOrThrow(decide(stepApproval(), { accountId: 'ben', name: 'Ben Hale', verdict: 'denied', reason: 'Old database name', checks: [] }, LATER));

    expect(recordRiskyStep(run, approval, 2, done)).toStrictEqual(Result.fail({ reason: 'not-countersigned', stepNumber: 2, status: 'denied' }));
  });

  it('gives the same run id for the same incident and page version', () => {
    const again = startRun('INC-118', { pageId: '98304', title: 'Checkout API failover', version: 3, steps: [] }, run.requester, LATER);

    expect(again.id).toBe(run.id);
  });
});

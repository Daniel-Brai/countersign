import type { Approval, Release } from '../../../src/approvals/approval';
import type { ReleaseStatus } from './bitbucket.api';
import { deciderName } from '../../../src/shared/names';

// requestBitbucket only reaches Bitbucket, and the docs don't name the callback host, so only the scheme is checked
export const isBitbucketCallback = (url: string): boolean => URL.canParse(url) && new URL(url).protocol === 'https:';

// Callbacks look like /internal/repositories/{workspace}/{repository}/checks/results/deployment/<id>/callback
export const repositoryOfCallback = (url: string): string | null => {
  if (!URL.canParse(url)) {
    return null;
  }

  const segments = new URL(url).pathname.split('/').map(decodeURIComponent);
  const at = segments.indexOf('repositories');

  if (at === -1) {
    return null;
  }

  return segments[at + 2] ?? null;
};

export const deployGateKey = (repositoryUuid: string, environmentUuid: string, pipelineUuid: string): string =>
  `deploy:${repositoryUuid}:${environmentUuid}:${pipelineUuid}`;

export const mergeGateKey = (repositoryUuid: string, pullRequestId: number, commitHash: string): string =>
  `merge:${repositoryUuid}:${pullRequestId}:${commitHash}`;

export type Denial = {
  readonly by: string;
  readonly reason: string;
};

export const denialOf = (approval: Approval | null): Denial | null => {
  if (approval?.decision?.verdict !== 'denied') {
    return null;
  }

  return { by: deciderName(approval.decision, null), reason: approval.decision.reason ?? 'no reason given' };
};

export const deployMessages = {
  approved: (by: string) => `${by} countersigned this deploy in Countersign.`,
  waiting: 'Waiting for a teammate to countersign this deploy. Open Countersign in this repository to review it.',
  denied: (denial: Denial) => `${denial.by} turned this deploy down: "${denial.reason}". Run a new pipeline once it's fixed.`,
  unavailable: 'Countersign could not check this deploy just now. Retry the check in a minute.',
  unmatched: "Countersign couldn't tell which deploy this retry is for. Rerun the deploy step to ask again.",
  released: (by: string) => `${by} countersigned this deploy in Countersign. Releasing it now.`,
  refused: (denial: Denial) => `${denial.by} turned this down in Countersign: "${denial.reason}".`,
};

export const mergeMessages = {
  waiting: 'This merge needs a countersign. Open Countersign in this repository, and merge again once a teammate approves.',
  denied: (denial: Denial) => `${denial.by} turned this merge down: "${denial.reason}". Push a new commit to ask again.`,
  unavailable: 'Countersign could not check this merge just now. Try again in a minute.',
};

export const releaseOutcome = (outcomes: ReadonlyArray<'sent' | 'failed' | 'unknown'>): Release['outcome'] => {
  if (outcomes.includes('unknown')) {
    return 'unknown';
  }

  if (outcomes.includes('failed')) {
    return 'failed';
  }

  return 'sent';
};

export const releaseSignal = (approval: Approval): { readonly status: ReleaseStatus; readonly message: string } => {
  const decision = approval.decision;

  if (decision?.verdict === 'approved') {
    return { status: 'SUCCESS', message: deployMessages.released(deciderName(decision, null)) };
  }

  return { status: 'FAILED', message: deployMessages.refused(denialOf(approval) ?? { by: 'Countersign', reason: 'not countersigned' }) };
};

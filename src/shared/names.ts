import type { Decision, Requester, RequestSource } from '../approvals/approval';

const SOURCE_NAMES: Record<RequestSource, string> = {
  tool: 'An app or automation',
  workflow: 'A Jira automation',
  pipeline: 'A scheduled pipeline',
  'pull-request': 'The pull request author',
};

export const askerName = (requester: Pick<Requester, 'name' | 'source'>, current: string | null): string =>
  current ?? requester.name ?? SOURCE_NAMES[requester.source];

export const deciderName = (decision: Pick<Decision, 'name'>, current: string | null): string => current ?? decision.name ?? 'The approver';

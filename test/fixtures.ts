import type { Approval, Check } from '../src/approvals/approval';
import { openRequest } from '../src/approvals/approval.machine';

export const T0 = Date.UTC(2026, 11, 12, 9, 0, 0);

export const passing = (label: string): Check => ({
  id: label,
  label,
  outcome: 'pass',
  detail: null,
});

export const failing = (label: string): Check => ({
  id: label,
  label,
  outcome: 'fail',
  detail: null,
});

export const jiraRequest = (requesterId: string | null = 'agent-owner'): Approval =>
  openRequest(
    {
      gateKey: 'jira:INC-118:10002',
      scope: 'INC-118',
      target: {
        _tag: 'JiraTransition',
        issueKey: 'INC-118',
        fromStatusId: '10001',
        fromStatusName: 'Investigating',
        toStatusId: '10002',
        toStatusName: 'Mitigated',
      },
      summary: 'Fail over checkout to the replica',
      requester: {
        accountId: requesterId,
        name: requesterId === null ? null : 'Ana Okafor',
        agent: 'Incident agent',
        source: 'tool',
      },
      checks: [],
    },
    null,
    T0,
  );

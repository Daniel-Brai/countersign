import type { BoardView, DecideInput } from '../../src/shared/view';

const NOW = Date.now();
const MIN = 60_000;

const jiraBoard: BoardView = {
  place: 'INC-118',
  viewerId: 'ben',
  people: [
    { accountId: 'ana', name: 'Ana Okafor', avatarUrl: null },
    { accountId: 'ben', name: 'Ben Hale', avatarUrl: null },
    { accountId: 'cleo', name: 'Cleo Marsh', avatarUrl: null },
  ],
  approvals: [
    {
      id: 'a1',
      kind: 'runbook',
      status: 'pending',
      title: 'Step 4: Fail over checkout-db to the eu-west replica',
      summary: 'Error rate on checkout is 12% and the primary is refusing writes. Steps 1 to 3 are done.',
      requesterId: 'ana',
      requesterName: 'Ana Okafor',
      agent: 'Incident agent',
      source: 'tool',
      details: [
        { label: 'Runbook', value: 'Checkout API failover' },
        { label: 'Page version', value: 'v3' },
        { label: 'Step', value: '4' },
      ],
      checks: [
        { id: 'two-people', label: 'Not your own request', outcome: 'pass', detail: null },
        { id: 'page-unchanged', label: 'Runbook unchanged since the run started', outcome: 'pass', detail: 'Still v3.' },
        { id: 'earlier-steps', label: 'Earlier steps are done', outcome: 'pass', detail: null },
      ],
      decision: null,
      release: null,
      withdrawal: null,
      createdAt: NOW - 4 * MIN,
      expiresAt: NOW + 23 * 60 * MIN,
      canDecide: true,
      blockedBy: null,
    },
    {
      id: 'a2',
      kind: 'jira',
      status: 'pending',
      title: 'Move INC-118 to Mitigated',
      summary: 'Failover finished and checkout errors are back under 0.1% for ten minutes.',
      requesterId: 'ana',
      requesterName: 'Ana Okafor',
      agent: 'Incident agent',
      source: 'tool',
      details: [
        { label: 'From', value: 'Investigating' },
        { label: 'To', value: 'Mitigated' },
      ],
      checks: [
        { id: 'two-people', label: 'Not your own request', outcome: 'pass', detail: null },
        { id: 'permission', label: 'You can move this work item', outcome: 'pass', detail: null },
        { id: 'still-current', label: 'Nothing changed since the request', outcome: 'fail', detail: 'It was in Investigating when asked and is now in Identified.' },
      ],
      decision: null,
      release: null,
      withdrawal: null,
      createdAt: NOW - 1 * MIN,
      expiresAt: NOW + 24 * 60 * MIN - MIN,
      canDecide: true,
      blockedBy: 'Approve once the failed check passes.',
    },
    {
      id: 'a3',
      kind: 'runbook',
      status: 'used',
      title: 'Step 2: Pause the payment retry worker',
      summary: 'Retries are doubling the write load on the primary.',
      requesterId: 'ana',
      requesterName: 'Ana Okafor',
      agent: 'Incident agent',
      source: 'tool',
      details: [],
      checks: [],
      decision: { accountId: 'cleo', name: 'Cleo Marsh', verdict: 'approved', reason: null, at: NOW - 18 * MIN },
      release: null,
      withdrawal: null,
      createdAt: NOW - 22 * MIN,
      expiresAt: NOW + 20 * 60 * MIN,
      canDecide: false,
      blockedBy: null,
    },
    {
      id: 'a4',
      kind: 'jira',
      status: 'denied',
      title: 'Move INC-118 to Resolved',
      summary: 'Looks stable.',
      requesterId: 'ana',
      requesterName: 'Ana Okafor',
      agent: 'Rovo',
      source: 'tool',
      details: [],
      checks: [],
      decision: { accountId: 'ben', name: 'Ben Hale', verdict: 'denied', reason: 'Not until failover is confirmed in eu-west.', at: NOW - 40 * MIN },
      release: null,
      withdrawal: null,
      createdAt: NOW - 45 * MIN,
      expiresAt: NOW + 20 * 60 * MIN,
      canDecide: false,
      blockedBy: null,
    },
  ],
};

const bitbucketBoard: BoardView = {
  place: 'checkout-api',
  viewerId: 'ben',
  people: [
    { accountId: 'ana', name: 'Ana Okafor', avatarUrl: null },
    { accountId: 'ben', name: 'Ben Hale', avatarUrl: null },
    { accountId: 'cleo', name: 'Cleo Marsh', avatarUrl: null },
  ],
  approvals: [
    {
      id: 'b1',
      kind: 'deploy',
      status: 'pending',
      title: 'Deploy checkout-api to Production',
      summary: 'Pipeline #412 wants to deploy to Production',
      requesterId: 'ana',
      requesterName: 'Ana Okafor',
      agent: null,
      source: 'pipeline',
      details: [
        { label: 'Environment', value: 'Production' },
        { label: 'Commit', value: '9f3c2a1e INC-118 point checkout at the eu-west replica' },
        { label: 'Branch', value: 'main' },
        { label: 'Pipeline', value: '#412' },
      ],
      checks: [
        { id: 'two-people', label: 'Not your own request', outcome: 'pass', detail: null },
        { id: 'main-branch', label: 'Built from the main branch', outcome: 'pass', detail: null },
        { id: 'linked-work', label: 'Linked to a work item', outcome: 'pass', detail: 'INC-118' },
      ],
      decision: null,
      release: null,
      withdrawal: null,
      createdAt: NOW - 2 * MIN,
      expiresAt: NOW + 24 * 60 * MIN - 2 * MIN,
      canDecide: true,
      blockedBy: null,
    },
    {
      id: 'b2',
      kind: 'merge',
      status: 'pending',
      title: 'Merge #87 into main',
      summary: 'Merge "Retry payment webhooks with backoff" into main',
      requesterId: 'ben',
      requesterName: 'Ben Hale',
      agent: null,
      source: 'pull-request',
      details: [
        { label: 'Pull request', value: '#87 Retry payment webhooks with backoff' },
        { label: 'Branches', value: 'fix/webhook-retries → main' },
        { label: 'Commit', value: 'c41d07b2' },
      ],
      checks: [
        { id: 'two-people', label: 'Not your own request', outcome: 'fail', detail: 'You asked for this, so a teammate has to countersign it.' },
      ],
      decision: null,
      release: null,
      withdrawal: null,
      createdAt: NOW - 9 * MIN,
      expiresAt: NOW + 24 * 60 * MIN - 9 * MIN,
      canDecide: false,
      blockedBy: 'You asked for this, so a teammate has to countersign it.',
    },
    {
      id: 'b3',
      kind: 'deploy',
      status: 'approved',
      title: 'Deploy checkout-api to Staging',
      summary: 'Pipeline #411 wants to deploy to Staging',
      requesterId: 'ana',
      requesterName: 'Ana Okafor',
      agent: null,
      source: 'pipeline',
      details: [],
      checks: [],
      decision: { accountId: 'cleo', name: 'Cleo Marsh', verdict: 'approved', reason: null, at: NOW - 30 * MIN },
      release: { outcome: 'sent', at: NOW - 30 * MIN },
      withdrawal: null,
      createdAt: NOW - 34 * MIN,
      expiresAt: NOW + 20 * 60 * MIN,
      canDecide: false,
      blockedBy: null,
    },
  ],
};

const params = new URLSearchParams(window.location.search);

let board: BoardView = params.get('place') === 'bitbucket' ? bitbucketBoard : jiraBoard;

const reply = () => ({ ok: true, value: board });

export const invoke = async (name: string, payload?: unknown): Promise<unknown> => {
  await new Promise((resolve) => setTimeout(resolve, 250));

  if (name === 'decide') {
    const input = payload as DecideInput;

    board = {
      ...board,
      approvals: board.approvals.map((approval) =>
        approval.id === input.approvalId
          ? {
              ...approval,
              status: input.verdict,
              canDecide: false,
              decision: { accountId: board.viewerId, name: 'Ben Hale', verdict: input.verdict, reason: input.reason, at: Date.now() },
            }
          : approval,
      ),
    };
  }

  return reply();
};

const DARK_TOKENS = `
:root {
  --ds-text: #b6c2cf;
  --ds-text-subtle: #9fadbc;
  --ds-text-subtlest: #8c9bab;
  --ds-text-inverse: #1d2125;
  --ds-border: #a6c5e229;
  --ds-border-focused: #85b8ff;
  --ds-surface: #22272b;
  --ds-surface-sunken: #161a1d;
  --ds-icon-success: #2abb7f;
  --ds-icon-warning: #f38a3f;
  --ds-icon-danger: #e2483d;
  --ds-icon-information: #579dff;
  --ds-icon-subtle: #9fadbc;
}

body {
  background: #1d2125;
}
`;

export const view = {
  theme: {
    enable: () => {
      if (params.get('theme') === 'dark') {
        const style = document.createElement('style');

        style.textContent = DARK_TOKENS;
        document.head.append(style);
      }

      return Promise.resolve();
    },
  },
};

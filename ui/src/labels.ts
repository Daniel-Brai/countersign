import type { ApprovalView } from '../../src/shared/view';

export const KIND_LABEL: Record<ApprovalView['kind'], string> = {
  jira: 'Status change',
  runbook: 'Runbook step',
  deploy: 'Deploy',
  merge: 'Merge',
};

export const STATUS_LABEL: Record<ApprovalView['status'], string> = {
  pending: 'Waiting',
  approved: 'Countersigned',
  denied: 'Turned down',
  expired: 'Expired',
  used: 'Done',
  withdrawn: 'Closed',
};

export const SOURCE_LABEL: Record<ApprovalView['source'], string> = {
  tool: 'through a tool',
  workflow: 'by moving it in Jira',
  pipeline: 'from a pipeline',
  'pull-request': 'by merging',
};

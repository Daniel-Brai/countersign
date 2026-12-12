import { Layer } from 'effect';

import { ApprovalStoreLive } from './approvals/approval.store.live';
import { ConfluenceApiLive } from './confluence/confluence.api.live';
import { edgeRunner } from './edge';
import { JiraApiLive } from './jira/jira.api.live';
import { RunStoreLive } from './runbooks/run.store.live';

export { decode } from './edge';

const JiraLayer = Layer.mergeAll(
  ApprovalStoreLive,
  RunStoreLive,
  JiraApiLive,
  ConfluenceApiLive,
);

export const runEdge = edgeRunner(JiraLayer);

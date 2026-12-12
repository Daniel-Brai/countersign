import { Layer } from 'effect';

import { ApprovalStoreLive } from '../../src/approvals/approval.store.live';
import { edgeRunner } from '../../src/edge';
import { BitbucketApiLive } from './bitbucket/bitbucket.api.live';

const BitbucketLayer = Layer.mergeAll(
  ApprovalStoreLive,
  BitbucketApiLive,
);

export const runEdge = edgeRunner(BitbucketLayer);

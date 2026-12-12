import { Effect } from 'effect';

import { BadInput } from '../../src/common/errors';
import { decode, withinBudget } from '../../src/edge';
import { boardResolver } from '../../src/edges/board';
import { bitbucketBoard, decideInBitbucket, onDeploymentPending, onDeploymentRetry, onMerge } from './bitbucket/bitbucket.gate';
import type { DeploymentReply, MergeReply } from './bitbucket/bitbucket.gate';
import { deployMessages, mergeMessages } from './bitbucket/bitbucket.helpers';
import { BitbucketPageContext, DeploymentEvent, MergeEvent, RetriedDeploymentEvent } from './inputs';
import { runEdge } from './runtime';

const DEPLOY_UNAVAILABLE: DeploymentReply = {
  status: 'FAILED',
  message: deployMessages.unavailable,
};

const MERGE_UNAVAILABLE: MergeReply = {
  success: false,
  message: mergeMessages.unavailable,
};

export const checkDeployment = (event: unknown) =>
  runEdge(
    'gate.deployment-check',
    withinBudget(
      decode(DeploymentEvent, 'deployment check')(event).pipe(
        Effect.flatMap(onDeploymentPending),
        Effect.catchTag('BadInput', () =>
          decode(RetriedDeploymentEvent, 'retried deployment check')(event).pipe(Effect.flatMap((retry) => onDeploymentRetry(retry.callbackUrl))),
        ),
      ),
      DEPLOY_UNAVAILABLE,
    ).pipe(
      Effect.catch((error) =>
        Effect.logWarning('deploy held after an error', error).pipe(Effect.as(DEPLOY_UNAVAILABLE)),
      ),
    ),
    DEPLOY_UNAVAILABLE,
  );

export const checkMerge = (event: unknown) =>
  runEdge(
    'gate.merge-check',
    withinBudget(
      Effect.gen(function* () {
        const input = yield* decode(MergeEvent, 'merge check')(event);

        return yield* onMerge({
          workspaceUuid: input.workspace.uuid,
          repositoryUuid: input.repository.uuid,
          pullRequestId: input.pullrequest.id,
        });
      }),
      MERGE_UNAVAILABLE,
    ).pipe(
      Effect.catch((error) =>
        Effect.logWarning('merge held after an error', error).pipe(Effect.as(MERGE_UNAVAILABLE)),
      ),
    ),
    MERGE_UNAVAILABLE,
  );

type Place = {
  readonly repositoryUuid: string;
  readonly viewerId: string;
};

const placeOf = (context: unknown): Effect.Effect<Place, BadInput> =>
  decode(BitbucketPageContext, 'bitbucket context')(context).pipe(
    Effect.map((page) => ({ repositoryUuid: page.extension.repository.uuid, viewerId: page.accountId })),
    Effect.mapError(() => new BadInput({ where: 'context', message: 'Open Countersign from a Bitbucket repository.' })),
  );

export const uiHandler = boardResolver({
  run: runEdge,
  placeOf,
  board: (place) => bitbucketBoard(place.repositoryUuid, place.viewerId),
  decide: (place, input) => decideInBitbucket(place.repositoryUuid, place.viewerId, input),
});

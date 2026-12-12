import { Schema } from 'effect';

export const DeploymentEvent = Schema.Struct({
  workspaceUuid: Schema.String,
  repositoryUuid: Schema.String,
  environmentUuid: Schema.String,
  pipelineUuid: Schema.String,
  callbackUrl: Schema.String,
});

export const RetriedDeploymentEvent = Schema.Struct({
  callbackUrl: Schema.String,
});

export const MergeEvent = Schema.Struct({
  workspace: Schema.Struct({
    uuid: Schema.String,
  }),
  repository: Schema.Struct({
    uuid: Schema.String,
  }),
  pullrequest: Schema.Struct({
    id: Schema.Number,
  }),
});

export const BitbucketPageContext = Schema.Struct({
  accountId: Schema.String,
  extension: Schema.Struct({
    repository: Schema.Struct({
      uuid: Schema.String,
    }),
  }),
});

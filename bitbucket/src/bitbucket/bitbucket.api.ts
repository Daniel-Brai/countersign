import type { Effect } from 'effect';
import { Context } from 'effect';

import type { CallFailed } from '../../../src/common/errors';
import type { Person } from '../../../src/shared/view';

export type RepoRef = {
  readonly workspaceUuid: string;
  readonly repositoryUuid: string;
};

export type Pipeline = {
  readonly number: number | null;
  readonly creatorId: string | null;
  readonly creatorName: string | null;
  readonly branch: string | null;
  readonly commitHash: string;
};

export type Commit = {
  readonly message: string;
  readonly authorId: string | null;
  readonly authorName: string | null;
};

export type Repository = {
  readonly name: string;
  readonly mainBranch: string | null;
};

export type PullRequest = {
  readonly title: string;
  readonly authorId: string | null;
  readonly authorName: string | null;
  readonly sourceBranch: string;
  readonly destinationBranch: string;
  readonly commitHash: string;
  readonly state: 'OPEN' | 'MERGED' | 'DECLINED' | 'SUPERSEDED';
};

export type ReleaseStatus = 'SUCCESS' | 'FAILED';

export class BitbucketApi extends Context.Service<BitbucketApi, {
  readonly pipeline: (repo: RepoRef, pipelineUuid: string) => Effect.Effect<Pipeline, CallFailed>;
  readonly commit: (repo: RepoRef, commitHash: string) => Effect.Effect<Commit, CallFailed>;
  readonly environmentName: (repo: RepoRef, environmentUuid: string) => Effect.Effect<string, CallFailed>;
  readonly repository: (repo: RepoRef) => Effect.Effect<Repository, CallFailed>;
  readonly pullRequest: (repo: RepoRef, pullRequestId: number) => Effect.Effect<PullRequest, CallFailed>;
  readonly person: (accountId: string) => Effect.Effect<Person, CallFailed>;
  readonly release: (callbackUrl: string, status: ReleaseStatus, message: string) => Effect.Effect<void, CallFailed>;
}>()('countersign/BitbucketApi') {}

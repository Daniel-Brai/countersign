import api, { route, routeFromAbsolute } from '@forge/api';
import { Effect, Layer, Schema } from 'effect';

import { call, readJson } from '../../../src/common/calls';
import type { CallSpec } from '../../../src/common/calls';
import { CallFailed } from '../../../src/common/errors';
import type { Person } from '../../../src/shared/view';
import { BitbucketApi } from './bitbucket.api';
import type { Commit, Pipeline, PullRequest, ReleaseStatus, RepoRef, Repository } from './bitbucket.api';
import { isBitbucketCallback } from './bitbucket.helpers';

const spec = (operation: string, idempotent: boolean): CallSpec => ({
  service: 'bitbucket',
  operation,
  idempotent,
});

const JSON_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

const Account = Schema.Struct({
  account_id: Schema.optional(Schema.String),
  display_name: Schema.optional(Schema.String),
});

const PipelineReply = Schema.Struct({
  build_number: Schema.optional(Schema.Number),
  creator: Schema.optional(Account),
  target: Schema.Struct({
    ref_name: Schema.optional(Schema.String),
    commit: Schema.Struct({
      hash: Schema.String,
    }),
  }),
});

const CommitReply = Schema.Struct({
  message: Schema.optional(Schema.String),
  author: Schema.optional(
    Schema.Struct({
      raw: Schema.optional(Schema.String),
      user: Schema.optional(Account),
    }),
  ),
});

// Git authors read "Ana Okafor <ana@example.com>"; only the name part is shown
const rawName = (raw: string | undefined): string | null => {
  const name = (raw ?? '').split('<')[0]?.trim() ?? '';

  return name.length > 0 ? name : null;
};

const NamedReply = Schema.Struct({
  name: Schema.String,
});

const RepositoryReply = Schema.Struct({
  name: Schema.String,
  mainbranch: Schema.optional(
    Schema.NullOr(
      Schema.Struct({
        name: Schema.String,
      }),
    ),
  ),
});

const Branch = Schema.Struct({
  branch: Schema.Struct({
    name: Schema.String,
  }),
});

const PullRequestReply = Schema.Struct({
  title: Schema.String,
  state: Schema.Literals([
    'OPEN',
    'MERGED',
    'DECLINED',
    'SUPERSEDED',
  ]),
  author: Schema.optional(Account),
  source: Schema.Struct({
    branch: Schema.Struct({
      name: Schema.String,
    }),
    commit: Schema.Struct({
      hash: Schema.String,
    }),
  }),
  destination: Branch,
});

const UserReply = Schema.Struct({
  display_name: Schema.String,
  links: Schema.optional(
    Schema.Struct({
      avatar: Schema.optional(
        Schema.Struct({
          href: Schema.String,
        }),
      ),
    }),
  ),
});

const get = <A>(operation: string, schema: Schema.Decoder<A>, send: () => ReturnType<ReturnType<typeof api.asApp>['requestBitbucket']>) => {
  const callSpec = spec(operation, true);

  return call(callSpec, send).pipe(Effect.flatMap(readJson(callSpec, schema)));
};

const pipeline = (repo: RepoRef, pipelineUuid: string) =>
  get('pipeline', PipelineReply, () =>
    api.asApp().requestBitbucket(route`/2.0/repositories/${repo.workspaceUuid}/${repo.repositoryUuid}/pipelines/${pipelineUuid}`, { headers: JSON_HEADERS }),
  ).pipe(
    Effect.map((reply): Pipeline => ({
      number: reply.build_number ?? null,
      creatorId: reply.creator?.account_id ?? null,
      creatorName: reply.creator?.display_name ?? null,
      branch: reply.target.ref_name ?? null,
      commitHash: reply.target.commit.hash,
    })),
  );

const commit = (repo: RepoRef, commitHash: string) =>
  get('commit', CommitReply, () =>
    api.asApp().requestBitbucket(route`/2.0/repositories/${repo.workspaceUuid}/${repo.repositoryUuid}/commit/${commitHash}`, { headers: JSON_HEADERS }),
  ).pipe(
    Effect.map((reply): Commit => ({
      message: reply.message ?? '',
      authorId: reply.author?.user?.account_id ?? null,
      authorName: reply.author?.user?.display_name ?? rawName(reply.author?.raw),
    })),
  );

const environmentName = (repo: RepoRef, environmentUuid: string) =>
  get('environment', NamedReply, () =>
    api.asApp().requestBitbucket(route`/2.0/repositories/${repo.workspaceUuid}/${repo.repositoryUuid}/environments/${environmentUuid}`, { headers: JSON_HEADERS }),
  ).pipe(Effect.map((reply) => reply.name));

const repository = (repo: RepoRef) =>
  get('repository', RepositoryReply, () =>
    api.asApp().requestBitbucket(route`/2.0/repositories/${repo.workspaceUuid}/${repo.repositoryUuid}`, { headers: JSON_HEADERS }),
  ).pipe(
    Effect.map((reply): Repository => ({
      name: reply.name,
      mainBranch: reply.mainbranch?.name ?? null,
    })),
  );

const pullRequest = (repo: RepoRef, pullRequestId: number) =>
  get('pull request', PullRequestReply, () =>
    api.asApp().requestBitbucket(route`/2.0/repositories/${repo.workspaceUuid}/${repo.repositoryUuid}/pullrequests/${pullRequestId}`, { headers: JSON_HEADERS }),
  ).pipe(
    Effect.map((reply): PullRequest => ({
      title: reply.title,
      authorId: reply.author?.account_id ?? null,
      authorName: reply.author?.display_name ?? null,
      sourceBranch: reply.source.branch.name,
      destinationBranch: reply.destination.branch.name,
      commitHash: reply.source.commit.hash,
      state: reply.state,
    })),
  );

const person = (accountId: string) =>
  get('user', UserReply, () => api.asApp().requestBitbucket(route`/2.0/users/${accountId}`, { headers: JSON_HEADERS })).pipe(
    Effect.map((reply): Person => ({
      accountId,
      name: reply.display_name,
      avatarUrl: reply.links?.avatar?.href ?? null,
    })),
  );

// Sent once: a lost reply is recorded as unknown, and the deploy's own Retry asks the check again
const release = (callbackUrl: string, status: ReleaseStatus, message: string) => {
  const callSpec = spec('release deployment', false);

  if (!isBitbucketCallback(callbackUrl)) {
    return Effect.fail(new CallFailed({ service: 'bitbucket', operation: callSpec.operation, kind: 'permanent', status: null }));
  }

  return call(callSpec, () =>
    api.asApp().requestBitbucket(routeFromAbsolute(callbackUrl), {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ status, message }),
    }),
  ).pipe(
    Effect.tapError((error) => Effect.logWarning('release refused', { host: new URL(callbackUrl).hostname, kind: error.kind, status: error.status })),
    Effect.asVoid,
  );
};

export const BitbucketApiLive = Layer.succeed(BitbucketApi, {
  pipeline,
  commit,
  environmentName,
  repository,
  pullRequest,
  person,
  release,
});

import api, { route } from '@forge/api';
import { Effect, Layer, Schema } from 'effect';

import { call, readJson } from '../common/calls';
import type { CallSpec } from '../common/calls';
import { RUNBOOK_LABEL } from '../config';
import { AdfNode, stepsOf } from '../runbooks/runbook.parse';
import type { Runbook } from '../runbooks/runbook';
import { ConfluenceApi } from './confluence.api';
import type { RunbookSummary } from './confluence.api';

const spec = (operation: string): CallSpec => ({
  service: 'confluence',
  operation,
  idempotent: true,
});

const HEADERS = {
  Accept: 'application/json',
};

const SearchReply = Schema.Struct({
  results: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      title: Schema.String,
    }),
  ),
});

const LabelsReply = Schema.Struct({
  results: Schema.Array(
    Schema.Struct({
      name: Schema.String,
    }),
  ),
});

const Version = Schema.Struct({
  number: Schema.Int,
});

const PageReply = Schema.Struct({
  id: Schema.String,
  title: Schema.String,
  version: Version,
  body: Schema.Struct({
    atlas_doc_format: Schema.Struct({
      value: Schema.fromJsonString(AdfNode),
    }),
  }),
});

const VersionReply = Schema.Struct({
  version: Version,
});

const quoted = (text: string): string => `"${text.replaceAll('\\', ' ').replaceAll('"', ' ')}"`;

const cqlFor = (text: string | null): string => {
  const labelled = `type = page AND label = ${quoted(RUNBOOK_LABEL)}`;

  if (text === null) {
    return `${labelled} ORDER BY lastmodified DESC`;
  }

  return `${labelled} AND title ~ ${quoted(text)} ORDER BY lastmodified DESC`;
};

const searchRunbooks = (text: string | null, limit: number) => {
  const operation = spec('search runbooks');

  return call(operation, () =>
    api.asUser().requestConfluence(route`/wiki/rest/api/content/search?cql=${cqlFor(text)}&limit=${limit}`, { headers: HEADERS }),
  ).pipe(
    Effect.flatMap(readJson(operation, SearchReply)),
    Effect.map((reply) => reply.results.map((page): RunbookSummary => ({ pageId: page.id, title: page.title }))),
  );
};

const isRunbook = (pageId: string) => {
  const operation = spec('page labels');

  return call(operation, () => api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}/labels?limit=100`, { headers: HEADERS })).pipe(
    Effect.flatMap(readJson(operation, LabelsReply)),
    Effect.map((reply) => reply.results.some((label) => label.name === RUNBOOK_LABEL)),
  );
};

const runbook = (pageId: string) => {
  const operation = spec('runbook page');

  return call(operation, () =>
    api.asUser().requestConfluence(route`/wiki/api/v2/pages/${pageId}?body-format=atlas_doc_format`, { headers: HEADERS }),
  ).pipe(
    Effect.flatMap(readJson(operation, PageReply)),
    Effect.map((page): Runbook => ({
      pageId: page.id,
      title: page.title,
      version: page.version.number,
      steps: stepsOf(page.body.atlas_doc_format.value),
    })),
  );
};

const pageVersion = (pageId: string) => {
  const operation = spec('page version');

  return call(operation, () => api.asApp().requestConfluence(route`/wiki/api/v2/pages/${pageId}`, { headers: HEADERS })).pipe(
    Effect.flatMap(readJson(operation, VersionReply)),
    Effect.map((reply) => reply.version.number),
  );
};

export const ConfluenceApiLive = Layer.succeed(ConfluenceApi, {
  searchRunbooks,
  isRunbook,
  runbook,
  pageVersion,
});

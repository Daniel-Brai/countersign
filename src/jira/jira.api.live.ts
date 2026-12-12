import api, { route } from '@forge/api';
import { Effect, Layer, Schema } from 'effect';

import { call, readJson } from '../common/calls';
import type { CallSpec } from '../common/calls';
import { AUDIT_PROPERTY_KEY } from '../config';
import { JiraApi } from './jira.api';
import type { JiraTransition } from './jira.api';
import { AuditProperty } from './jira.audit';
import type { Adf, AuditEntry } from './jira.audit';
import type { Person } from '../shared/view';

const spec = (operation: string, idempotent: boolean): CallSpec => ({
  service: 'jira',
  operation,
  idempotent,
});

const JSON_HEADERS = {
  Accept: 'application/json',
  'Content-Type': 'application/json',
};

const TransitionsReply = Schema.Struct({
  transitions: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      to: Schema.Struct({
        id: Schema.String,
        name: Schema.String,
      }),
    }),
  ),
});

const PermissionsReply = Schema.Struct({
  permissions: Schema.Struct({
    TRANSITION_ISSUES: Schema.Struct({
      havePermission: Schema.Boolean,
    }),
  }),
});

const StatusReply = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
});

const IssueStatusReply = Schema.Struct({
  fields: Schema.Struct({
    status: StatusReply,
  }),
});

const UsersReply = Schema.Struct({
  values: Schema.Array(
    Schema.Struct({
      accountId: Schema.String,
      displayName: Schema.String,
      avatarUrls: Schema.optional(
        Schema.Struct({
          '48x48': Schema.optional(Schema.String),
        }),
      ),
    }),
  ),
});

const PropertyReply = Schema.Struct({
  value: AuditProperty,
});

const transitionsForUser = (issueKey: string) => {
  const operation = spec('transitions', true);

  return call(operation, () => api.asUser().requestJira(route`/rest/api/3/issue/${issueKey}/transitions`, { headers: JSON_HEADERS })).pipe(
    Effect.flatMap(readJson(operation, TransitionsReply)),
    Effect.map((reply) =>
      reply.transitions.map((transition): JiraTransition => ({
        id: transition.id,
        name: transition.name,
        toStatusId: transition.to.id,
        toStatusName: transition.to.name,
      })),
    ),
  );
};

const userCanTransition = (issueKey: string) => {
  const operation = spec('mypermissions', true);

  return call(operation, () =>
    api.asUser().requestJira(route`/rest/api/3/mypermissions?issueKey=${issueKey}&permissions=TRANSITION_ISSUES`, { headers: JSON_HEADERS }),
  ).pipe(
    Effect.flatMap(readJson(operation, PermissionsReply)),
    Effect.map((reply) => reply.permissions.TRANSITION_ISSUES.havePermission),
  );
};

const issueStatus = (issueKey: string) => {
  const operation = spec('issue status', true);

  return call(operation, () => api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}?fields=status`, { headers: JSON_HEADERS })).pipe(
    Effect.flatMap(readJson(operation, IssueStatusReply)),
    Effect.map((reply) => reply.fields.status),
  );
};

const statusName = (statusId: string) => {
  const operation = spec('status', true);

  return call(operation, () => api.asApp().requestJira(route`/rest/api/3/status/${statusId}`, { headers: JSON_HEADERS })).pipe(
    Effect.flatMap(readJson(operation, StatusReply)),
    Effect.map((reply) => reply.name),
  );
};

const addComment = (issueKey: string, body: Adf) =>
  call(spec('comment', false), () =>
    api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/comment`, {
      method: 'POST',
      headers: JSON_HEADERS,
      body: JSON.stringify({ body }),
    }),
  ).pipe(Effect.asVoid);

const people = (accountIds: ReadonlyArray<string>) => {
  const operation = spec('users', true);

  if (accountIds.length === 0) {
    return Effect.succeed<ReadonlyArray<Person>>([]);
  }

  const query = new URLSearchParams(accountIds.map((accountId): [string, string] => ['accountId', accountId]));

  return call(operation, () => api.asApp().requestJira(route`/rest/api/3/user/bulk?${query}`, { headers: JSON_HEADERS })).pipe(
    Effect.flatMap(readJson(operation, UsersReply)),
    Effect.map((reply) =>
      reply.values.map((user): Person => ({
        accountId: user.accountId,
        name: user.displayName,
        avatarUrl: user.avatarUrls?.['48x48'] ?? null,
      })),
    ),
  );
};

const readAudit = (issueKey: string) => {
  const operation = spec('read audit', true);

  return call(operation, () =>
    api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/properties/${AUDIT_PROPERTY_KEY}`, { headers: JSON_HEADERS }),
  ).pipe(
    Effect.flatMap(readJson(operation, PropertyReply)),
    Effect.map((reply): ReadonlyArray<AuditEntry> => reply.value.entries),
    Effect.catchIf(
      (error) => error.status === 404,
      () => Effect.succeed<ReadonlyArray<AuditEntry>>([]),
    ),
  );
};

// A PUT replaces the whole property, so repeating it after a lost reply is safe
const writeAudit = (issueKey: string, entries: ReadonlyArray<AuditEntry>) =>
  call(spec('write audit', true), () =>
    api.asApp().requestJira(route`/rest/api/3/issue/${issueKey}/properties/${AUDIT_PROPERTY_KEY}`, {
      method: 'PUT',
      headers: JSON_HEADERS,
      body: JSON.stringify(Schema.encodeSync(AuditProperty)({ entries })),
    }),
  ).pipe(Effect.asVoid);

export const JiraApiLive = Layer.succeed(JiraApi, {
  transitionsForUser,
  userCanTransition,
  issueStatus,
  statusName,
  addComment,
  people,
  readAudit,
  writeAudit,
});

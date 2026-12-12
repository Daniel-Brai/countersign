import type { Effect } from 'effect';
import { Context } from 'effect';

import type { CallFailed } from '../common/errors';
import type { Person } from '../shared/view';
import type { AuditEntry, Adf } from './jira.audit';

export type JiraTransition = {
  readonly id: string;
  readonly name: string;
  readonly toStatusId: string;
  readonly toStatusName: string;
};

export type JiraStatus = {
  readonly id: string;
  readonly name: string;
};

export class JiraApi extends Context.Service<JiraApi, {
  readonly transitionsForUser: (issueKey: string) => Effect.Effect<ReadonlyArray<JiraTransition>, CallFailed>;
  readonly userCanTransition: (issueKey: string) => Effect.Effect<boolean, CallFailed>;
  readonly issueStatus: (issueKey: string) => Effect.Effect<JiraStatus, CallFailed>;
  readonly statusName: (statusId: string) => Effect.Effect<string, CallFailed>;
  readonly addComment: (issueKey: string, body: Adf) => Effect.Effect<void, CallFailed>;
  readonly people: (accountIds: ReadonlyArray<string>) => Effect.Effect<ReadonlyArray<Person>, CallFailed>;
  readonly readAudit: (issueKey: string) => Effect.Effect<ReadonlyArray<AuditEntry>, CallFailed>;
  readonly writeAudit: (issueKey: string, entries: ReadonlyArray<AuditEntry>) => Effect.Effect<void, CallFailed>;
}>()('countersign/JiraApi') {}

import { Schema } from 'effect';

import type { Approval, JiraTransitionTarget, RunbookStepTarget } from '../approvals/approval';
import { AUDIT_PROPERTY_LIMIT } from '../config';
import { askerName, deciderName } from '../shared/names';

export const AuditEntry = Schema.Struct({
  approvalId: Schema.String,
  event: Schema.Literals([
    'requested',
    'approved',
    'denied',
    'used',
  ]),
  action: Schema.String,
  accountId: Schema.NullOr(Schema.String),
  name: Schema.optional(Schema.NullOr(Schema.String)),
  agent: Schema.NullOr(Schema.String),
  at: Schema.Number,
});

export type AuditEntry = typeof AuditEntry.Type;

export const AuditProperty = Schema.Struct({
  entries: Schema.Array(AuditEntry),
});

export type JiraTarget = JiraTransitionTarget | RunbookStepTarget;

export const actionOf = (target: JiraTarget): string => {
  if (target._tag === 'JiraTransition') {
    return `move this to ${target.toStatusName}`;
  }

  return `run step ${target.stepNumber} of "${target.pageTitle}": ${target.stepText}`;
};

type AdfInline =
  | { readonly type: 'text'; readonly text: string; readonly marks?: ReadonlyArray<{ readonly type: 'strong' }> }
  | { readonly type: 'mention'; readonly attrs: { readonly id: string } };

export type Adf = {
  readonly type: 'doc';
  readonly version: 1;
  readonly content: ReadonlyArray<{ readonly type: 'paragraph'; readonly content: ReadonlyArray<AdfInline> }>;
};

const text = (value: string): AdfInline => ({ type: 'text', text: value });

const strong = (value: string): AdfInline => ({ type: 'text', text: value, marks: [{ type: 'strong' }] });

const person = (accountId: string | null, name: string): AdfInline => {
  if (accountId === null) {
    return text(name);
  }

  return { type: 'mention', attrs: { id: accountId } };
};

const paragraph = (content: ReadonlyArray<AdfInline>): Adf => ({
  type: 'doc',
  version: 1,
  content: [{ type: 'paragraph', content }],
});

const askedBy = (approval: Approval): ReadonlyArray<AdfInline> => {
  const who = person(approval.requester.accountId, askerName(approval.requester, null));

  if (approval.requester.agent === null) {
    return [who];
  }

  return [
    who,
    text(` through ${approval.requester.agent}`),
  ];
};

export const requestedComment = (approval: Approval, target: JiraTarget): Adf =>
  paragraph([
    strong('Countersign: '),
    ...askedBy(approval),
    text(` asked to ${actionOf(target)}. "${approval.summary}" Nothing happens until a teammate countersigns it in the Countersign panel.`),
  ]);

export const decidedComment = (approval: Approval, target: JiraTarget): Adf => {
  const decision = approval.decision;

  if (decision === null) {
    return requestedComment(approval, target);
  }

  if (decision.verdict === 'approved') {
    return paragraph([
      strong('Countersign: '),
      person(decision.accountId, deciderName(decision, null)),
      text(` countersigned the request to ${actionOf(target)}.`),
    ]);
  }

  return paragraph([
    strong('Countersign: '),
    person(decision.accountId, deciderName(decision, null)),
    text(` turned down the request to ${actionOf(target)}: "${decision.reason ?? 'no reason given'}"`),
  ]);
};

export type AuditInput = {
  readonly approval: Approval;
  readonly target: JiraTarget;
  readonly event: AuditEntry['event'];
  readonly accountId: string | null;
  readonly name: string;
  readonly at: number;
};

export const auditEntry = (input: AuditInput): AuditEntry => ({
  approvalId: input.approval.id,
  event: input.event,
  action: actionOf(input.target),
  accountId: input.accountId,
  name: input.name,
  agent: input.approval.requester.agent,
  at: input.at,
});

export const appendAudit = (entries: ReadonlyArray<AuditEntry>, entry: AuditEntry): ReadonlyArray<AuditEntry> =>
  [...entries, entry].slice(-AUDIT_PROPERTY_LIMIT);

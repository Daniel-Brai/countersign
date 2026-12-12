import { Effect } from 'effect';

import type { Approval } from '../approvals/approval';
import { askerName, deciderName } from '../shared/names';
import { JiraApi } from './jira.api';
import { displayName } from './jira.names';
import { appendAudit, auditEntry, decidedComment, requestedComment } from './jira.audit';
import type { AuditEntry, JiraTarget } from './jira.audit';

const audit = Effect.fn('jira.audit')(function* (issueKey: string, entry: AuditEntry) {
  const jira = yield* JiraApi;
  const entries = yield* jira.readAudit(issueKey);

  yield* jira.writeAudit(issueKey, appendAudit(entries, entry));
});

// The decision is already stored; a failed comment or property write must not undo it
const quietly = <E, R>(effect: Effect.Effect<void, E, R>) =>
  effect.pipe(Effect.ignore({ log: 'Warn', message: 'Countersign could not write the Jira audit trail' }));

export const recordRequest = Effect.fn('jira.recordRequest')(function* (approval: Approval, target: JiraTarget) {
  const jira = yield* JiraApi;

  yield* quietly(jira.addComment(target.issueKey, requestedComment(approval, target)));
  yield* quietly(audit(target.issueKey, auditEntry({
        approval,
        target,
        event: 'requested',
        accountId: approval.requester.accountId,
        name: askerName(approval.requester, null),
        at: approval.createdAt,
      })));
});

export const recordDecision = Effect.fn('jira.recordDecision')(function* (approval: Approval, target: JiraTarget) {
  const jira = yield* JiraApi;
  const decision = approval.decision;

  if (decision === null) {
    return;
  }

  yield* quietly(jira.addComment(target.issueKey, decidedComment(approval, target)));
  yield* quietly(audit(target.issueKey, auditEntry({
        approval,
        target,
        event: decision.verdict,
        accountId: decision.accountId,
        name: deciderName(decision, null),
        at: decision.at,
      })));
});

export const recordUse = Effect.fn('jira.recordUse')(function* (approval: Approval, target: JiraTarget, accountId: string | null, at: number) {
  const name = (yield* displayName(accountId)) ?? askerName(approval.requester, null);

  yield* quietly(audit(target.issueKey, auditEntry({ approval, target, event: 'used', accountId, name, at })));
});

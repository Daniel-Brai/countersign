import { Schema } from 'effect';

import { isIssueKey } from '../common/issue-keys';
import { AGENT_NAME_MAX_LENGTH, MAX_RUNBOOK_STEPS, SUMMARY_MAX_LENGTH } from '../config';

const text = (max: number) => Schema.Trim.check(Schema.isMinLength(1), Schema.isMaxLength(max));

export const IssueKey = Schema.Trim.check(
  Schema.makeFilter((value: string) => isIssueKey(value) || 'Expected a Jira work item key such as INC-118'),
);

// Agent tools see the person behind the agent as principal, older invocations as a bare accountId
export const AccountContext = Schema.Struct({
  principal: Schema.optional(
    Schema.Struct({
      accountId: Schema.optional(Schema.String),
    }),
  ),
  accountId: Schema.optional(Schema.String),
});

export const RequestCountersignInput = Schema.Struct({
  issueKey: IssueKey,
  moveTo: text(60),
  summary: text(SUMMARY_MAX_LENGTH),
  agentName: Schema.optional(Schema.Trim.check(Schema.isMaxLength(AGENT_NAME_MAX_LENGTH))),
});

const agentName = Schema.optional(Schema.Trim.check(Schema.isMaxLength(AGENT_NAME_MAX_LENGTH)));

const stepNumber = Schema.Union([
  Schema.Int,
  Schema.NumberFromString.check(Schema.isInt()),
]).check(Schema.isBetween({ minimum: 1, maximum: MAX_RUNBOOK_STEPS }));

export const ListRunbooksInput = Schema.Struct({
  search: Schema.optional(Schema.Trim.check(Schema.isMaxLength(60))),
});

export const StartRunbookInput = Schema.Struct({
  issueKey: IssueKey,
  pageId: text(32),
  agentName,
});

export const RunIdInput = Schema.Struct({
  runId: text(64),
});

export const RecordStepInput = Schema.Struct({
  runId: text(64),
  stepNumber,
  note: Schema.optional(Schema.Trim.check(Schema.isMaxLength(SUMMARY_MAX_LENGTH))),
});

export const RequestStepInput = Schema.Struct({
  runId: text(64),
  stepNumber,
  summary: text(SUMMARY_MAX_LENGTH),
  agentName,
});

export const ApprovalIdInput = Schema.Struct({
  approvalId: text(64),
});

export const IssueKeyInput = Schema.Struct({
  issueKey: IssueKey,
});

export const ValidatorEvent = Schema.Struct({
  issue: Schema.Struct({
    key: Schema.String,
  }),
  transition: Schema.Struct({
    from: Schema.optional(
      Schema.Struct({
        id: Schema.String,
      }),
    ),
    to: Schema.Struct({
      id: Schema.String,
    }),
  }),
  user: Schema.optional(
    Schema.Struct({
      accountId: Schema.String,
    }),
  ),
});

export const JiraPanelContext = Schema.Struct({
  accountId: Schema.String,
  extension: Schema.Struct({
    issue: Schema.Struct({
      key: Schema.String,
    }),
  }),
});

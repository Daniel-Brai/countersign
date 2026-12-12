import { Effect } from 'effect';

import { approvalStatus, auditTrail, requestTransition } from '../jira/jira.gate';
import { BadInput } from '../common/errors';
import { decode, runEdge } from '../runtime';
import { describeError } from './describe';
import { listRunbooks, recordRunbookStep, requestRunbookStep, runStatus, startRunbook } from '../runbooks/runbook.gate';
import {
  AccountContext,
  ApprovalIdInput,
  IssueKeyInput,
  ListRunbooksInput,
  RecordStepInput,
  RequestCountersignInput,
  RequestStepInput,
  RunIdInput,
  StartRunbookInput,
} from './inputs';

type ToolFailure = {
  readonly ok: false;
  readonly message: string;
};

const FALLBACK: ToolFailure = {
  ok: false,
  message: 'Countersign hit a problem and did nothing. Try again in a minute.',
};

const failure = (message: string): ToolFailure => ({ ok: false, message });

// Without a person behind the call the two-people check has nobody to compare, so nothing is created
const callerOf = (context: unknown) =>
  decode(AccountContext, 'context')(context).pipe(
    Effect.flatMap((caller) => {
      const accountId = caller.principal?.accountId ?? caller.accountId ?? null;

      if (accountId === null) {
        return Effect.fail(
          new BadInput({
            where: 'context',
            message: "Countersign couldn't tell which person this agent works for, so it did nothing. Connect the agent with your own Atlassian account.",
          }),
        );
      }

      return Effect.succeed(accountId);
    }),
  );

export const requestCountersign = (payload: unknown, context: unknown) =>
  runEdge(
    'tool.request-countersign',
    Effect.gen(function* () {
      const input = yield* decode(RequestCountersignInput, 'request-countersign')(payload);
      const callerId = yield* callerOf(context);

      const receipt = yield* requestTransition(
        {
          issueKey: input.issueKey,
          moveTo: input.moveTo,
          summary: input.summary,
          agent: input.agentName || null,
        },
        callerId,
      );

      return { ok: true as const, ...receipt };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

export const countersignStatus = (payload: unknown) =>
  runEdge(
    'tool.countersign-status',
    Effect.gen(function* () {
      const input = yield* decode(ApprovalIdInput, 'countersign-status')(payload);
      const status = yield* approvalStatus(input.approvalId);

      return { ok: true as const, ...status };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

export const countersignRecord = (payload: unknown) =>
  runEdge(
    'tool.countersign-record',
    Effect.gen(function* () {
      const input = yield* decode(IssueKeyInput, 'countersign-record')(payload);
      const entries = yield* auditTrail(input.issueKey);

      return { ok: true as const, issueKey: input.issueKey, entries };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

export const findRunbooks = (payload: unknown) =>
  runEdge(
    'tool.find-runbooks',
    Effect.gen(function* () {
      const input = yield* decode(ListRunbooksInput, 'find-runbooks')(payload);
      const runbooks = yield* listRunbooks(input.search || null);

      return { ok: true as const, runbooks };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

export const startRunbookRun = (payload: unknown, context: unknown) =>
  runEdge(
    'tool.start-runbook-run',
    Effect.gen(function* () {
      const input = yield* decode(StartRunbookInput, 'start-runbook-run')(payload);
      const callerId = yield* callerOf(context);
      const run = yield* startRunbook({ issueKey: input.issueKey, pageId: input.pageId, agent: input.agentName || null }, callerId);

      return { ok: true as const, ...run };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

export const runbookRunStatus = (payload: unknown) =>
  runEdge(
    'tool.get-runbook-run',
    Effect.gen(function* () {
      const input = yield* decode(RunIdInput, 'get-runbook-run')(payload);
      const run = yield* runStatus(input.runId);

      return { ok: true as const, ...run };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

export const recordStep = (payload: unknown, context: unknown) =>
  runEdge(
    'tool.record-runbook-step',
    Effect.gen(function* () {
      const input = yield* decode(RecordStepInput, 'record-runbook-step')(payload);
      const callerId = yield* callerOf(context);
      const run = yield* recordRunbookStep({ runId: input.runId, stepNumber: input.stepNumber, note: input.note || null }, callerId);

      return { ok: true as const, ...run };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

export const requestStep = (payload: unknown, context: unknown) =>
  runEdge(
    'tool.request-runbook-step',
    Effect.gen(function* () {
      const input = yield* decode(RequestStepInput, 'request-runbook-step')(payload);
      const callerId = yield* callerOf(context);

      const receipt = yield* requestRunbookStep(
        {
          runId: input.runId,
          stepNumber: input.stepNumber,
          summary: input.summary,
          agent: input.agentName || null,
        },
        callerId,
      );

      return { ok: true as const, ...receipt };
    }).pipe(Effect.catch((error) => Effect.succeed(failure(describeError(error))))),
    FALLBACK,
  );

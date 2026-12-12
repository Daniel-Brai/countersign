import { Schema } from 'effect';

import { Requester } from '../approvals/approval';

export const RunbookStep = Schema.Struct({
  number: Schema.Int,
  text: Schema.String,
  risky: Schema.Boolean,
});

export type RunbookStep = typeof RunbookStep.Type;

export type Runbook = {
  readonly pageId: string;
  readonly title: string;
  readonly version: number;
  readonly steps: ReadonlyArray<RunbookStep>;
};

export const StepState = Schema.Literals([
  'todo',
  'waiting',
  'done',
]);

export type StepState = typeof StepState.Type;

export const RunStep = Schema.Struct({
  number: Schema.Int,
  text: Schema.String,
  risky: Schema.Boolean,
  state: StepState,
  approvalId: Schema.NullOr(Schema.String),
  doneBy: Schema.NullOr(Schema.String),
  doneAt: Schema.NullOr(Schema.Number),
  note: Schema.NullOr(Schema.String),
});

export type RunStep = typeof RunStep.Type;

export const Run = Schema.Struct({
  id: Schema.String,
  issueKey: Schema.String,
  pageId: Schema.String,
  pageTitle: Schema.String,
  pageVersion: Schema.Int,
  steps: Schema.Array(RunStep),
  requester: Requester,
  createdAt: Schema.Number,
  updatedAt: Schema.Number,
  version: Schema.Int,
});

export type Run = typeof Run.Type;

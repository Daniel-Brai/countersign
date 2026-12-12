import { Duration, Effect, Schedule, Schema } from 'effect';

import { CALL_RETRIES, CALL_TIMEOUT } from '../config';
import { classifyStatus, isRetryable } from './calls.helpers';
import { CallFailed } from './errors';
import type { CallKind, Service } from './errors';

export type Reply = {
  readonly status: number;
  readonly json: () => Promise<unknown>;
};

export type CallSpec = {
  readonly service: Service;
  readonly operation: string;
  readonly idempotent: boolean;
};

const RETRY_SCHEDULE = Schedule.exponential(Duration.millis(250)).pipe(Schedule.jittered);

const failure = (spec: CallSpec, kind: CallKind, status: number | null): CallFailed =>
  new CallFailed({
    service: spec.service,
    operation: spec.operation,
    kind,
    status,
  });

const lostKind = (spec: CallSpec): CallKind => (spec.idempotent ? 'retry' : 'unknown');

const checkStatus = (spec: CallSpec, reply: Reply): Effect.Effect<Reply, CallFailed> => {
  const kind = classifyStatus(reply.status);

  if (kind === 'ok') {
    return Effect.succeed(reply);
  }

  return Effect.fail(failure(spec, kind, reply.status));
};

export const call = (spec: CallSpec, send: () => Promise<Reply>): Effect.Effect<Reply, CallFailed> => {
  const once = Effect.tryPromise({
    try: send,
    catch: () => failure(spec, lostKind(spec), null),
  }).pipe(
    Effect.timeoutOrElse({
      duration: CALL_TIMEOUT,
      orElse: () => Effect.fail(failure(spec, lostKind(spec), null)),
    }),
    Effect.flatMap((reply) => checkStatus(spec, reply)),
  );

  if (!spec.idempotent) {
    return once;
  }

  return once.pipe(
    Effect.retry({
      schedule: RETRY_SCHEDULE,
      times: CALL_RETRIES,
      while: (error) => isRetryable(error.kind),
    }),
  );
};

export const readJson = <A>(spec: CallSpec, schema: Schema.Decoder<A>) => (reply: Reply): Effect.Effect<A, CallFailed> =>
  Effect.tryPromise({
    try: () => reply.json(),
    catch: () => failure(spec, 'permanent', reply.status),
  }).pipe(
    Effect.flatMap((body) => Schema.decodeUnknownEffect(schema)(body)),
    Effect.mapError((error) => {
      if (error instanceof CallFailed) {
        return error;
      }

      return failure(spec, 'permanent', reply.status);
    }),
  );

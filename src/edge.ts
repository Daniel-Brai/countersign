import { Cause, Effect, Schema } from 'effect';
import type { Layer } from 'effect';

import { BadInput } from './common/errors';
import { CHECK_BUDGET } from './config';

export const decode = <A>(schema: Schema.Decoder<A>, where: string) => (raw: unknown): Effect.Effect<A, BadInput> =>
  Schema.decodeUnknownEffect(schema)(raw, { errors: 'all' }).pipe(
    Effect.mapError((error) => new BadInput({ where, message: error.message })),
  );

// Every Forge entry point returns an answer: a bug becomes the caller's safe fallback, never a thrown error
export const edgeRunner = <R>(layer: Layer.Layer<R>) => <A>(name: string, effect: Effect.Effect<A, never, R>, fallback: A): Promise<A> =>
  Effect.runPromise(
    effect.pipe(
      Effect.catchCause((cause) =>
        Effect.logError(`${name} failed`, Cause.pretty(cause)).pipe(Effect.as(fallback)),
      ),
      Effect.provide(layer),
      Effect.withLogSpan(name),
    ),
  );

export const withinBudget = <A, E, R>(effect: Effect.Effect<A, E, R>, fallback: A) =>
  effect.pipe(
    Effect.timeoutOrElse({
      duration: CHECK_BUDGET,
      orElse: () => Effect.succeed(fallback),
    }),
  );

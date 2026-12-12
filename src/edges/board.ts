import Resolver from '@forge/resolver';
import { Effect } from 'effect';

import type { BadInput } from '../common/errors';
import { decode } from '../edge';
import { DecideInput } from '../shared/view';
import type { BoardView } from '../shared/view';
import { describeError } from './describe';
import type { EdgeError } from './describe';

type UiFailure = {
  readonly ok: false;
  readonly message: string;
};

const FALLBACK: UiFailure = {
  ok: false,
  message: 'Something went wrong on our side. Refresh and try again.',
};

type Request = {
  readonly payload: unknown;
  readonly context: unknown;
};

type Runner<R> = <A>(name: string, effect: Effect.Effect<A, never, R>, fallback: A) => Promise<A>;

export type BoardSpec<P, R> = {
  readonly run: Runner<R>;
  readonly placeOf: (context: unknown) => Effect.Effect<P, BadInput>;
  readonly board: (place: P) => Effect.Effect<BoardView, EdgeError, R>;
  readonly decide: (place: P, input: DecideInput) => Effect.Effect<unknown, EdgeError, R>;
};

export const boardResolver = <P, R>(spec: BoardSpec<P, R>) => {
  const resolver = new Resolver();

  resolver.define('board', (request: Request) =>
    spec.run(
      'ui.board',
      Effect.gen(function* () {
        const place = yield* spec.placeOf(request.context);

        return { ok: true as const, value: yield* spec.board(place) };
      }).pipe(Effect.catch((error) => Effect.succeed<UiFailure>({ ok: false, message: describeError(error) }))),
      FALLBACK,
    ),
  );

  resolver.define('decide', (request: Request) =>
    spec.run(
      'ui.decide',
      Effect.gen(function* () {
        const place = yield* spec.placeOf(request.context);
        const input = yield* decode(DecideInput, 'decision')(request.payload);

        yield* spec.decide(place, input);

        return { ok: true as const, value: yield* spec.board(place) };
      }).pipe(Effect.catch((error) => Effect.succeed<UiFailure>({ ok: false, message: describeError(error) }))),
      FALLBACK,
    ),
  );

  return resolver.getDefinitions();
};

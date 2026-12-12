import { Effect } from 'effect';

import { withinBudget } from '../edge';
import { validateTransition } from '../jira/jira.gate';
import type { ValidatorResult } from '../jira/jira.gate';
import { decode, runEdge } from '../runtime';
import { describeError } from './describe';
import { ValidatorEvent } from './inputs';

const MOVE_UNAVAILABLE: ValidatorResult = {
  result: false,
  errorMessage: 'Countersign could not check this move just now, so it was stopped. Try again in a minute.',
};

export const validateMove = (event: unknown) =>
  runEdge(
    'gate.workflow-validator',
    withinBudget(
      Effect.gen(function* () {
        const input = yield* decode(ValidatorEvent, 'workflow validator')(event);

        return yield* validateTransition({
          issueKey: input.issue.key,
          fromStatusId: input.transition.from?.id ?? null,
          toStatusId: input.transition.to.id,
          accountId: input.user?.accountId ?? null,
        });
      }),
      MOVE_UNAVAILABLE,
    ).pipe(
      Effect.catch((error) =>
        Effect.logWarning('move refused after an error', error).pipe(
          Effect.as({ result: false, errorMessage: `${MOVE_UNAVAILABLE.errorMessage} ${describeError(error)}` } satisfies ValidatorResult),
        ),
      ),
    ),
    MOVE_UNAVAILABLE,
  );

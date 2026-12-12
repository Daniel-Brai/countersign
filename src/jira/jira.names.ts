import { Effect } from 'effect';

import { JiraApi } from './jira.api';

// A missing name must never block a request or a decision, so lookups fall back to null
export const displayName = Effect.fn('jira.displayName')(function* (accountId: string | null) {
  if (accountId === null) {
    return null;
  }

  const jira = yield* JiraApi;
  const people = yield* jira.people([accountId]).pipe(Effect.orElseSucceed(() => []));

  return people[0]?.name ?? null;
});

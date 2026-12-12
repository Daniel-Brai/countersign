import { Effect } from 'effect';

import { BadInput } from '../common/errors';
import { decideInJira, jiraBoard } from '../jira/jira.gate';
import { decode, runEdge } from '../runtime';
import { boardResolver } from './board';
import { JiraPanelContext } from './inputs';

type Place = {
  readonly issueKey: string;
  readonly viewerId: string;
};

const placeOf = (context: unknown): Effect.Effect<Place, BadInput> =>
  decode(JiraPanelContext, 'jira context')(context).pipe(
    Effect.map((jira) => ({ issueKey: jira.extension.issue.key, viewerId: jira.accountId })),
    Effect.mapError(() => new BadInput({ where: 'context', message: 'Open Countersign from a Jira work item.' })),
  );

export const uiHandler = boardResolver({
  run: runEdge,
  placeOf,
  board: (place) => jiraBoard(place.issueKey, place.viewerId),
  decide: (place, input) => decideInJira(place.issueKey, place.viewerId, input),
});

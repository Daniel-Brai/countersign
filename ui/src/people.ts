import type { ApprovalView, Person } from '../../src/shared/view';
import { askerName, deciderName } from '../../src/shared/names';

export type People = ReadonlyMap<string, Person>;

export const peopleById = (people: ReadonlyArray<Person>): People => new Map(people.map((person) => [person.accountId, person]));

const current = (people: People, accountId: string | null): string | null => {
  if (accountId === null) {
    return null;
  }

  return people.get(accountId)?.name ?? null;
};

export const askerOf = (people: People, approval: ApprovalView, viewerId: string): string => {
  if (approval.requesterId !== null && approval.requesterId === viewerId) {
    return 'You';
  }

  return askerName({ name: approval.requesterName, source: approval.source }, current(people, approval.requesterId));
};

export const deciderOf = (people: People, decision: NonNullable<ApprovalView['decision']>, viewerId: string): string => {
  if (decision.accountId === viewerId) {
    return 'You';
  }

  return deciderName(decision, current(people, decision.accountId));
};

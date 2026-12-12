import { Data } from 'effect';

import type { Refusal } from './approval.machine';

export class Refused extends Data.TaggedError('Refused')<{
  readonly refusal: Refusal;
}> {}

export const refusalMessage = (refusal: Refusal): string => {
  if (refusal.reason === 'own-request') {
    return 'You asked for this, so a teammate has to countersign it.';
  }

  if (refusal.reason === 'reason-required') {
    return 'Add a short reason so whoever asked knows what to change.';
  }

  if (refusal.reason === 'checks-failed') {
    return `These checks have to pass first: ${refusal.failed.join(', ')}.`;
  }

  if (refusal.status === 'approved') {
    return 'This was already countersigned.';
  }

  if (refusal.status === 'denied') {
    return 'This was already turned down.';
  }

  if (refusal.status === 'expired') {
    return 'This request expired. Ask again for a fresh one.';
  }

  if (refusal.status === 'withdrawn') {
    return 'This request was closed, so there is nothing left to countersign.';
  }

  if (refusal.status === 'used') {
    return 'This countersign was already used.';
  }

  return 'This request is still waiting for a countersign.';
};

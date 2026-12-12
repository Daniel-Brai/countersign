import type { Refused } from '../approvals/refusal';
import { refusalMessage } from '../approvals/refusal';
import type { BadInput, CallFailed, NotFound, StoreFailed, VersionConflict } from '../common/errors';
import type { StepRefused } from '../runbooks/runbook.helpers';
import { stepRefusalMessage } from '../runbooks/runbook.helpers';

export type EdgeError = Refused | StepRefused | BadInput | NotFound | VersionConflict | CallFailed | StoreFailed;

const PRODUCTS: Record<CallFailed['service'], string> = {
  jira: 'Jira',
  confluence: 'Confluence',
  bitbucket: 'Bitbucket',
};

const product = (service: CallFailed['service']): string => PRODUCTS[service];

const describeCall = (error: CallFailed): string => {
  if (error.kind === 'auth') {
    return `Countersign isn't allowed to do that in ${product(error.service)}. Check your access, or ask an admin to update the app.`;
  }

  if (error.kind === 'permanent' && error.status === 404) {
    return `${product(error.service)} couldn't find what this refers to.`;
  }

  if (error.kind === 'permanent') {
    return `${product(error.service)} turned the request down.`;
  }

  return `${product(error.service)} didn't answer in time. Try again in a minute.`;
};

export const describeError = (error: EdgeError): string => {
  if (error._tag === 'Refused') {
    return refusalMessage(error.refusal);
  }

  if (error._tag === 'StepRefused') {
    return stepRefusalMessage(error.refusal);
  }

  if (error._tag === 'BadInput') {
    return error.message;
  }

  if (error._tag === 'NotFound') {
    return `That ${error.what} doesn’t exist here.`;
  }

  if (error._tag === 'VersionConflict') {
    return 'Someone else just decided this. Refresh to see where it stands.';
  }

  if (error._tag === 'CallFailed') {
    return describeCall(error);
  }

  return 'Countersign couldn’t reach its storage. Try again in a minute.';
};

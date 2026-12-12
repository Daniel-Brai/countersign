import type { CallKind } from './errors';

export const classifyStatus = (status: number): CallKind | 'ok' => {
  if (status >= 200 && status < 300) {
    return 'ok';
  }

  if (status === 401 || status === 403) {
    return 'auth';
  }

  if (status === 429) {
    return 'throttle';
  }

  if (status === 408 || status >= 500) {
    return 'retry';
  }

  return 'permanent';
};

export const isRetryable = (kind: CallKind): boolean => kind === 'retry' || kind === 'throttle';

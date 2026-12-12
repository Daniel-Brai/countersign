import { Duration, Result } from 'effect';
import { describe, expect, it } from 'vitest';

import { failing, jiraRequest, passing, T0 } from '../../test/fixtures';
import { REQUEST_LIFETIME, MAX_CALLBACKS } from '../config';
import { addCallback, decide, gateState, markUsed, requestId, withdraw } from './approval.machine';

const LATER = T0 + 60_000;

const EXPIRED = T0 + Duration.toMillis(REQUEST_LIFETIME);

describe('decide', () => {
  it('refuses the person who asked', () => {
    const result = decide(jiraRequest('ana'), { accountId: 'ana', name: 'Ana Okafor', verdict: 'approved', reason: null, checks: [] }, LATER);

    expect(result).toStrictEqual(Result.fail({ reason: 'own-request' }));
  });

  it('refuses a request that has expired', () => {
    const result = decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, EXPIRED);

    expect(result).toStrictEqual(Result.fail({ reason: 'not-open', status: 'expired' }));
  });

  it('refuses a second decision on the same request', () => {
    const first = Result.getOrThrow(decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER));

    const second = decide(first, { accountId: 'cleo', name: 'Cleo Marsh', verdict: 'denied', reason: 'Wrong replica', checks: [] }, LATER);

    expect(second).toStrictEqual(Result.fail({ reason: 'not-open', status: 'approved' }));
  });

  it('needs a reason to deny', () => {
    const result = decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'denied', reason: null, checks: [] }, LATER);

    expect(result).toStrictEqual(Result.fail({ reason: 'reason-required' }));
  });

  it('refuses to approve while a check fails', () => {
    const checks = [passing('Two people'), failing('Still current')];

    const result = decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks }, LATER);

    expect(result).toStrictEqual(Result.fail({ reason: 'checks-failed', failed: ['Still current'] }));
  });

  it('lets a person deny while a check fails', () => {
    const checks = [failing('Still current')];

    const result = decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'denied', reason: 'Moved on', checks }, LATER);

    expect(Result.isSuccess(result)).toBe(true);
  });

  it('records who approved and bumps the version', () => {
    const request = jiraRequest();

    const approved = Result.getOrThrow(decide(request, { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER));

    expect(approved.status).toBe('approved');
    expect(approved.decision).toStrictEqual({ accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, at: LATER });
    expect(approved.version).toBe(request.version + 1);
  });

  it('treats an unknown requester as someone else', () => {
    const result = decide(jiraRequest(null), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER);

    expect(Result.isSuccess(result)).toBe(true);
  });
});

describe('gateState', () => {
  it('is closed when nothing was asked', () => {
    expect(gateState(null, LATER)).toStrictEqual({ kind: 'closed', previous: null });
  });

  it('waits while a request is pending', () => {
    expect(gateState(jiraRequest(), LATER).kind).toBe('waiting');
  });

  it('opens once approved', () => {
    const approved = Result.getOrThrow(decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER));

    expect(gateState(approved, LATER).kind).toBe('open');
  });

  it('closes again when an approval runs past its lifetime', () => {
    const approved = Result.getOrThrow(decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER));

    expect(gateState(approved, EXPIRED).kind).toBe('closed');
  });

  it('closes after the approval is used once', () => {
    const approved = Result.getOrThrow(decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER));

    const used = Result.getOrThrow(markUsed(approved, 'ben', LATER));

    expect(gateState(used, LATER).kind).toBe('closed');
  });
});

describe('markUsed', () => {
  it('refuses a request nobody approved', () => {
    expect(markUsed(jiraRequest(), 'ben', LATER)).toStrictEqual(Result.fail({ reason: 'not-open', status: 'pending' }));
  });
});

describe('requestId', () => {
  it('gives racing callers the same id', () => {
    expect(requestId('deploy:repo:prod:7', null)).toBe(requestId('deploy:repo:prod:7', null));
  });

  it('gives a fresh id after a closed request', () => {
    const previous = jiraRequest();

    expect(requestId(previous.gateKey, previous)).not.toBe(previous.id);
  });
});

describe('addCallback', () => {
  it('ignores a callback it already holds', () => {
    const once = addCallback(jiraRequest(), 'https://callback/1', LATER);

    expect(once).not.toBeNull();
    expect(once === null ? null : addCallback(once, 'https://callback/1', LATER)).toBeNull();
  });

  it('keeps only the newest callbacks', () => {
    const urls = Array.from({ length: MAX_CALLBACKS + 3 }, (_, index) => `https://callback/${index}`);

    const filled = urls.reduce((approval, url) => addCallback(approval, url, LATER) ?? approval, jiraRequest());

    expect(filled.callbacks).toHaveLength(MAX_CALLBACKS);
    expect(filled.callbacks.at(-1)).toBe(urls.at(-1));
  });
});

describe('withdraw', () => {
  it('closes a waiting request and says why', () => {
    const closed = withdraw(jiraRequest(), 'merged', LATER);

    expect(closed?.status).toBe('withdrawn');
    expect(closed?.withdrawal).toStrictEqual({ reason: 'merged', at: LATER });
  });

  it('leaves a countersigned request alone', () => {
    const approved = Result.getOrThrow(decide(jiraRequest(), { accountId: 'ben', name: 'Ben Hale', verdict: 'approved', reason: null, checks: [] }, LATER));

    expect(withdraw(approved, 'merged', LATER)).toBeNull();
  });

  it('leaves an expired request alone', () => {
    expect(withdraw(jiraRequest(), 'declined', EXPIRED)).toBeNull();
  });

  it('frees the gate for a new request', () => {
    const closed = withdraw(jiraRequest(), 'merged', LATER);

    expect(gateState(closed, LATER).kind).toBe('closed');
  });
});

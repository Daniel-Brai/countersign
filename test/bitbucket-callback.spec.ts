import { describe, expect, it } from 'vitest';

import { isBitbucketCallback, repositoryOfCallback } from '../bitbucket/src/bitbucket/bitbucket.helpers';

const CALLBACK =
  'https://bitbucket.org/internal/repositories/%7B25ae432d-56c1-4a83-a160-aa512078559c%7D/%7Be1784b77-272b-437b-b686-8ee5d1673585%7D/checks/results/deployment/0f6a7c9e-3d1b-4b8a-9c2e-5a4f1e7d2b60/callback';

describe('repositoryOfCallback', () => {
  it('reads the repository from a deployment check callback', () => {
    expect(repositoryOfCallback(CALLBACK)).toBe('{e1784b77-272b-437b-b686-8ee5d1673585}');
  });

  it('gives up on a callback without a repository', () => {
    expect(repositoryOfCallback('https://bitbucket.org/internal/checks/callback')).toBeNull();
  });
});

describe('isBitbucketCallback', () => {
  it('accepts the callback host Bitbucket really sends', () => {
    expect(isBitbucketCallback(CALLBACK)).toBe(true);
  });

  it('refuses plain http', () => {
    expect(isBitbucketCallback(CALLBACK.replace('https:', 'http:'))).toBe(false);
  });
});

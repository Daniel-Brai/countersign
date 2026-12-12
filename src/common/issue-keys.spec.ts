import { describe, expect, it } from 'vitest';

import { issueKeysIn } from './issue-keys';

describe('issueKeysIn', () => {
  it('finds keys inside a commit message', () => {
    expect(issueKeysIn('INC-118: fail over checkout (see OPS-7)')).toStrictEqual(['INC-118', 'OPS-7']);
  });

  it('finds keys inside a branch name', () => {
    expect(issueKeysIn('feature/INC-118-replica')).toStrictEqual(['INC-118']);
  });

  it('ignores lowercase, bare numbers and versions', () => {
    expect(issueKeysIn('inc-118 v2-3 2024-12 A-1 -12')).toStrictEqual([]);
  });

  it('returns each key once', () => {
    expect(issueKeysIn('INC-118 INC-118')).toStrictEqual(['INC-118']);
  });
});

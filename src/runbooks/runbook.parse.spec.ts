import { describe, expect, it } from 'vitest';

import type { AdfNode } from './runbook.parse';
import { stepsOf } from './runbook.parse';

const text = (value: string): AdfNode => ({ type: 'text', text: value });

const risky: AdfNode = { type: 'status', attrs: { text: 'RISKY' } };

const item = (...content: ReadonlyArray<AdfNode>): AdfNode => ({
  type: 'listItem',
  content: [{ type: 'paragraph', content }],
});

const page = (...content: ReadonlyArray<AdfNode>): AdfNode => ({ type: 'doc', content });

describe('stepsOf', () => {
  it('reads the first numbered list and marks items with a Risky lozenge', () => {
    const doc = page(
      { type: 'paragraph', content: [text('Use this when checkout errors climb.')] },
      {
        type: 'orderedList',
        content: [
          item(text('Check the error rate on the dashboard')),
          item(risky, text(' Fail over to the replica')),
        ],
      },
      { type: 'orderedList', content: [item(text('Not a step'))] },
    );

    expect(stepsOf(doc)).toStrictEqual([
      { number: 1, text: 'Check the error rate on the dashboard', risky: false },
      { number: 2, text: 'Fail over to the replica', risky: true },
    ]);
  });

  it('keeps nested lists out of the step text', () => {
    const doc = page({
      type: 'orderedList',
      content: [
        {
          type: 'listItem',
          content: [
            { type: 'paragraph', content: [text('Drain the old pool')] },
            { type: 'bulletList', content: [item(text('wait for zero connections'))] },
          ],
        },
      ],
    });

    expect(stepsOf(doc)).toStrictEqual([{ number: 1, text: 'Drain the old pool', risky: false }]);
  });

  it('finds no steps on a page without a numbered list', () => {
    expect(stepsOf(page({ type: 'paragraph', content: [text('Call Ana')] }))).toStrictEqual([]);
  });
});

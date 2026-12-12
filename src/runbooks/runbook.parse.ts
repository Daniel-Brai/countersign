import { Schema } from 'effect';

import { MAX_RUNBOOK_STEPS, STEP_TEXT_MAX_LENGTH } from '../config';
import type { RunbookStep } from './runbook';

export type AdfNode = {
  readonly type: string;
  readonly text?: string | undefined;
  readonly attrs?: { readonly text?: string | undefined } | undefined;
  readonly content?: ReadonlyArray<AdfNode> | undefined;
};

export const AdfNode: Schema.Codec<AdfNode> = Schema.Struct({
  type: Schema.String,
  text: Schema.optional(Schema.String),
  attrs: Schema.optional(
    Schema.Struct({
      text: Schema.optional(Schema.String),
    }),
  ),
  content: Schema.optional(Schema.Array(Schema.suspend((): Schema.Codec<AdfNode> => AdfNode))),
});

const RISKY_LABEL = 'risky';

const children = (node: AdfNode): ReadonlyArray<AdfNode> => node.content ?? [];

const isRiskyLozenge = (node: AdfNode): boolean =>
  node.type === 'status' && (node.attrs?.text ?? '').trim().toLowerCase() === RISKY_LABEL;

const firstOrderedList = (node: AdfNode): AdfNode | null => {
  if (node.type === 'orderedList') {
    return node;
  }

  for (const child of children(node)) {
    const found = firstOrderedList(child);

    if (found !== null) {
      return found;
    }
  }

  return null;
};

const plainText = (node: AdfNode): string => {
  if (node.type === 'text') {
    return node.text ?? '';
  }

  if (node.type === 'orderedList' || node.type === 'bulletList' || isRiskyLozenge(node)) {
    return '';
  }

  return children(node).map(plainText).join(node.type === 'listItem' ? ' ' : '');
};

const hasRiskyLozenge = (node: AdfNode): boolean => isRiskyLozenge(node) || children(node).some(hasRiskyLozenge);

const squash = (text: string): string => text.replaceAll('\n', ' ').replaceAll('\t', ' ').split(' ').filter((word) => word.length > 0).join(' ');

export const stepsOf = (doc: AdfNode): ReadonlyArray<RunbookStep> => {
  const list = firstOrderedList(doc);

  if (list === null) {
    return [];
  }

  return children(list)
    .filter((item) => item.type === 'listItem')
    .slice(0, MAX_RUNBOOK_STEPS)
    .map((item, index) => ({
      number: index + 1,
      text: squash(plainText(item)).slice(0, STEP_TEXT_MAX_LENGTH),
      risky: hasRiskyLozenge(item),
    }))
    .filter((step) => step.text.length > 0);
};

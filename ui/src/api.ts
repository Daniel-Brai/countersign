import { invoke } from '@forge/bridge';
import { Schema } from 'effect';

import { BoardView, Reply } from '../../src/shared/view';
import type { DecideInput } from '../../src/shared/view';

const BoardReply = Schema.decodeUnknownSync(Reply(BoardView));

export type Loaded =
  | { readonly ok: true; readonly board: BoardView }
  | { readonly ok: false; readonly message: string };

const read = (raw: unknown): Loaded => {
  const reply = BoardReply(raw);

  if (reply.ok) {
    return { ok: true, board: reply.value };
  }

  return { ok: false, message: reply.message };
};

const OFFLINE = 'Countersign could not load. Refresh the page to try again.';

export const loadBoard = (): Promise<Loaded> =>
  invoke('board').then(read, () => ({ ok: false, message: OFFLINE }));

export const sendDecision = (input: DecideInput): Promise<Loaded> =>
  invoke('decide', input).then(read, () => ({ ok: false, message: OFFLINE }));

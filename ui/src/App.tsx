import { useCallback, useEffect, useState } from 'react';

import type { BoardView, DecideInput } from '../../src/shared/view';
import { loadBoard, sendDecision } from './api';
import { ApprovalCard } from './ApprovalCard';
import { HistoryRow } from './HistoryRow';
import { peopleById } from './people';

const REFRESH_MS = 15_000;

type State =
  | { readonly kind: 'loading' }
  | { readonly kind: 'failed'; readonly message: string }
  | { readonly kind: 'ready'; readonly board: BoardView };

const useNow = (): number => {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    const timer = window.setInterval(() => {
      setNow(Date.now());
    }, 30_000);

    return () => {
      window.clearInterval(timer);
    };
  }, []);

  return now;
};

export const App = () => {
  const [state, setState] = useState<State>({ kind: 'loading' });
  const [notice, setNotice] = useState<string | null>(null);
  const now = useNow();

  const refresh = useCallback(async () => {
    const loaded = await loadBoard();

    if (loaded.ok) {
      setState({ kind: 'ready', board: loaded.board });
      return;
    }

    setState((current) => (current.kind === 'ready' ? current : { kind: 'failed', message: loaded.message }));
  }, []);

  useEffect(() => {
    void refresh();

    const timer = window.setInterval(() => {
      void refresh();
    }, REFRESH_MS);

    return () => {
      window.clearInterval(timer);
    };
  }, [refresh]);

  const decide = useCallback(async (input: DecideInput) => {
    setNotice(null);

    const loaded = await sendDecision(input);

    if (loaded.ok) {
      setState({ kind: 'ready', board: loaded.board });
      return true;
    }

    setNotice(loaded.message);
    void refresh();

    return false;
  }, [refresh]);

  if (state.kind === 'loading') {
    return <div className="shell" aria-busy="true"><div className="skeleton" /><div className="skeleton short" /></div>;
  }

  if (state.kind === 'failed') {
    return <div className="shell"><p className="lede"><strong>Something went wrong.</strong> <span>{state.message}</span></p></div>;
  }

  const { board } = state;
  const people = peopleById(board.people);
  const waiting = board.approvals.filter((approval) => approval.status === 'pending');
  const decided = board.approvals.filter((approval) => approval.status !== 'pending');

  return (
    <div className="shell">
      <Lede waiting={waiting.length} />

      {notice !== null && <p className="notice" role="alert">{notice}</p>}

      {waiting.length > 0 && (
        <ul className="cards">
          {waiting.map((approval) => (
            <li key={approval.id}>
              <ApprovalCard approval={approval} people={people} viewerId={board.viewerId} now={now} onDecide={decide} />
            </li>
          ))}
        </ul>
      )}

      {decided.length > 0 && (
        <section className="history" aria-label="Decided">
          <h2 className="micro">Decided</h2>
          <ul>
            {decided.map((approval) => (
              <li key={approval.id}>
                <HistoryRow approval={approval} people={people} viewerId={board.viewerId} now={now} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
};

const Lede = ({ waiting }: { readonly waiting: number }) => {
  if (waiting === 0) {
    return (
      <p className="lede">
        <strong>Nothing to countersign.</strong>{' '}
        <span>When an agent or a teammate asks for something risky here, it waits on this panel until someone else signs.</span>
      </p>
    );
  }

  return (
    <p className="lede">
      <strong>{waiting === 1 ? 'One request is waiting.' : `${waiting} requests are waiting.`}</strong>{' '}
      <span>Nothing runs until someone other than the asker countersigns.</span>
    </p>
  );
};

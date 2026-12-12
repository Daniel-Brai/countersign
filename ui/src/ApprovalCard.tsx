import { useState } from 'react';

import type { ApprovalView, DecideInput } from '../../src/shared/view';
import { Avatar } from './Avatar';
import { Checks } from './Checks';
import { KIND_LABEL, SOURCE_LABEL, STATUS_LABEL } from './labels';
import type { People } from './people';
import { askerOf } from './people';
import { ago, left } from './time';

type Props = {
  readonly approval: ApprovalView;
  readonly people: People;
  readonly viewerId: string;
  readonly now: number;
  readonly onDecide: (input: DecideInput) => Promise<boolean>;
};

const REASON_LIMIT = 500;

export const ApprovalCard = ({ approval, people, viewerId, now, onDecide }: Props) => {
  const [mode, setMode] = useState<'idle' | 'denying' | 'signing' | 'turning-down'>('idle');
  const [reason, setReason] = useState('');
  const asker = approval.requesterId === null ? null : (people.get(approval.requesterId) ?? null);
  const askerName = askerOf(people, approval, viewerId);
  const canApprove = approval.canDecide && approval.blockedBy === null;

  const submit = async (input: DecideInput) => {
    setMode(input.verdict === 'approved' ? 'signing' : 'turning-down');

    const done = await onDecide(input);

    if (!done && input.verdict === 'denied') {
      setMode('denying');
      return;
    }

    setMode('idle');
  };

  return (
    <article className="card" aria-label={approval.title}>
      <header className="card-top">
        <span className={`pill ${approval.status}`}>
          <span className="dot" aria-hidden="true" />
          {STATUS_LABEL[approval.status]}
        </span>
        <span className="micro">{KIND_LABEL[approval.kind]}</span>
        <span className="when">{left(approval.expiresAt, now)}</span>
      </header>

      <h3 className="title">{approval.title}</h3>
      <p className="summary">{approval.summary}</p>

      <p className="asker">
        <Avatar person={asker} fallback={askerName} />
        <span>
          <strong>{askerName}</strong> asked {ago(approval.createdAt, now)}
          {approval.agent === null ? ` ${SOURCE_LABEL[approval.source]}` : <> through <strong>{approval.agent}</strong></>}
        </span>
      </p>

      {approval.details.length > 0 && (
        <dl className="details">
          {approval.details.map((detail) => (
            <div key={detail.label}>
              <dt className="micro">{detail.label}</dt>
              <dd>{detail.value}</dd>
            </div>
          ))}
        </dl>
      )}

      <Checks checks={approval.checks} />

      {approval.blockedBy !== null && <p className="blocked">{approval.blockedBy}</p>}

      {approval.canDecide && (mode === 'idle' || mode === 'signing') && (
        <div className="actions">
          <button
            type="button"
            className="primary"
            disabled={!canApprove || mode === 'signing'}
            onClick={() => {
              void submit({ approvalId: approval.id, verdict: 'approved', reason: null });
            }}
          >
            {mode === 'signing' ? 'Signing…' : 'Countersign'}
          </button>
          <button type="button" className="quiet" disabled={mode === 'signing'} onClick={() => {
            setMode('denying');
          }}>
            Turn down
          </button>
        </div>
      )}

      {(mode === 'denying' || mode === 'turning-down') && (
        <form
          className="deny"
          onSubmit={(event) => {
            event.preventDefault();
            void submit({ approvalId: approval.id, verdict: 'denied', reason: reason.trim() });
          }}
        >
          <label className="micro" htmlFor={`reason-${approval.id}`}>What should change first</label>
          <textarea
            id={`reason-${approval.id}`}
            readOnly={mode === 'turning-down'}
            value={reason}
            maxLength={REASON_LIMIT}
            rows={3}
            autoFocus
            placeholder="The step still names the old database."
            onChange={(event) => {
              setReason(event.target.value);
            }}
          />
          <div className="actions">
            <button type="submit" className="danger" disabled={reason.trim().length === 0 || mode === 'turning-down'}>
              {mode === 'turning-down' ? 'Turning down…' : 'Turn down'}
            </button>
            <button type="button" className="quiet" disabled={mode === 'turning-down'} onClick={() => {
              setMode('idle');
            }}>Cancel</button>
          </div>
        </form>
      )}
    </article>
  );
};

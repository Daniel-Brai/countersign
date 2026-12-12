import type { ApprovalView } from '../../src/shared/view';
import { STATUS_LABEL } from './labels';
import type { People } from './people';
import { deciderOf } from './people';
import { ago } from './time';

type Props = {
  readonly approval: ApprovalView;
  readonly people: People;
  readonly viewerId: string;
  readonly now: number;
};

const outcome = ({ approval, people, viewerId }: Props): string => {
  const decision = approval.decision;

  if (approval.withdrawal?.reason === 'merged') {
    return 'Merged in Bitbucket before anyone countersigned.';
  }

  if (approval.withdrawal?.reason === 'declined') {
    return 'Declined in Bitbucket, so there was nothing to countersign.';
  }

  if (decision === null) {
    return 'No one decided in time.';
  }

  const who = deciderOf(people, decision, viewerId);

  if (decision.verdict === 'denied') {
    return `${who} turned it down: “${decision.reason ?? ''}”`;
  }

  if (approval.release?.outcome === 'failed') {
    return `${who} countersigned. Bitbucket didn't take the release, so retry the check on the deploy.`;
  }

  return `${who} countersigned.`;
};

export const HistoryRow = (props: Props) => (
  <div className="row">
    <span className={`pill ${props.approval.status}`}>
      <span className="dot" aria-hidden="true" />
      {STATUS_LABEL[props.approval.status]}
    </span>
    <span className="row-text">
      <span className="row-title">{props.approval.title}</span>
      <span className="row-detail">{outcome(props)}</span>
    </span>
    <span className="when">{ago(props.approval.decision?.at ?? props.approval.createdAt, props.now)}</span>
  </div>
);

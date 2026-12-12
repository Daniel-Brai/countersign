import type { ApprovalView } from '../../src/shared/view';

type Check = ApprovalView['checks'][number];

const GLYPH: Record<Check['outcome'], string> = {
  pass: '✓',
  warn: '!',
  fail: '×',
};

export const Checks = ({ checks }: { readonly checks: ReadonlyArray<Check> }) => {
  if (checks.length === 0) {
    return null;
  }

  return (
    <ul className="checks" aria-label="Checks">
      {checks.map((check) => (
        <li key={check.id} className={`check ${check.outcome}`}>
          <span className="glyph" aria-hidden="true">{GLYPH[check.outcome]}</span>
          <span className="check-text">
            <span className="check-label">{check.label}</span>
            {check.detail !== null && <span className="check-detail">{check.detail}</span>}
          </span>
        </li>
      ))}
    </ul>
  );
};

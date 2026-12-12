import type { Check, JiraTransitionTarget } from './approval';

export type JiraFacts = {
  readonly target: JiraTransitionTarget;
  readonly requesterId: string | null;
  readonly approverId: string;
  readonly canTransition: boolean;
  readonly currentStatusId: string;
  readonly currentStatusName: string;
};

export type DeployFacts = {
  readonly branch: string | null;
  readonly mainBranch: string | null;
  readonly linkedIssueKeys: ReadonlyArray<string>;
};

export const twoPeople = (requesterId: string | null, approverId: string): Check => {
  if (requesterId === null) {
    return {
      id: 'two-people',
      label: 'Not your own request',
      outcome: 'warn',
      detail: 'We could not tell who started this, so check it was not you.',
    };
  }

  if (requesterId === approverId) {
    return {
      id: 'two-people',
      label: 'Not your own request',
      outcome: 'fail',
      detail: 'You asked for this, so a teammate has to countersign it.',
    };
  }

  return {
    id: 'two-people',
    label: 'Not your own request',
    outcome: 'pass',
    detail: null,
  };
};

const canMove = (facts: JiraFacts): Check => {
  if (!facts.canTransition) {
    return {
      id: 'permission',
      label: 'You can move this work item',
      outcome: 'fail',
      detail: `Your Jira permissions don't let you move ${facts.target.issueKey}.`,
    };
  }

  return {
    id: 'permission',
    label: 'You can move this work item',
    outcome: 'pass',
    detail: null,
  };
};

const stillCurrent = (facts: JiraFacts): Check => {
  if (facts.currentStatusId !== facts.target.fromStatusId) {
    return {
      id: 'still-current',
      label: 'Nothing changed since the request',
      outcome: 'fail',
      detail: `It was in ${facts.target.fromStatusName} when asked and is now in ${facts.currentStatusName}.`,
    };
  }

  return {
    id: 'still-current',
    label: 'Nothing changed since the request',
    outcome: 'pass',
    detail: null,
  };
};

export const jiraChecks = (facts: JiraFacts): ReadonlyArray<Check> => [
  twoPeople(facts.requesterId, facts.approverId),
  canMove(facts),
  stillCurrent(facts),
];

const fromMainBranch = (facts: DeployFacts): Check => {
  if (facts.branch === null || facts.mainBranch === null) {
    return {
      id: 'main-branch',
      label: 'Built from the main branch',
      outcome: 'warn',
      detail: 'This pipeline did not run on a branch, so check which commit it ships.',
    };
  }

  if (facts.branch !== facts.mainBranch) {
    return {
      id: 'main-branch',
      label: 'Built from the main branch',
      outcome: 'warn',
      detail: `Built from ${facts.branch}, not ${facts.mainBranch}.`,
    };
  }

  return {
    id: 'main-branch',
    label: 'Built from the main branch',
    outcome: 'pass',
    detail: null,
  };
};

const linkedWork = (facts: DeployFacts): Check => {
  const [first] = facts.linkedIssueKeys;

  if (first === undefined) {
    return {
      id: 'linked-work',
      label: 'Linked to a work item',
      outcome: 'warn',
      detail: 'No Jira key in the commit message or branch name.',
    };
  }

  return {
    id: 'linked-work',
    label: 'Linked to a work item',
    outcome: 'pass',
    detail: facts.linkedIssueKeys.join(', '),
  };
};

export const deployChecks = (facts: DeployFacts): ReadonlyArray<Check> => [
  fromMainBranch(facts),
  linkedWork(facts),
];

export const withViewer = (stored: ReadonlyArray<Check>, requesterId: string | null, viewerId: string): ReadonlyArray<Check> => [
  twoPeople(requesterId, viewerId),
  ...stored.filter((check) => check.id !== 'two-people'),
];

export type RunbookFacts = {
  readonly requesterId: string | null;
  readonly approverId: string;
  readonly pinnedVersion: number;
  readonly currentVersion: number;
  readonly unfinishedBefore: ReadonlyArray<number>;
};

const pageUnchanged = (facts: RunbookFacts): Check => {
  if (facts.currentVersion !== facts.pinnedVersion) {
    return {
      id: 'page-unchanged',
      label: 'Runbook unchanged since the run started',
      outcome: 'fail',
      detail: `The page went from v${facts.pinnedVersion} to v${facts.currentVersion} mid-run. Check the step still says the same thing, then start a new run.`,
    };
  }

  return {
    id: 'page-unchanged',
    label: 'Runbook unchanged since the run started',
    outcome: 'pass',
    detail: `Still v${facts.pinnedVersion}.`,
  };
};

const earlierStepsDone = (facts: RunbookFacts): Check => {
  if (facts.unfinishedBefore.length > 0) {
    return {
      id: 'earlier-steps',
      label: 'Earlier steps are done',
      outcome: 'fail',
      detail: `Step ${facts.unfinishedBefore.join(', ')} isn't marked done yet.`,
    };
  }

  return {
    id: 'earlier-steps',
    label: 'Earlier steps are done',
    outcome: 'pass',
    detail: null,
  };
};

export const runbookChecks = (facts: RunbookFacts): ReadonlyArray<Check> => [
  twoPeople(facts.requesterId, facts.approverId),
  pageUnchanged(facts),
  earlierStepsDone(facts),
];

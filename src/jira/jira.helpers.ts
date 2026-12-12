import type { Approval, ApprovalStatus, JiraTransitionTarget } from '../approvals/approval';
import { effectiveStatus } from '../approvals/approval.machine';
import type { JiraTransition } from './jira.api';
import type { JiraTarget } from './jira.audit';
import { deciderName } from '../shared/names';

export const jiraGateKey = (issueKey: string, toStatusId: string): string => `jira:${issueKey}:${toStatusId}`;

const sameName = (left: string, right: string): boolean => left.trim().toLowerCase() === right.trim().toLowerCase();

export const findTransition = (transitions: ReadonlyArray<JiraTransition>, moveTo: string): JiraTransition | null =>
  transitions.find((transition) => sameName(transition.toStatusName, moveTo) || sameName(transition.name, moveTo)) ?? null;

export const noSuchMove = (issueKey: string, moveTo: string, transitions: ReadonlyArray<JiraTransition>): string => {
  const options = [...new Set(transitions.map((transition) => transition.toStatusName))];

  if (options.length === 0) {
    return `${issueKey} can't move anywhere right now, or you can't see its moves.`;
  }

  return `${issueKey} can't move to "${moveTo}". It can move to ${options.join(', ')}.`;
};

export const jiraTarget = (issueKey: string, from: { id: string; name: string }, transition: JiraTransition): JiraTransitionTarget => ({
  _tag: 'JiraTransition',
  issueKey,
  fromStatusId: from.id,
  fromStatusName: from.name,
  toStatusId: transition.toStatusId,
  toStatusName: transition.toStatusName,
});

const approvedStep = (target: JiraTarget): string => {
  if (target._tag === 'RunbookStep') {
    return `Countersigned. Run step ${target.stepNumber} now, then record it with record-runbook-step.`;
  }

  return `Countersigned. ${target.issueKey} can now move to ${target.toStatusName} once.`;
};

const usedStep = (target: JiraTarget): string => {
  if (target._tag === 'RunbookStep') {
    return `Step ${target.stepNumber} was already run and recorded.`;
  }

  return `Already used to move ${target.issueKey} to ${target.toStatusName}.`;
};

const nextSteps: Record<ApprovalStatus, (target: JiraTarget) => string> = {
  pending: (target) => `Waiting for a teammate to countersign it in the Countersign panel on ${target.issueKey}. Nothing happens until then.`,
  approved: approvedStep,
  denied: () => 'This was turned down. Read the reason before asking again.',
  expired: () => 'This request expired without a decision. Ask again if it is still needed.',
  used: usedStep,
  withdrawn: () => 'This request was closed because the change went ahead or away without Countersign.',
};

export const nextStep = (approval: Approval, target: JiraTarget, now: number): string => {
  const decision = approval.decision;

  if (decision?.verdict === 'denied') {
    return `${deciderName(decision, null)} turned this down: "${decision.reason ?? 'no reason given'}". Fix that before asking again.`;
  }

  return nextSteps[effectiveStatus(approval, now)](target);
};

export const blockedMessage = (target: JiraTransitionTarget, previous: Approval | null): string => {
  const ask = `Moving ${target.issueKey} to ${target.toStatusName} needs a countersign. We've asked for one in the Countersign panel; try again once a teammate approves.`;

  if (previous?.decision?.verdict === 'denied') {
    return `${deciderName(previous.decision, null)} turned down the last request: "${previous.decision.reason ?? 'no reason given'}". ${ask}`;
  }

  return ask;
};

export const waitingMessage = (target: JiraTransitionTarget): string =>
  `Moving ${target.issueKey} to ${target.toStatusName} is waiting for a countersign in the Countersign panel.`;

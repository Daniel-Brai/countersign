import { Duration } from 'effect';

export const REQUEST_LIFETIME = Duration.hours(24);

export const CALL_TIMEOUT = Duration.seconds(8);

export const CALL_RETRIES = 2;

export const CHECK_BUDGET = Duration.seconds(20);

export const SUMMARY_MAX_LENGTH = 280;

export const REASON_MAX_LENGTH = 500;

export const AGENT_NAME_MAX_LENGTH = 60;

export const LIST_LIMIT = 20;

export const MAX_CALLBACKS = 10;

export const AUDIT_PROPERTY_KEY = 'countersign';

export const AUDIT_PROPERTY_LIMIT = 20;

export const MAX_RUNBOOK_STEPS = 40;

export const STEP_TEXT_MAX_LENGTH = 280;

export const RUNBOOK_LABEL = 'countersign-runbook';

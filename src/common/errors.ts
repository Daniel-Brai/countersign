import { Data } from 'effect';

export type CallKind = 'retry' | 'throttle' | 'auth' | 'permanent' | 'unknown';

export type Service = 'jira' | 'confluence' | 'bitbucket';

export class CallFailed extends Data.TaggedError('CallFailed')<{
  readonly service: Service;
  readonly operation: string;
  readonly kind: CallKind;
  readonly status: number | null;
}> {}

export class StoreFailed extends Data.TaggedError('StoreFailed')<{
  readonly operation: string;
  readonly detail: string;
}> {}

export class VersionConflict extends Data.TaggedError('VersionConflict')<{
  readonly entity: string;
  readonly id: string;
}> {}

export class NotFound extends Data.TaggedError('NotFound')<{
  readonly what: string;
  readonly id: string;
}> {}

export class BadInput extends Data.TaggedError('BadInput')<{
  readonly where: string;
  readonly message: string;
}> {}

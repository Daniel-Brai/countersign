import { Layer } from 'effect';

import { versionedEntity } from '../common/entity';
import { Run } from './runbook';
import { RunStore } from './run.store';

export const RUN_ENTITY = 'runs';

const entity = versionedEntity<Run>({
  name: RUN_ENTITY,
  schema: Run,
  attributes: (run) => ({
    issueKey: run.issueKey,
    createdAt: run.createdAt,
  }),
});

export const RunStoreLive = Layer.succeed(RunStore, {
  get: entity.get,
  listByIssue: (issueKey, limit) => entity.newest('by-issue', issueKey, limit),
  create: entity.create,
  replace: entity.replace,
});

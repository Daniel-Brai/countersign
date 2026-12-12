import { Filter, FilterConditions, kvs, Sort } from '@forge/kvs';
import { Effect, Schema } from 'effect';

import { StoreFailed, VersionConflict } from './errors';

export type CreateOutcome = 'created' | 'exists';

type Versioned = {
  readonly id: string;
  readonly version: number;
};

type Row = {
  readonly version: number;
  readonly record: string;
  readonly [attribute: string]: unknown;
};

export type EntitySpec<A extends Versioned> = {
  readonly name: string;
  readonly schema: Schema.Codec<A, unknown>;
  readonly attributes: (value: A) => Readonly<Record<string, string | number>>;
};

const failed = (entity: string, operation: string) => (cause: unknown): StoreFailed =>
  new StoreFailed({
    operation: `${entity}.${operation}`,
    detail: cause instanceof Error ? cause.message : 'unknown storage error',
  });

export const versionedEntity = <A extends Versioned>(spec: EntitySpec<A>) => {
  const table = kvs.entity<Row>(spec.name);
  // Storage refuses null anywhere in a value, and records carry nulls until they are decided
  const stored = Schema.fromJsonString(spec.schema);

  const toRow = (value: A): Row => ({
    ...spec.attributes(value),
    version: value.version,
    record: Schema.encodeSync(stored)(value),
  });

  const fromRow = (operation: string, row: Row): Effect.Effect<A, StoreFailed> =>
    Schema.decodeUnknownEffect(stored)(row.record).pipe(Effect.mapError(failed(spec.name, operation)));

  const get = (id: string): Effect.Effect<A | null, StoreFailed> =>
    Effect.tryPromise({
      try: () => table.get(id),
      catch: failed(spec.name, 'get'),
    }).pipe(
      Effect.flatMap((row) => {
        if (row === undefined) {
          return Effect.succeed(null);
        }

        return fromRow('get', row);
      }),
    );

  const newest = (index: string, partition: string, limit: number): Effect.Effect<ReadonlyArray<A>, StoreFailed> =>
    Effect.tryPromise({
      try: () => table.query().index(index, { partition: [partition] }).sort(Sort.DESC).limit(limit).getMany(),
      catch: failed(spec.name, index),
    }).pipe(Effect.flatMap((page) => Effect.forEach(page.results, (result) => fromRow(index, result.value))));

  // A rejected conditional write and a storage outage throw alike, so the record is read back
  // to tell which one happened
  const create = (value: A): Effect.Effect<CreateOutcome, StoreFailed> =>
    Effect.tryPromise({
      try: () =>
        kvs
          .transact()
          .set(value.id, toRow(value), { entityName: spec.name, conditions: new Filter<Row>().and('version', FilterConditions.notExists()) })
          .execute(),
      catch: failed(spec.name, 'create'),
    }).pipe(
      Effect.as<CreateOutcome>('created'),
      Effect.catchTag('StoreFailed', (error) =>
        get(value.id).pipe(
          Effect.flatMap((existing) => {
            if (existing === null) {
              return Effect.fail(error);
            }

            return Effect.succeed<CreateOutcome>('exists');
          }),
        ),
      ),
    );

  const replace = (next: A, expectedVersion: number): Effect.Effect<void, StoreFailed | VersionConflict> =>
    Effect.tryPromise({
      try: () =>
        kvs
          .transact()
          .set(next.id, toRow(next), { entityName: spec.name, conditions: new Filter<Row>().and('version', FilterConditions.equalTo(expectedVersion)) })
          .execute(),
      catch: failed(spec.name, 'replace'),
    }).pipe(
      Effect.asVoid,
      Effect.catchTag('StoreFailed', (error) =>
        get(next.id).pipe(
          Effect.flatMap((current): Effect.Effect<never, StoreFailed | VersionConflict> => {
            if (current !== null && current.version !== expectedVersion) {
              return Effect.fail(new VersionConflict({ entity: spec.name, id: next.id }));
            }

            return Effect.fail(error);
          }),
        ),
      ),
    );

  return { get, newest, create, replace };
};

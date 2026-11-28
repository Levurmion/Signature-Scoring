import { NodeFileSystem, NodePath, NodeRuntime } from '@effect/platform-node';
import { Array as Arr, Config, Console, Effect, Layer, Schema } from 'effect';

import { manifestFile, readLatestManifest, type UploadedImage } from '../lib/manifest';
import {
  isTransientStatus,
  retryTransient,
  SupabaseAdmin,
  SupabaseAdminLive,
} from '../lib/supabase';

const BATCH_SIZE = 500;

class DbError extends Schema.TaggedError<DbError>()('DbError', {
  message: Schema.String,
  retryable: Schema.Boolean,
}) {}

class DocumentNotFound extends Schema.TaggedError<DocumentNotFound>()('DocumentNotFound', {
  message: Schema.String,
}) {}

class NoManifest extends Schema.TaggedError<NoManifest>()('NoManifest', {
  message: Schema.String,
}) {}

const PopulateConfig = Config.all({
  documentId: Config.Int('SIGNATURES_DOCUMENT_ID').pipe(Config.withDefault(1)),
});

type SignatureRow = {
  readonly id: string;
  readonly image_url: string;
  readonly document_id: number;
};

const toSignatureRow =
  (documentId: number) =>
  (image: UploadedImage): SignatureRow => ({
    id: image.path,
    image_url: image.url,
    document_id: documentId,
  });

const runQuery = <A>(
  label: string,
  query: () => PromiseLike<{
    readonly data: A;
    readonly error: { readonly message: string } | null;
    readonly status: number;
  }>,
) =>
  Effect.tryPromise({
    try: () => Promise.resolve(query()),
    catch: (cause) => new DbError({ message: `${label}: ${String(cause)}`, retryable: true }),
  }).pipe(
    Effect.flatMap(({ data, error, status }) =>
      error
        ? Effect.fail(
            new DbError({
              message: `${label}: ${error.message}`,
              retryable: isTransientStatus(status),
            }),
          )
        : Effect.succeed(data),
    ),
    Effect.tapError((error) => Effect.logWarning(`Attempt failed: ${error.message}`)),
    Effect.retry(retryTransient),
  );

const ensureDocumentExists = (documentId: number) =>
  Effect.gen(function* () {
    const { client } = yield* SupabaseAdmin;
    const document = yield* runQuery(`Look up document ${documentId}`, () =>
      client.from('documents').select('id').eq('id', documentId).maybeSingle(),
    );
    return yield* document === null
      ? Effect.fail(
          new DocumentNotFound({
            message: `public.documents has no row with id ${documentId}; create it or set SIGNATURES_DOCUMENT_ID`,
          }),
        )
      : Effect.void;
  });

const upsertSignatures = (rows: readonly SignatureRow[]) =>
  Effect.gen(function* () {
    const { client } = yield* SupabaseAdmin;
    return yield* Effect.forEach(Arr.chunksOf(rows, BATCH_SIZE), (batch, i) =>
      runQuery(`Upsert batch ${i + 1}`, () =>
        client.from('signatures').upsert([...batch], { onConflict: 'id' }),
      ),
    );
  });

const program = Effect.gen(function* () {
  const { documentId } = yield* PopulateConfig;
  const manifest = yield* readLatestManifest.pipe(
    Effect.filterOrFail(
      (latest) => latest.version > 0,
      () =>
        new NoManifest({
          message: 'No urls/upload-url-<version>.json found; run upload-images first',
        }),
    ),
  );

  yield* Console.log(
    `Read ${manifest.images.length} images from ${manifestFile(manifest.version)}; linking them to document ${documentId}`,
  );
  yield* ensureDocumentExists(documentId);
  yield* upsertSignatures(manifest.images.map(toSignatureRow(documentId)));
  yield* Console.log(`Upserted ${manifest.images.length} rows into public.signatures`);
});

program.pipe(
  Effect.provide(Layer.mergeAll(NodeFileSystem.layer, NodePath.layer, SupabaseAdminLive)),
  NodeRuntime.runMain,
);

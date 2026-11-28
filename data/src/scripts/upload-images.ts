import { fileURLToPath } from 'node:url';

import { NodeFileSystem, NodePath, NodeRuntime } from '@effect/platform-node';
import { Config, Console, Effect, FileSystem, Layer, Path, Schema } from 'effect';

import {
  manifestFile,
  mergeImages,
  readLatestManifest,
  type UploadedImage,
  writeManifest,
} from '../lib/manifest';
import { IMAGES_DIR } from '../lib/paths';
import {
  isTransientStatus,
  retryTransient,
  SupabaseAdmin,
  SupabaseAdminLive,
} from '../lib/supabase';

const CONCURRENCY = 4;

class UploadError extends Schema.TaggedError<UploadError>()('UploadError', {
  file: Schema.String,
  message: Schema.String,
  retryable: Schema.Boolean,
}) {}

const StorageConfig = Config.all({
  bucket: Config.String('SUPABASE_STORAGE_BUCKET').pipe(Config.withDefault('signatures')),
  prefix: Config.String('SUPABASE_STORAGE_PREFIX').pipe(Config.withDefault('images')),
});

const uploadImage = (bucket: string, prefix: string, file: string, bytes: Uint8Array) =>
  Effect.gen(function* () {
    const { client } = yield* SupabaseAdmin;
    const objectPath = `${prefix}/${file}`;
    const storage = client.storage.from(bucket);

    return yield* Effect.tryPromise({
      try: () =>
        storage.upload(objectPath, bytes, {
          contentType: 'image/png',
          upsert: true,
        }),
      catch: (cause) => new UploadError({ file, message: String(cause), retryable: true }),
    }).pipe(
      Effect.flatMap(({ error }) =>
        error
          ? Effect.fail(
              new UploadError({
                file,
                message: error.message,
                retryable: isTransientStatus(error.status),
              }),
            )
          : Effect.succeed<UploadedImage>({
              file,
              path: objectPath,
              url: storage.getPublicUrl(objectPath).data.publicUrl,
            }),
      ),
      Effect.tapError((error) =>
        Effect.logWarning(`Upload attempt failed for ${file}: ${error.message}`),
      ),
      Effect.retry(retryTransient),
    );
  });

const program = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const config = yield* StorageConfig;

  const imagesDir = fileURLToPath(IMAGES_DIR);
  const previous = yield* readLatestManifest;
  const alreadyUploaded = new Set(previous.images.map((image) => image.path));

  const files = (yield* fs.readDirectory(imagesDir)).filter((f) => f.endsWith('.png')).toSorted();
  const pending = files.filter((file) => !alreadyUploaded.has(`${config.prefix}/${file}`));
  yield* Console.log(
    previous.version === 0
      ? `No previous manifest found; uploading all ${files.length} images`
      : `Read ${manifestFile(previous.version)}; skipping ${files.length - pending.length} already uploaded, uploading ${pending.length}`,
  );

  const [uploaded, failed] = yield* Effect.partition(
    pending,
    (file) =>
      fs.readFile(path.join(imagesDir, file)).pipe(
        Effect.mapError(
          (error) => new UploadError({ file, message: error.message, retryable: false }),
        ),
        Effect.flatMap((bytes) => uploadImage(config.bucket, config.prefix, file, bytes)),
      ),
    { concurrency: CONCURRENCY },
  );

  yield* Console.log(`Uploaded ${uploaded.length}/${pending.length} images to ${config.bucket}`);

  if (uploaded.length > 0) {
    const merged = mergeImages(previous.images, uploaded);
    const manifestPath = yield* writeManifest(previous.version + 1, merged);
    yield* Console.log(`Wrote ${merged.length} URLs to ${manifestPath}`);
  } else {
    yield* Console.log('Nothing new uploaded; no new manifest version written');
  }

  return yield* failed.length === 0
    ? Effect.void
    : Effect.forEach(failed, (error) => Console.error(`${error.file}: ${error.message}`)).pipe(
        Effect.andThen(Effect.fail(`${failed.length} image(s) failed to upload`)),
      );
});

program.pipe(
  Effect.provide(Layer.mergeAll(NodeFileSystem.layer, NodePath.layer, SupabaseAdminLive)),
  NodeRuntime.runMain,
);

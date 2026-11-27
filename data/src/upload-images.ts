import { fileURLToPath } from 'node:url';

import { NodeFileSystem, NodePath, NodeRuntime } from '@effect/platform-node';
import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import {
  Config,
  Console,
  Effect,
  FileSystem,
  Layer,
  Path,
  Redacted,
  Schedule,
  Schema,
} from 'effect';

import { IMAGES_DIR } from './index';

const CONCURRENCY = 4;
const MAX_RETRIES = 5;
const MANIFEST_PATTERN = /^upload-url-(\d+)\.json$/;

class UploadError extends Schema.TaggedError<UploadError>()('UploadError', {
  file: Schema.String,
  message: Schema.String,
  retryable: Schema.Boolean,
}) {}

class ManifestError extends Schema.TaggedError<ManifestError>()('ManifestError', {
  file: Schema.String,
  message: Schema.String,
}) {}

const UploadedImage = Schema.Struct({
  file: Schema.String,
  path: Schema.String,
  url: Schema.String,
});
type UploadedImage = typeof UploadedImage.Type;

const Manifest = Schema.fromJsonString(Schema.Array(UploadedImage));

type VersionedManifest = {
  readonly version: number;
  readonly images: readonly UploadedImage[];
};

const UploadConfig = Config.all({
  url: Config.String('SUPABASE_URL'),
  serviceRoleKey: Config.Redacted('SUPABASE_SERVICE_ROLE_KEY'),
  bucket: Config.String('SUPABASE_STORAGE_BUCKET').pipe(Config.withDefault('signatures')),
  prefix: Config.String('SUPABASE_STORAGE_PREFIX').pipe(Config.withDefault('images')),
});

const isTransientStatus = (status: number | undefined): boolean =>
  status === undefined || status === 408 || status === 429 || status >= 500;

const retryPolicy = {
  schedule: Schedule.exponential('250 millis').pipe(Schedule.jittered),
  times: MAX_RETRIES,
  while: (error: UploadError) => error.retryable,
};

const uploadImage = (
  client: SupabaseClient,
  bucket: string,
  prefix: string,
  file: string,
  bytes: Uint8Array,
): Effect.Effect<UploadedImage, UploadError> => {
  const objectPath = `${prefix}/${file}`;
  const storage = client.storage.from(bucket);

  return Effect.tryPromise({
    try: () => storage.upload(objectPath, bytes, { contentType: 'image/png', upsert: true }),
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
        : Effect.succeed({
            file,
            path: objectPath,
            url: storage.getPublicUrl(objectPath).data.publicUrl,
          }),
    ),
    Effect.tapError((error) =>
      Effect.logWarning(`Upload attempt failed for ${file}: ${error.message}`),
    ),
    Effect.retry(retryPolicy),
  );
};

const manifestFile = (version: number): string => `upload-url-${version}.json`;

const manifestVersion = (name: string): readonly number[] => {
  const version = MANIFEST_PATTERN.exec(name)?.[1];
  return version === undefined ? [] : [Number(version)];
};

const readLatestManifest = (urlsDir: string) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const names = (yield* fs.exists(urlsDir)) ? yield* fs.readDirectory(urlsDir) : [];
    const version = Math.max(0, ...names.flatMap(manifestVersion));
    if (version === 0) {
      return { version, images: [] } satisfies VersionedManifest;
    }

    const file = manifestFile(version);
    const images = yield* fs.readFileString(path.join(urlsDir, file)).pipe(
      Effect.flatMap(Schema.decodeUnknownEffect(Manifest)),
      Effect.mapError((error) => new ManifestError({ file, message: error.message })),
    );
    return { version, images } satisfies VersionedManifest;
  });

const mergeImages = (
  previous: readonly UploadedImage[],
  uploaded: readonly UploadedImage[],
): readonly UploadedImage[] =>
  [...new Map([...previous, ...uploaded].map((image) => [image.path, image])).values()].toSorted(
    (a, b) => a.path.localeCompare(b.path),
  );

const program = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const config = yield* UploadConfig;
  const client = createClient(config.url, Redacted.value(config.serviceRoleKey), {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const imagesDir = fileURLToPath(IMAGES_DIR);
  const urlsDir = path.resolve(imagesDir, '..', 'urls');
  const previous = yield* readLatestManifest(urlsDir);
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
        Effect.flatMap((bytes) => uploadImage(client, config.bucket, config.prefix, file, bytes)),
      ),
    { concurrency: CONCURRENCY },
  );

  yield* Console.log(`Uploaded ${uploaded.length}/${pending.length} images to ${config.bucket}`);

  if (uploaded.length > 0) {
    const manifestPath = path.join(urlsDir, manifestFile(previous.version + 1));
    const merged = mergeImages(previous.images, uploaded);
    yield* fs.makeDirectory(urlsDir, { recursive: true });
    yield* fs.writeFileString(manifestPath, `${JSON.stringify(merged, null, 2)}\n`);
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
  Effect.provide(Layer.mergeAll(NodeFileSystem.layer, NodePath.layer)),
  NodeRuntime.runMain,
);

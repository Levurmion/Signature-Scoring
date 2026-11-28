import { fileURLToPath } from 'node:url';

import { Effect, FileSystem, Path, Schema } from 'effect';

import { URLS_DIR } from './paths';

const MANIFEST_PATTERN = /^upload-url-(\d+)\.json$/;

export class ManifestError extends Schema.TaggedError<ManifestError>()('ManifestError', {
  file: Schema.String,
  message: Schema.String,
}) {}

export const UploadedImage = Schema.Struct({
  file: Schema.String,
  path: Schema.String,
  url: Schema.String,
});
export type UploadedImage = typeof UploadedImage.Type;

const ManifestJson = Schema.fromJsonString(Schema.Array(UploadedImage));

export type VersionedManifest = {
  readonly version: number;
  readonly images: readonly UploadedImage[];
};

export const urlsDir = fileURLToPath(URLS_DIR);

export const manifestFile = (version: number): string => `upload-url-${version}.json`;

const manifestVersion = (name: string): readonly number[] => {
  const version = MANIFEST_PATTERN.exec(name)?.[1];
  return version === undefined ? [] : [Number(version)];
};

export const readLatestManifest = Effect.gen(function* () {
  const fs = yield* FileSystem.FileSystem;
  const path = yield* Path.Path;
  const names = (yield* fs.exists(urlsDir)) ? yield* fs.readDirectory(urlsDir) : [];
  const version = Math.max(0, ...names.flatMap(manifestVersion));
  if (version === 0) {
    return { version, images: [] } satisfies VersionedManifest;
  }

  const file = manifestFile(version);
  const images = yield* fs.readFileString(path.join(urlsDir, file)).pipe(
    Effect.flatMap(Schema.decodeUnknownEffect(ManifestJson)),
    Effect.mapError((error) => new ManifestError({ file, message: error.message })),
  );
  return { version, images } satisfies VersionedManifest;
});

export const writeManifest = (version: number, images: readonly UploadedImage[]) =>
  Effect.gen(function* () {
    const fs = yield* FileSystem.FileSystem;
    const path = yield* Path.Path;
    const manifestPath = path.join(urlsDir, manifestFile(version));
    yield* fs.makeDirectory(urlsDir, { recursive: true });
    yield* fs.writeFileString(manifestPath, `${JSON.stringify(images, null, 2)}\n`);
    return manifestPath;
  });

export const mergeImages = (
  previous: readonly UploadedImage[],
  uploaded: readonly UploadedImage[],
): readonly UploadedImage[] =>
  [...new Map([...previous, ...uploaded].map((image) => [image.path, image])).values()].toSorted(
    (a, b) => a.path.localeCompare(b.path),
  );

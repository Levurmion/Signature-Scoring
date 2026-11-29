import { Schema } from 'effect';

export const RatingQuestionSchema = Schema.TaggedStruct('Rating', {
  signature_id: Schema.String,
  rating: Schema.Literals([1, 2, 3, 4, 5, 6, 7]).pipe(Schema.NullishOr),
});

export const PairQuestionSchema = Schema.TaggedStruct('Pair', {
  signature_a_id: Schema.String,
  signature_b_id: Schema.String,
  choice: Schema.Boolean.pipe(Schema.NullishOr),
});

export const QuestionSchema = Schema.Union([RatingQuestionSchema, PairQuestionSchema]).pipe(
  Schema.toTaggedUnion('_tag'),
);

export const decodeQuestion = Schema.decodeUnknownEffect(QuestionSchema);

export type Question = typeof QuestionSchema.Type;

export const GetDatasetByIdResponse = Schema.Struct({
  datasetId: Schema.Number,
  total: Schema.Number,
  completed: Schema.Number,
  createdAt: Schema.Date,
  lastCompletedQuestionId: Schema.NullOr(Schema.Number),
});

export type GetDatasetByIdResponse = typeof GetDatasetByIdResponse.Type;

export const GetDatasetsResponse = Schema.Array(GetDatasetByIdResponse);

export type GetDatasetsResponse = typeof GetDatasetsResponse.Type;

export const GenerateDatasetRequest = Schema.Struct({
  userId: Schema.String,
  signaturesCount: Schema.Int.check(Schema.isGreaterThanOrEqualTo(1)),
  pairsCount: Schema.Int.check(Schema.isGreaterThanOrEqualTo(0)),
});

export type GenerateDatasetRequest = typeof GenerateDatasetRequest.Type;

export const GenerateDatasetResponse = Schema.Struct({
  datasetId: Schema.Number,
  total: Schema.Number,
  ratingCount: Schema.Number,
  pairCount: Schema.Number,
});

export type GenerateDatasetResponse = typeof GenerateDatasetResponse.Type;

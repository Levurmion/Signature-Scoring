import { Schema } from 'effect';

/** A rating answer, 1–7. */
export const RatingValue = Schema.Literals([1, 2, 3, 4, 5, 6, 7]);

/** A pair answer. */
export const ChoiceValue = Schema.Boolean;

export const RatingQuestionSchema = Schema.TaggedStruct('Rating', {
  signature_id: Schema.String,
  rating: RatingValue.pipe(Schema.NullishOr),
});

export const PairQuestionSchema = Schema.TaggedStruct('Pair', {
  signature_a_id: Schema.String,
  signature_b_id: Schema.String,
  choice: ChoiceValue.pipe(Schema.NullishOr),
});

export const QuestionSchema = Schema.Union([RatingQuestionSchema, PairQuestionSchema]).pipe(
  Schema.toTaggedUnion('_tag'),
);

export const decodeQuestion = Schema.decodeUnknownEffect(QuestionSchema);

export type Question = typeof QuestionSchema.Type;

export const RatingQuestionWithImageSchema = Schema.TaggedStruct('Rating', {
  signature_id: RatingQuestionSchema.fields.signature_id,
  rating: RatingQuestionSchema.fields.rating,
  image_url: Schema.String,
});

export const PairQuestionWithImagesSchema = Schema.TaggedStruct('Pair', {
  signature_a_id: PairQuestionSchema.fields.signature_a_id,
  signature_b_id: PairQuestionSchema.fields.signature_b_id,
  choice: PairQuestionSchema.fields.choice,
  image_a_url: Schema.String,
  image_b_url: Schema.String,
});

export const QuestionWithImagesSchema = Schema.Union([
  RatingQuestionWithImageSchema,
  PairQuestionWithImagesSchema,
]).pipe(Schema.toTaggedUnion('_tag'));

export type QuestionWithImages = typeof QuestionWithImagesSchema.Type;

export const DatasetQuestionResponse = Schema.Struct({
  id: Schema.Int,
  question: QuestionWithImagesSchema,
});

export type DatasetQuestionResponse = typeof DatasetQuestionResponse.Type;

export const GetDatasetQuestionsResponse = Schema.Array(DatasetQuestionResponse);

export type GetDatasetQuestionsResponse = typeof GetDatasetQuestionsResponse.Type;

export const DatasetQuestionsParams = Schema.Struct({
  datasetId: Schema.FiniteFromString.check(Schema.isInt()),
});

export const GetDatasetResponse = Schema.Struct({
  datasetId: Schema.Int,
  total: Schema.Int,
  completed: Schema.Int,
  createdAt: Schema.Date,
  /** The question answered last, or the first question when none is answered yet. */
  lastCompletedQuestionId: Schema.Int,
});

export type GetDatasetResponse = typeof GetDatasetResponse.Type;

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

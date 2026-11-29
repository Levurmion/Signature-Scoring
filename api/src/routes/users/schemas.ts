import { Schema } from 'effect';

const fluencySchema = Schema.Literals([1, 2, 3, 4, 5]);

export const SignUpRequest = Schema.Struct({
  name: Schema.String,
  age: Schema.Number,
  education: Schema.String,
  first_language: Schema.String,
  fluency: fluencySchema,
});
export type SignUpRequest = Schema.Schema.Type<typeof SignUpRequest>;

export const SignUpResponse = Schema.Struct({
  ...SignUpRequest.fields,
  id: Schema.String,
});
export type SignUpResponse = Schema.Schema.Type<typeof SignUpResponse>;

export const UserSchema = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  age: Schema.Number,
  education: Schema.String,
  first_language: Schema.String,
  fluency: fluencySchema,
});

export const GetUsersResponse = Schema.Array(UserSchema);

export const decodeUsers = Schema.decodeUnknownEffect(UserSchema);

export type User = Schema.Schema.Type<typeof UserSchema>;
export type GetUsersResponse = Schema.Schema.Type<typeof GetUsersResponse>;

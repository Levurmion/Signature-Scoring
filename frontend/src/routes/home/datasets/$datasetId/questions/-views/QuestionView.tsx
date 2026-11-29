import { Link } from '@tanstack/react-router';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import type { ReactNode } from 'react';

import { PairQuestion } from '@/components/molecules/pair-question';
import { QuestionStrip } from '@/components/molecules/question-strip';
import { RatingQuestion } from '@/components/molecules/rating-question';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter, CardHeader } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { $api } from '@/lib/api/client';

import { isAnswered, type Answer, type DatasetQuestion } from '../-lib/answers';
import { datasetQuestionsInit, useAnswerQuestion } from '../-lib/useAnswerQuestion';

const MessageCard = ({ children }: { readonly children: ReactNode }) => (
  <Card className="w-full">
    <CardContent className="flex flex-col items-center gap-3 py-2 text-center">
      {children}
    </CardContent>
  </Card>
);

const NavButton = ({
  datasetId,
  target,
  label,
  className,
  children,
}: {
  readonly datasetId: number;
  readonly target: DatasetQuestion | undefined;
  readonly label: string;
  readonly className?: string;
  readonly children: ReactNode;
}) =>
  target ? (
    <Button asChild variant="outline" aria-label={label} className={className}>
      <Link
        to="/home/datasets/$datasetId/questions/$questionId"
        params={{ datasetId, questionId: target.id }}
      >
        {children}
      </Link>
    </Button>
  ) : (
    <Button variant="outline" aria-label={label} className={className} disabled>
      {children}
    </Button>
  );

/**
 * --agent
 * One question of a dataset, chosen by the `:questionId` path param. The whole question list is
 * fetched once; moving between questions only changes the URL, so it reads from that cache.
 */
export const QuestionView = ({
  datasetId,
  questionId,
}: {
  readonly datasetId: number;
  readonly questionId: number;
}) => {
  const { data, error, isPending } = $api.useQuery(
    'get',
    '/api/datasets/{datasetId}/questions',
    datasetQuestionsInit(datasetId),
    { retry: false },
  );
  const answer = useAnswerQuestion(datasetId);

  if (isPending) {
    return (
      <MessageCard>
        <div className="flex items-center gap-2">
          <Spinner />
          <p>Loading questions...</p>
        </div>
      </MessageCard>
    );
  }

  if (!data) {
    return (
      <MessageCard>
        <p className={error?._tag === 'NotFoundError' ? undefined : 'text-destructive'}>
          {error?._tag === 'NotFoundError'
            ? 'This questionnaire could not be found.'
            : 'Could not load the questions.'}
        </p>
        <Button asChild variant="outline">
          <Link to="/home">Back to home</Link>
        </Button>
      </MessageCard>
    );
  }

  const index = data.findIndex((q) => q.id === questionId);
  const current = data[index];
  if (!current) {
    const [first] = data;
    return (
      <MessageCard>
        <p>Question not found.</p>
        <Button asChild variant="outline">
          {first ? (
            <Link
              to="/home/datasets/$datasetId/questions/$questionId"
              params={{ datasetId, questionId: first.id }}
            >
              Go to the first question
            </Link>
          ) : (
            <Link to="/home">Back to home</Link>
          )}
        </Button>
      </MessageCard>
    );
  }

  const save = (body: Answer) =>
    answer.mutate({ params: { path: { questionId: String(current.id) } }, body });
  const { question } = current;

  return (
    <Card className="w-full">
      <CardHeader className="grid-cols-[minmax(0,1fr)]">
        <Button asChild variant="ghost" size="sm" className="justify-self-start">
          <Link to="/home">
            <ChevronLeft />
            Back to home
          </Link>
        </Button>
        <QuestionStrip
          datasetId={datasetId}
          currentId={current.id}
          items={data.map((q) => ({ id: q.id, answered: isAnswered(q) }))}
        />
      </CardHeader>
      <CardContent className="gap-4">
        {question._tag === 'Rating' ? (
          <>
            <p>Rate this signature on a scale from 1 to 7.</p>
            <RatingQuestion
              key={current.id}
              imageUrl={question.image_url}
              value={question.rating}
              onChange={(rating) => save({ _tag: 'Rating', rating })}
            />
          </>
        ) : (
          <>
            <p>Choose one of the two signatures.</p>
            <PairQuestion
              key={current.id}
              imageAUrl={question.image_a_url}
              imageBUrl={question.image_b_url}
              value={question.choice}
              onChange={(choice) => save({ _tag: 'Pair', choice })}
            />
          </>
        )}
        {answer.isError ? (
          <p role="alert" className="text-sm text-destructive">
            Could not save your answer. Please try again.
          </p>
        ) : null}
      </CardContent>
      {/* Equal outer columns keep the counter centred whatever the button widths. */}
      <CardFooter className="grid grid-cols-[1fr_auto_1fr] gap-2">
        <NavButton
          datasetId={datasetId}
          target={data[index - 1]}
          label="Previous question"
          className="justify-self-start"
        >
          <ChevronLeft />
          Previous
        </NavButton>
        <p className="text-sm text-muted-foreground tabular-nums">
          {index + 1}/{data.length}
        </p>
        <NavButton
          datasetId={datasetId}
          target={data[index + 1]}
          label="Next question"
          className="justify-self-end"
        >
          Next
          <ChevronRight />
        </NavButton>
      </CardFooter>
    </Card>
  );
};

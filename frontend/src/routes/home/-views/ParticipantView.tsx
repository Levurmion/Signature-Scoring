import { QuestionnaireProgress } from '@/components/molecules/questionnaire-progress';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardFooter } from '@/components/ui/card';
import { Spinner } from '@/components/ui/spinner';
import { $api } from '@/lib/api/client';

/**
 * --agent
 * A participant's home card, driven by their latest dataset. Start stays disabled until a dataset
 * exists: a 404 from `/api/dataset` means no admin has generated one for them yet.
 */
export const ParticipantView = () => {
  const { data, error, isPending } = $api.useQuery('get', '/api/dataset', undefined, {
    retry: false,
  });

  return (
    <Card className="w-full">
      <CardContent className="flex flex-col gap-3">
        {isPending ? (
          <div className="flex items-center justify-center gap-2 py-2">
            <Spinner />
            <p>Loading your questionnaire...</p>
          </div>
        ) : data ? (
          <>
            <div>
              <p>Click start to begin the questionnaire.</p>
              <p>
                Your progress will be saved automatically. You may return to resume at any time.
              </p>
            </div>
            <QuestionnaireProgress completed={data.completed} total={data.total} />
          </>
        ) : error?._tag === 'NotFoundError' ? (
          <p>
            No questionnaire has been assigned to you yet. Please ask an admin to generate a dataset
            for you.
          </p>
        ) : (
          <p className="text-destructive">Could not load your questionnaire.</p>
        )}
      </CardContent>
      <CardFooter className="justify-end">
        <Button disabled={!data}>Start</Button>
      </CardFooter>
    </Card>
  );
};

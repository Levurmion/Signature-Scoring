import { useQueryClient } from '@tanstack/react-query';

import { QuestionnaireProgress } from '@/components/molecules/questionnaire-progress';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Empty, EmptyDescription, EmptyHeader, EmptyTitle } from '@/components/ui/empty';
import { Spinner } from '@/components/ui/spinner';
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table';
import { $api } from '@/lib/api/client';

// --agent
// Every generated dataset uses all 20 signatures currently in the database, plus 20 pairs drawn
// from them (40 questions). Raise `DATASET_SIGNATURES` if more signatures are added.
const DATASET_SIGNATURES = 20;
const DATASET_PAIRS = 20;

const usersQueryKey = $api.queryOptions('get', '/api/users').queryKey;

const GenerateDatasetButton = ({ userId }: { readonly userId: string }) => {
  const queryClient = useQueryClient();
  const generate = $api.useMutation('post', '/api/datasets/generate', {
    onSuccess: () => queryClient.invalidateQueries({ queryKey: usersQueryKey }),
  });

  return (
    <div className="flex flex-col items-end gap-1">
      <Button
        size="sm"
        variant="outline"
        disabled={generate.isPending}
        onClick={() =>
          generate.mutate({
            body: { userId, signaturesCount: DATASET_SIGNATURES, pairsCount: DATASET_PAIRS },
          })
        }
      >
        {generate.isPending && <Spinner />}
        Generate dataset
      </Button>
      {generate.error && (
        <p className="text-xs whitespace-normal text-destructive">
          {'message' in generate.error ? generate.error.message : 'Could not generate dataset.'}
        </p>
      )}
    </div>
  );
};

/**
 * --agent
 * Admin view of every participant. The API already leaves admin accounts out of `/api/users`,
 * so nothing is filtered here.
 */
export const AdminView = () => {
  const { data, isPending, isError } = $api.useQuery('get', '/api/users', undefined, {
    retry: false,
  });

  return (
    <Card className="w-full">
      <CardHeader>
        <CardTitle>Users</CardTitle>
        <CardDescription>Everyone who has signed up, excluding admins.</CardDescription>
      </CardHeader>
      <CardContent>
        {isPending ? (
          <div className="flex items-center justify-center gap-2 py-6">
            <Spinner />
            <p>Loading users...</p>
          </div>
        ) : isError ? (
          <p className="py-6 text-center text-destructive">Could not load users.</p>
        ) : data.length === 0 ? (
          <Empty>
            <EmptyHeader>
              <EmptyTitle>No users yet</EmptyTitle>
              <EmptyDescription>Users will appear here once they sign up.</EmptyDescription>
            </EmptyHeader>
          </Empty>
        ) : (
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Name</TableHead>
                <TableHead>First language</TableHead>
                <TableHead>Progress</TableHead>
                <TableHead>
                  <span className="sr-only">Actions</span>
                </TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell>{user.first_language}</TableCell>
                  <TableCell>
                    {user.progress ? (
                      <QuestionnaireProgress
                        completed={user.progress.completed}
                        total={user.progress.total}
                      />
                    ) : (
                      <span className="text-muted-foreground">No dataset</span>
                    )}
                  </TableCell>
                  <TableCell className="text-right">
                    <GenerateDatasetButton userId={user.id} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

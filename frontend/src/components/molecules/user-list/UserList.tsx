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

/**
 * --agent
 * Admin view of every participant. The API already leaves admin accounts out of `/api/users`,
 * so nothing is filtered here.
 */
export const UserList = () => {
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
              </TableRow>
            </TableHeader>
            <TableBody>
              {data.map((user) => (
                <TableRow key={user.id}>
                  <TableCell className="font-medium">{user.name}</TableCell>
                  <TableCell>{user.first_language}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  );
};

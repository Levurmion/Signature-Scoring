import { Progress } from '@/components/ui/progress';

export interface QuestionnaireProgressProps {
  readonly completed: number;
  readonly total: number;
}

/** A progress bar with a "completed/total" count beside it. */
export const QuestionnaireProgress = ({ completed, total }: QuestionnaireProgressProps) => (
  <div className="flex min-w-32 items-center gap-2">
    <Progress
      value={total > 0 ? (completed / total) * 100 : 0}
      aria-label={`${completed} of ${total} questions completed`}
    />
    <span className="text-xs whitespace-nowrap text-muted-foreground tabular-nums">
      {completed}/{total}
    </span>
  </div>
);

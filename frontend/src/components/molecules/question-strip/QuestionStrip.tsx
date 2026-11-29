import { Link } from '@tanstack/react-router';

import { ScrollArea, ScrollBar } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

export interface QuestionStripItem {
  readonly id: number;
  readonly answered: boolean;
}

// jsdom has no `scrollIntoView`.
const scrollIntoView = (element: HTMLAnchorElement | null) =>
  element?.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });

/**
 * --agent
 * A horizontally scrollable row of small boxes, one per question: grey until answered, then green.
 * Each box links to its question, and the current question's box is ringed and scrolled into view
 * when it becomes current (its ref callback attaches to the new box).
 */
export const QuestionStrip = ({
  datasetId,
  items,
  currentId,
}: {
  readonly datasetId: number;
  readonly items: ReadonlyArray<QuestionStripItem>;
  readonly currentId: number;
}) => {
  return (
    <ScrollArea className="w-full min-w-0">
      <nav aria-label="Questions" className="flex w-max gap-1.5 p-1 pb-3">
        {items.map(({ id, answered }, index) => {
          const current = id === currentId;
          return (
            <Link
              key={id}
              ref={current ? scrollIntoView : undefined}
              to="/home/datasets/$datasetId/questions/$questionId"
              params={{ datasetId, questionId: id }}
              aria-current={current ? 'page' : undefined}
              aria-label={`Question ${index + 1}, ${answered ? 'answered' : 'unanswered'}`}
              data-answered={answered}
              className={cn(
                'size-5 shrink-0 rounded-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-ring',
                answered
                  ? 'bg-green-500 hover:bg-green-600'
                  : 'bg-muted hover:bg-muted-foreground/30',
                current && 'ring-2 ring-primary ring-offset-1 ring-offset-background',
              )}
            />
          );
        })}
      </nav>
      <ScrollBar orientation="horizontal" />
    </ScrollArea>
  );
};

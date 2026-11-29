import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

export const RATING_VALUES = [1, 2, 3, 4, 5, 6, 7] as const;

export type RatingValue = (typeof RATING_VALUES)[number];

const toRating = (value: string): RatingValue | undefined =>
  RATING_VALUES.find((rating) => String(rating) === value);

/**
 * --agent
 * One signature with a stepped 1–7 scale under it. Each tap is a single discrete change, so the
 * caller can save on every `onChange` without debouncing. Tapping the selected step again does
 * nothing: an answer can be changed but not cleared.
 */
export const RatingQuestion = ({
  imageUrl,
  value,
  onChange,
}: {
  readonly imageUrl: string;
  readonly value: RatingValue | null | undefined;
  readonly onChange: (value: RatingValue) => void;
}) => (
  <div className="flex flex-col items-center gap-4">
    <img
      src={imageUrl}
      alt="Signature"
      className="h-64 w-full rounded-md border bg-white object-contain"
    />
    <ToggleGroup
      type="single"
      variant="outline"
      aria-label="Rating from 1 to 7"
      value={value === null || value === undefined ? '' : String(value)}
      onValueChange={(next) => {
        const rating = toRating(next);
        if (rating !== undefined) onChange(rating);
      }}
      className="w-full"
    >
      {RATING_VALUES.map((rating) => (
        <ToggleGroupItem
          key={rating}
          value={String(rating)}
          aria-label={`Rate ${rating}`}
          className="flex-1 data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary/90 data-[state=on]:hover:text-primary-foreground"
        >
          {rating}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  </div>
);

import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';

// The primary button style (black with white text), so the chosen side stands out.
const SELECTED =
  'data-[state=on]:bg-primary data-[state=on]:text-primary-foreground data-[state=on]:hover:bg-primary/90 data-[state=on]:hover:text-primary-foreground';

/**
 * --agent
 * Two signatures side by side, with a Left / Right choice under them. Left is `true` and right is
 * `false`, matching the stored `choice`. Tapping the selected side again does nothing: an answer
 * can be changed but not cleared.
 */
export const PairQuestion = ({
  imageAUrl,
  imageBUrl,
  value,
  onChange,
}: {
  readonly imageAUrl: string;
  readonly imageBUrl: string;
  readonly value: boolean | null | undefined;
  readonly onChange: (value: boolean) => void;
}) => (
  <div className="flex flex-col gap-4">
    <div className="grid grid-cols-2 gap-4">
      <img
        src={imageAUrl}
        alt="Left signature"
        className="h-56 w-full rounded-md border bg-white object-contain"
      />
      <img
        src={imageBUrl}
        alt="Right signature"
        className="h-56 w-full rounded-md border bg-white object-contain"
      />
    </div>
    <ToggleGroup
      type="single"
      variant="outline"
      spacing={4}
      aria-label="Choose a signature"
      value={value === true ? 'left' : value === false ? 'right' : ''}
      onValueChange={(next) => {
        if (next === 'left') onChange(true);
        if (next === 'right') onChange(false);
      }}
      className="grid w-full grid-cols-2"
    >
      <ToggleGroupItem value="left" className={SELECTED}>
        Left
      </ToggleGroupItem>
      <ToggleGroupItem value="right" className={SELECTED}>
        Right
      </ToggleGroupItem>
    </ToggleGroup>
  </div>
);

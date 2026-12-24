import { useState } from 'react';
import { useDebouncedValue } from '@/hooks/useDebouncedValue';
import { DATE_INPUT_DEBOUNCE_MS } from '@/config/report.config';

export const DATE_RANGE_ERROR = 'The From date must not be after the To date.';

export const useAppliedDateRange = (dateFrom: string, dateTo: string) => {
  const debouncedFrom = useDebouncedValue(dateFrom, DATE_INPUT_DEBOUNCE_MS);
  const debouncedTo = useDebouncedValue(dateTo, DATE_INPUT_DEBOUNCE_MS);
  const error =
    dateFrom && dateTo && dateFrom > dateTo ? DATE_RANGE_ERROR : undefined;

  const [applied, setApplied] = useState({ from: dateFrom, to: dateTo });
  const isSettled = debouncedFrom === dateFrom && debouncedTo === dateTo;
  if (
    isSettled &&
    !error &&
    (applied.from !== dateFrom || applied.to !== dateTo)
  ) {
    // Adjusting state during render: React re-renders before committing.
    setApplied({ from: dateFrom, to: dateTo });
  }

  return { error, applied };
};

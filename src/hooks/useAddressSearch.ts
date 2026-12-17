import { useQuery, type QueryKey } from '@tanstack/react-query';
import { useDebouncedValue } from '@hooks/useDebouncedValue';
import { addressService } from '@api/address/address.service';
import {
  ADDRESS_SEARCH_DELAY_MS,
  ADDRESS_SEARCH_MIN_LENGTH,
} from '@/config/address.config';
import type { AddressSuggestion, Settlement } from '@/schemas/address.schema';

type SearchOptions<T> = {
  value: string;
  open: boolean;
  ready: boolean;
  queryKey: (term: string) => QueryKey;
  search: (term: string, signal: AbortSignal) => Promise<T[]>;
};

const useDebouncedSearch = <T>({
  value,
  open,
  ready,
  queryKey,
  search,
}: SearchOptions<T>) => {
  const term = value.trim();
  const debouncedTerm = useDebouncedValue(term, ADDRESS_SEARCH_DELAY_MS);
  const isDebouncing = term !== debouncedTerm;
  const enabled =
    open && ready && !isDebouncing && term.length >= ADDRESS_SEARCH_MIN_LENGTH;
  const query = useQuery<T[]>({
    queryKey: queryKey(debouncedTerm),
    queryFn: ({ signal }) => search(debouncedTerm, signal),
    enabled,
    staleTime: 24 * 60 * 60 * 1000,
    gcTime: 15 * 60 * 1000,
    retry: false,
    refetchOnWindowFocus: false,
  });
  return {
    ...query,
    data: enabled ? query.data : undefined,
    isError: enabled && query.isError,
    isSearching:
      open &&
      term.length >= ADDRESS_SEARCH_MIN_LENGTH &&
      (isDebouncing || query.isFetching),
  };
};

export const useSettlementSearch = (value: string, open: boolean) =>
  useDebouncedSearch<Settlement>({
    value,
    open,
    ready: true,
    queryKey: term => ['address-search', 'settlement', term],
    search: addressService.searchSettlements,
  });

export const useStreetSearch = (
  value: string,
  open: boolean,
  settlement: Settlement | null
) =>
  useDebouncedSearch<AddressSuggestion>({
    value,
    open,
    ready: settlement !== null,
    queryKey: term => ['address-search', 'street', term, settlement],
    search: (term, signal) =>
      settlement
        ? addressService.searchStreets(term, settlement, signal)
        : Promise.resolve([]),
  });

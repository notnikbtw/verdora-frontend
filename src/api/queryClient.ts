import { MutationCache, QueryCache, QueryClient } from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { isAxiosError } from 'axios';
import { getApiErrorMessage, isNetworkError } from '@/utils/error.utils';

// Every failed mutation (a user action) gets an error notification here.
// Queries are not included: they already render their own error states.
export const queryClient = new QueryClient({
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (query.state.data !== undefined || !isNetworkError(error)) return;
      const message = getApiErrorMessage(error);
      toast.error(message, { toastId: message });
    },
  }),
  mutationCache: new MutationCache({
    onError: (error, _variables, _context, mutation) => {
      const conflictMessage = mutation.meta?.conflictErrorMessage;
      const message =
        isAxiosError(error) &&
        error.response?.status === 409 &&
        typeof conflictMessage === 'string'
          ? conflictMessage
          : getApiErrorMessage(error);
      // Same message while the first toast is open: show it once.
      toast.error(message, { toastId: message });
    },
  }),
});

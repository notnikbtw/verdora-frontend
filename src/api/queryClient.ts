import {
  MutationCache,
  QueryCache,
  QueryClient,
  onlineManager,
} from '@tanstack/react-query';
import { toast } from 'react-toastify';
import { isAxiosError } from 'axios';
import {
  getApiErrorMessage,
  isNetworkError,
  NO_INTERNET_MESSAGE,
} from '@/utils/error.utils';

const MAX_RETRIES = 3;
const MAX_NETWORK_RETRIES = 1;

// Error notifications:
// - Every failed mutation (a user action) shows its error as a toast.
// - Queries render their own error states. A query that gets no response at
//   all also shows one "can't reach the server" toast, so pages without an
//   inline error state still explain why nothing loaded. Queries that already
//   show an inline error for this case set `meta: { silentNetworkError: true }`.
// - While the browser is offline React Query pauses queries instead of failing
//   them, so the offline toast comes from onlineManager below.
export const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      retry: (failureCount, error) =>
        failureCount <
        (isNetworkError(error) ? MAX_NETWORK_RETRIES : MAX_RETRIES),
    },
  },
  queryCache: new QueryCache({
    onError: (error, query) => {
      if (
        query.state.data !== undefined ||
        query.meta?.silentNetworkError === true ||
        !isNetworkError(error)
      )
        return;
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

const OFFLINE_TOAST_ID = 'offline';

// Keep one offline toast open while offline; paused queries resume on their
// own when the connection returns.
const syncOfflineToast = (online: boolean) => {
  if (online) {
    toast.dismiss(OFFLINE_TOAST_ID);
  } else if (!toast.isActive(OFFLINE_TOAST_ID)) {
    toast.error(NO_INTERNET_MESSAGE, {
      toastId: OFFLINE_TOAST_ID,
      autoClose: false,
      closeOnClick: false,
    });
  }
};

onlineManager.subscribe(syncOfflineToast);
syncOfflineToast(onlineManager.isOnline());

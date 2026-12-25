import { useState } from 'react';
import { RefreshCw } from 'lucide-react';
import { toast } from 'react-toastify';
import { Button } from '@components/ui/button';
import { cn } from '@/lib/utils';

const MIN_SPIN_MS = 600;

const sleep = (ms: number) => new Promise(done => setTimeout(done, ms));

type RefreshButtonProps = {
  onRefresh: () => Promise<unknown>;
  successMessage: string;
  isFetching?: boolean;
  className?: string;
};

const RefreshButton = ({
  onRefresh,
  successMessage,
  isFetching = false,
  className,
}: RefreshButtonProps) => {
  const [isRefreshing, setIsRefreshing] = useState(false);
  const busy = isRefreshing || isFetching;

  const handleClick = async () => {
    setIsRefreshing(true);
    try {
      await Promise.all([onRefresh(), sleep(MIN_SPIN_MS)]);
      toast.success(successMessage, { toastId: 'admin-refresh' });
    } catch {
      toast.error("Couldn't refresh the data. Please try again.", {
        toastId: 'admin-refresh-error',
      });
    } finally {
      setIsRefreshing(false);
    }
  };

  return (
    <Button
      variant="outline"
      onClick={() => void handleClick()}
      disabled={busy}
      aria-busy={busy}
      title="Load the latest data from the server"
      className={cn('cursor-pointer gap-2', className)}
    >
      <RefreshCw
        aria-hidden="true"
        className={cn('size-4', busy && 'animate-spin')}
      />
      Refresh
    </Button>
  );
};

export default RefreshButton;

import { WifiOff, RefreshCw } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus.ts';

interface OfflineBannerProps {
  pendingSyncCount?: number;
  isSyncing?: boolean;
  onRetrySync?: () => void;
}

export function OfflineBanner({
  pendingSyncCount = 0,
  isSyncing = false,
  onRetrySync,
}: OfflineBannerProps) {
  const isOnline = useOnlineStatus();

  if (isOnline && pendingSyncCount === 0) return null;

  if (!isOnline) {
    return (
      <div
        role="status"
        className="border-b border-gold/45 bg-gold-soft px-4 py-2 text-xs text-ink"
      >
        <div className="mx-auto flex max-w-[1280px] flex-wrap items-center justify-between gap-2">
          <span className="inline-flex items-center gap-2 font-medium">
            <WifiOff className="h-3.5 w-3.5 text-clay shrink-0" aria-hidden="true" />
            <span>
              Offline Mode active — Practice Studio, Question Bank, Community Tips, and History remain available. Saved sessions sync automatically once reconnected.
            </span>
          </span>
          {pendingSyncCount > 0 && (
            <span className="font-mono text-[11px] font-semibold text-clay tabular-nums">
              {pendingSyncCount} pending sync
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      role="status"
      className="border-b border-accent/25 bg-accent-soft px-4 py-1.5 text-xs text-accent"
    >
      <div className="mx-auto flex max-w-[1280px] items-center justify-between gap-2">
        <span className="inline-flex items-center gap-2 font-medium">
          <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isSyncing ? 'animate-spin' : ''}`} aria-hidden="true" />
          <span>
            {isSyncing
              ? `Syncing ${pendingSyncCount} offline session${pendingSyncCount === 1 ? '' : 's'} to your cloud account…`
              : `${pendingSyncCount} offline session${pendingSyncCount === 1 ? '' : 's'} ready to sync.`}
          </span>
        </span>
        {onRetrySync && !isSyncing && (
          <button
            type="button"
            onClick={onRetrySync}
            className="font-semibold underline underline-offset-2 hover:opacity-80 cursor-pointer"
          >
            Sync now
          </button>
        )}
      </div>
    </div>
  );
}

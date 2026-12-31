import React, { useEffect, useState } from 'react';
import { getOfflineCopy } from '../offline/offlineCopy.js';

export default function ConnectivityBanner({
  language = 'English',
  pendingCount = 0,
  isSyncing = false,
  onSyncNow = null,
}) {
  const [isOnline, setIsOnline] = useState(() =>
    typeof navigator !== 'undefined' ? navigator.onLine !== false : true
  );
  const [showReconnected, setShowReconnected] = useState(false);

  useEffect(() => {
    if (typeof window === 'undefined') return undefined;
    let timer = null;
    const handleOffline = () => {
      if (timer) window.clearTimeout(timer);
      setShowReconnected(false);
      setIsOnline(false);
    };
    const handleOnline = () => {
      setIsOnline(true);
      setShowReconnected(true);
      timer = window.setTimeout(() => setShowReconnected(false), 4500);
    };
    window.addEventListener('offline', handleOffline);
    window.addEventListener('online', handleOnline);
    return () => {
      if (timer) window.clearTimeout(timer);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('online', handleOnline);
    };
  }, []);

  if (isOnline && !showReconnected && pendingCount <= 0 && !isSyncing) return null;

  const copy = getOfflineCopy(language);
  const bannerMessage = !isOnline
    ? copy.offlineBanner
    : isSyncing
      ? copy.syncingBtn
      : showReconnected
        ? copy.reconnectedBanner
        : copy.pendingBadge(pendingCount);

  return (
    <div
      className={`nwcmc-connectivity-banner${isOnline ? ' is-online' : ' is-offline'}`}
      role={isOnline ? 'status' : 'alert'}
      aria-live="polite"
    >
      <span>{bannerMessage}</span>
      {isOnline && pendingCount > 0 && typeof onSyncNow === 'function' && (
        <button
          type="button"
          className="nwcmc-connectivity-sync-btn"
          onClick={onSyncNow}
          disabled={isSyncing}
        >
          {isSyncing ? copy.syncingBtn : copy.syncNowBtn}
        </button>
      )}
    </div>
  );
}
